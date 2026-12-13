-- Historical integration jobs remain auditable, but the bundled fake provider
-- must not be available to the application worker.
update app.integration_provider_configs
   set enabled=false, mode='DISABLED'
 where provider_code='VT_FAKE'
   and integration_type='HEALTH_PROBE';
