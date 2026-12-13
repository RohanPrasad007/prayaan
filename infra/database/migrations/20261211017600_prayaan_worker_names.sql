-- Rename only the VT worker's metadata. Preserve endpoint, secret values,
-- schedule and old Vault entries. No network call or new provider is introduced.
-- Disposable non-Supabase databases may not have Cron/Vault installed.
do $$
declare legacy_job record; item record; next_name text; prior_value text; replacement bigint;
begin
  if to_regclass('cron.job') is null or to_regclass('vault.secrets') is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('prayaan:worker-scheduler',0));
  select * into legacy_job from cron.job where jobname='vt-worker';
  if not found then return; end if;
  if exists(select 1 from cron.job where jobname='prayaan-worker') then
    raise exception 'Both worker names exist; review scheduler state before cutover';
  end if;
  if not legacy_job.active then raise exception 'Paused legacy worker requires explicit review'; end if;
  if legacy_job.database<>current_database() or legacy_job.username<>current_user then
    raise exception 'Worker database/owner differs; review before replacing';
  end if;
  if position('vault.decrypted_secrets' in legacy_job.command)=0
    or position('vt_worker_url' in legacy_job.command)=0 then
    raise exception 'Unexpected worker command; do not rename blindly';
  end if;
  if not exists(select 1 from vault.secrets where name='vt_worker_url')
    or not exists(select 1 from vault.secrets where name='vt_worker_secret') then
    raise exception 'Legacy worker Vault entries are incomplete';
  end if;
  for item in select name,decrypted_secret from vault.decrypted_secrets
    where name in ('vt_worker_url','vt_worker_secret','vt_worker_bypass')
  loop
    next_name := replace(item.name,'vt_worker_','prayaan_worker_');
    select decrypted_secret into prior_value from vault.decrypted_secrets where name=next_name;
    if found then
      if prior_value is distinct from item.decrypted_secret then
        raise exception 'Destination Vault entry already differs; review before replacing';
      end if;
    else
      perform vault.create_secret(item.decrypted_secret,next_name);
    end if;
  end loop;
  select cron.schedule('prayaan-worker',legacy_job.schedule,
    replace(legacy_job.command,'vt_worker_','prayaan_worker_')) into replacement;
  perform cron.unschedule(legacy_job.jobid);
end $$;
