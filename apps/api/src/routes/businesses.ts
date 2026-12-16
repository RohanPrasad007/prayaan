import { config } from '../config.js';
import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { updateBusinessProfileSchema } from './business-profile-schema.js';
import { languagePreferenceInput } from '../presentation-language.js';
import {
  createBusinessSchema,
  selfDispatchSettingsSchema,
} from './business-schema.js';
import {
  businessContactInputSchema,
  contactFromActor,
} from '../shipment-contacts.js';

const router = Router();
const uuid = z.uuid();

router.get('/verification-mode', (_request, response) => {
  response.json({
    data: {
      mode: 'STRICT',
      notice: `Driver and vehicle approval requires independent ${config.APP_NAME} Admin document review. Manual review does not establish government or issuer authenticity.`,
    },
  });
});

router.get(
  '/me',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const [profile, memberships] = await Promise.all([
      pool.query(
        'select display_name,status,created_at,preferred_language from app.profiles where auth_user_id=$1',
        [actor.userId],
      ),
      pool.query(
        `select b.id,b.public_ref,b.name,b.kind,b.status,m.role,
      coalesce(array_agg(c.capability) filter (where c.capability is not null), '{}') as capabilities
     from app.business_memberships m join app.businesses b on b.id=m.business_id
     left join app.business_capabilities c on c.business_id=b.id and c.status='ACTIVE'
     where m.auth_user_id=$1 and m.status='ACTIVE'
       and ($2::text is null or b.kind=$2)
     group by b.id,m.role order by b.created_at desc`,
        [
          actor.userId,
          actor.appScope === 'vendor'
            ? 'VENDOR'
            : actor.appScope === 'fleet'
              ? 'FLEET_OWNER'
              : actor.appScope === 'driver'
                ? 'DRIVER'
                : null,
        ],
      ),
    ]);
    response.json({
      data: {
        userId: actor.userId,
        email: actor.email,
        phoneNumber: actor.phoneNumber,
        profile: profile.rows[0],
        businesses: memberships.rows,
      },
    });
  }),
);

router.patch(
  '/me/language',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(languagePreferenceInput, request.body);
    const result = await pool.query(
      "update app.profiles set preferred_language=$2 where auth_user_id=$1 and status='ACTIVE' returning preferred_language",
      [actor.userId, input.language],
    );
    if (!result.rowCount)
      throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Active profile not found');
    response.json({ data: { language: result.rows[0].preferred_language } });
  }),
);

router.patch(
  '/me/profile',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(updateBusinessProfileSchema, request.body);
    const result = await pool.query(
      "update app.profiles set display_name=$2 where auth_user_id=$1 and status='ACTIVE' returning display_name,status,created_at",
      [actor.userId, input.displayName],
    );
    response.json({ data: result.rows[0] });
  }),
);

router.post(
  '/businesses',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createBusinessSchema, request.body);
    if (
      actor.appScope === 'driver' ||
      (actor.appScope === 'vendor' && input.kind !== 'VENDOR') ||
      (actor.appScope === 'fleet' && input.kind !== 'FLEET_OWNER')
    )
      throw new ApiError(
        403,
        'WRONG_APP_SESSION',
        `Use the matching ${config.APP_NAME} app`,
      );
    if (!actor.email && !actor.phoneNumber)
      throw new ApiError(
        403,
        'VERIFIED_IDENTITY_REQUIRED',
        'Verified email or phone required',
      );
    if (
      input.kind === 'VENDOR' &&
      input.capabilities.includes('FLEET_OPERATOR')
    )
      throw new ApiError(
        400,
        'INVALID_CAPABILITY',
        'Vendor cannot operate fleet',
      );
    if (
      input.kind === 'FLEET_OWNER' &&
      input.capabilities.some((c) => c !== 'FLEET_OPERATOR')
    )
      throw new ApiError(
        400,
        'INVALID_CAPABILITY',
        'Fleet business capability mismatch',
      );
    const business = await transaction(async (client) => {
      if (!actor.email) {
        const invitation = await client.query(
          "select 1 from app.onboarding_phones where phone_e164=$1 and purpose='BUSINESS' and expires_at>now() for update",
          [actor.phoneNumber],
        );
        if (!invitation.rowCount)
          throw new ApiError(
            403,
            'NOT_PROVISIONED',
            'Business onboarding not provisioned',
          );
      }
      const result = await client.query(
        'insert into app.businesses (public_ref,name,kind,created_by) values ($1,$2,$3,$4) returning *',
        [
          `BUS-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          input.name,
          input.kind,
          actor.userId,
        ],
      );
      const row = result.rows[0];
      await client.query(
        "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [row.id, actor.userId],
      );
      for (const capability of new Set(input.capabilities)) {
        await client.query(
          'insert into app.business_capabilities (business_id,capability) values ($1,$2)',
          [row.id, capability],
        );
      }
      if (actor.email)
        await client.query(
          "delete from app.onboarding_emails where email=$1 and purpose='BUSINESS'",
          [actor.email],
        );
      else
        await client.query(
          'delete from app.onboarding_phones where phone_e164=$1',
          [actor.phoneNumber],
        );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('BUSINESS_ONBOARDED',$1,$2)",
        [row.id, JSON.stringify({ businessId: row.id })],
      );
      return row;
    });
    response.status(201).json({ data: business });
  }),
);

router.get(
  '/businesses/:businessId',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.businessId);
    await requireBusiness((request as AuthedRequest).actor, id);
    const result = await pool.query(
      'select * from app.businesses where id=$1',
      [id],
    );
    response.json({ data: result.rows[0] });
  }),
);

const contactKind = z.enum(['PICKUP', 'DELIVERY']);

router.get(
  '/businesses/:businessId/operation-contacts/:kind',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(z.uuid(), request.params.businessId);
    const kind = parse(contactKind, request.params.kind);
    await requireBusiness(
      actor,
      businessId,
      kind === 'PICKUP' ? 'SELLER' : 'BUYER',
    );
    const found = await pool.query(
      `select contact_name,phone_e164,phone_verification,to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as updated_at from app.business_operation_contacts where business_id=$1 and kind=$2`,
      [businessId, kind],
    );
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: { businessId, kind, contact: found.rows[0] ?? null },
    });
  }),
);

router.put(
  '/businesses/:businessId/operation-contacts/:kind',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(z.uuid(), request.params.businessId);
    const kind = parse(contactKind, request.params.kind);
    const input = parse(businessContactInputSchema, request.body);
    await requireBusiness(
      actor,
      businessId,
      kind === 'PICKUP' ? 'SELLER' : 'BUYER',
      true,
    );
    const contact = contactFromActor(input, actor);
    const updated = await pool.query(
      `insert into app.business_operation_contacts as existing
       (business_id,kind,contact_name,phone_e164,phone_verification,updated_by)
       select $1,$2,$3,$4,$5,$6 where (not $7::boolean or $8::timestamptz is null or exists(select 1 from app.business_operation_contacts prior where prior.business_id=$1 and prior.kind=$2 and prior.updated_at=$8::timestamptz))
     on conflict (business_id,kind) do update set contact_name=excluded.contact_name,
       phone_e164=excluded.phone_e164,phone_verification=excluded.phone_verification,
       updated_by=excluded.updated_by,updated_at=now()
       where (not $7::boolean or existing.updated_at=$8::timestamptz)
     returning contact_name,phone_e164,phone_verification,to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as updated_at`,
      [
        businessId,
        kind,
        contact.contactName,
        contact.contactPhone,
        contact.phoneVerification,
        actor.userId,
        input.expectedUpdatedAt !== undefined,
        input.expectedUpdatedAt ?? null,
      ],
    );
    if (!updated.rows[0])
      throw new ApiError(
        409,
        'CONTACT_DEFAULT_CHANGED',
        'The business contact changed. Reload explicitly before replacing it.',
      );
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: { businessId, kind, contact: updated.rows[0] } });
  }),
);

router.post(
  '/businesses/:businessId/self-dispatch-settings',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.params.businessId);
    const input = parse(selfDispatchSettingsSchema, request.body);
    await requireBusiness(actor, businessId, 'SELLER', true);
    const result = await pool.query(
      "update app.businesses set self_dispatch_enabled=$2 where id=$1 and kind='VENDOR' returning id,self_dispatch_enabled",
      [businessId, input.enabled],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Business not found');
    response.json({
      data: { businessId, enabled: result.rows[0].self_dispatch_enabled },
    });
  }),
);

export default router;
