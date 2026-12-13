import { OwnerBusiness, OwnerProfile, BusinessMembership } from '@/models';

export function mapOwnerBusinessFromDb(row: any): OwnerBusiness {
  const address =
    typeof row.address_json === 'string'
      ? JSON.parse(row.address_json || '{}')
      : row.address_json ||
        row.address || {
          line1: row.address_line1 || 'Main Road',
          city: row.city || 'Bhubaneswar',
          state: row.state || 'Odisha',
          pincode: row.pincode || '751010',
        };

  const fleetSummary = row.fleet_summary ||
    row.fleetSummary || {
      totalVehicles: Number(row.total_vehicles || 0),
      activeVehicles: Number(row.active_vehicles || 0),
      totalDrivers: Number(row.total_drivers || 0),
      verifiedDrivers: Number(row.verified_drivers || 0),
    };

  return {
    id: row.id,
    publicRef:
      row.public_ref ||
      row.publicRef ||
      (row.id ? `BUS-${String(row.id).slice(-4).toUpperCase()}` : ''),
    name: row.name || row.business_name || 'Fleet Business',
    kind: row.kind || row.business_type || 'FLEET_OWNER',
    status: row.status || 'ACTIVE',
    primaryPhoneE164:
      row.primary_phone_e164 || row.primaryPhoneE164 || row.phone || '',
    address,
    panNumber: row.pan_number || row.panNumber,
    gstinNumber: row.gstin_number || row.gstinNumber,
    createdBy: row.created_by || row.createdBy || '',
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt,
    fleetSummary,
    memberships: Array.isArray(row.memberships)
      ? row.memberships.map(mapBusinessMembershipFromDb)
      : undefined,
  };
}

export function mapBusinessMembershipFromDb(row: any): BusinessMembership {
  return {
    id: row.id,
    businessId: row.business_id || row.businessId,
    authUserId: row.auth_user_id || row.user_id || row.authUserId,
    role: row.role || 'OWNER',
    status: row.status || 'ACTIVE',
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    profile: row.profile ? mapOwnerProfileFromDb(row.profile) : undefined,
  };
}

export function mapOwnerProfileFromDb(row: any): OwnerProfile {
  return {
    authUserId:
      row.auth_user_id || row.user_id || row.id || row.authUserId || '',
    displayName: row.display_name || row.displayName || row.name || 'Owner',
    phoneE164: row.phone_e164 || row.phoneE164 || row.phone || '',
    email: row.email || null,
    status: row.status || 'ACTIVE',
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

export function mapOwnerBusinessToDb(biz: Partial<OwnerBusiness>): any {
  return {
    id: biz.id,
    public_ref: biz.publicRef,
    name: biz.name,
    business_type: biz.kind,
    status: biz.status,
    primary_phone_e164: biz.primaryPhoneE164,
    pan_number: biz.panNumber,
    gstin_number: biz.gstinNumber,
    address_json: biz.address ? JSON.stringify(biz.address) : undefined,
  };
}

export function mapOwnerProfileToDb(profile: Partial<OwnerProfile>): any {
  return {
    id: profile.authUserId,
    display_name: profile.displayName,
    phone: profile.phoneE164,
    email: profile.email,
    status: profile.status,
  };
}
