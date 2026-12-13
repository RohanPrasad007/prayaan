-- Identity edits must invalidate an Admin's loaded decision snapshot too.
-- Owner/system migration fixtures remain privileged; ordinary requests do not.
create function app.invalidate_changed_entity_identity() returns trigger
language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
begin
  if current_user <> 'vt_api' then return new; end if;
  if tg_table_name='drivers' then
    if (new.full_name,new.phone_e164,new.auth_user_id,new.owner_business_id)
       is distinct from (old.full_name,old.phone_e164,old.auth_user_id,old.owner_business_id) then
      new.kyc_status := 'PENDING';
      new.kyc_submitted_at := null;
      new.verification_revision := old.verification_revision+1;
    end if;
  elsif (new.registration_number,new.owner_business_id)
       is distinct from (old.registration_number,old.owner_business_id) then
    new.verification_status := 'PENDING';
    new.verification_revision := old.verification_revision+1;
  end if;
  return new;
end $$;
revoke all on function app.invalidate_changed_entity_identity() from public;
create trigger drivers_identity_verification_revision before update on app.drivers
  for each row execute function app.invalidate_changed_entity_identity();
create trigger vehicles_identity_verification_revision before update on app.vehicles
  for each row execute function app.invalidate_changed_entity_identity();
