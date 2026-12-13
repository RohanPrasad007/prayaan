-- Concurrent carrier submissions cannot leave two current versions for one
-- consignment. The earlier accepted version remains in history after revision.
create unique index one_current_carrier_quote_per_fleet_consignment
  on app.freight_estimates (consignment_id,carrier_business_id)
  where source='CARRIER_QUOTE' and superseded_at is null;
