-- Buyer may read the winning carrier bank beneficiary for an accepted platform price.
-- Preserve the original participant scope; no unrelated beneficiary access.
drop policy bank_beneficiary_read on app.bank_beneficiary_versions;
create policy bank_beneficiary_read on app.bank_beneficiary_versions for select to vt_api
  using (app.actor_member(business_id) or exists (
    select 1 from app.direct_bank_instructions i where i.beneficiary_version_id=bank_beneficiary_versions.id
      and app.actor_member(i.payer_business_id)) or exists (
    select 1 from app.consignments c join app.orders o on o.id=c.order_id
    where app.actor_member(o.buyer_business_id) and c.status<>'CANCELLED'
      and (c.seller_business_id=business_id or exists (
        select 1 from app.freight_estimates f where f.consignment_id=c.id
          and f.carrier_business_id=business_id and f.accepted_at is not null
          and f.superseded_at is null and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')))));
