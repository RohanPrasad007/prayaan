-- Imported official directory snapshots are suggestions, never address proof.
create table app.pin_directory (
  source_date date not null,
  pin_code text not null check (pin_code ~ '^[0-9]{6}$'),
  office_name text not null,
  district text not null,
  state text not null,
  office_type text,
  delivery_status text,
  primary key (source_date,pin_code,office_name,district,state)
);
create index pin_directory_lookup_idx on app.pin_directory (pin_code,source_date desc);
alter table app.pin_directory enable row level security;
grant select on app.pin_directory to vt_api;
create policy pin_directory_read on app.pin_directory for select to vt_api using (true);
