-- Staff support case joins need the owning fleet ID from the driver record.
-- API responses do not select private phone, email or document columns.
create policy platform_staff_drivers on app.drivers for select to vt_api
  using (app.platform_role() is not null);
