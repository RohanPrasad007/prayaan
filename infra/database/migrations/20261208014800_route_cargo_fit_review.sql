-- Physical packing profiles cannot be converted into the legacy abstract
-- package_equivalent. Record an explicit dispatcher review for such routes.
alter table app.route_legs
  add column cargo_fit_reviewed_at timestamptz,
  add column cargo_fit_reviewed_by text references better_auth."user"(id),
  add column cargo_fit_review_note text,
  add constraint route_legs_cargo_fit_review_pair_check check (
    (cargo_fit_reviewed_at is null and cargo_fit_reviewed_by is null and cargo_fit_review_note is null)
    or (cargo_fit_reviewed_at is not null and cargo_fit_reviewed_by is not null
      and cargo_fit_review_note is not null and length(btrim(cargo_fit_review_note)) >= 20)
  );
