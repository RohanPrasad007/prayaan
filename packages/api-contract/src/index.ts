/**
 * Verified, type-only API contracts shared by VT clients.
 *
 * Export endpoint slices here only after checking the OpenAPI schema against
 * the owning handler and its client adapter.
 */
import type { operations } from './generated.js';

export type VendorReview =
  operations['post_api_v1_reviews']['responses'][201]['content']['application/json']['data'];
export type VendorReviewEligibility =
  operations['get_api_v1_consignments_consignmentId_review_eligibility']['responses'][200]['content']['application/json']['data'];
export type VendorBusinessReviews =
  operations['get_api_v1_businesses_businessId_reviews']['responses'][200]['content']['application/json'];
export type CreateVendorReview =
  operations['post_api_v1_reviews']['requestBody']['content']['application/json'];
export type EditVendorReview =
  operations['patch_api_v1_reviews_reviewId']['requestBody']['content']['application/json'];
export type VendorReviewRevision =
  operations['get_api_v1_reviews_reviewId_revisions']['responses'][200]['content']['application/json']['data'][number];

export type FleetDriverDetail =
  operations['get_api_v1_drivers_driverId']['responses'][200]['content']['application/json']['data'];

export type FleetVehicleDetail =
  operations['get_api_v1_vehicles_vehicleId']['responses'][200]['content']['application/json']['data'];

export type FleetVehicleRecord =
  operations['get_api_v1_vehicles']['responses'][200]['content']['application/json']['data'][number];

export type FleetVehicleListQuery =
  operations['get_api_v1_vehicles']['parameters']['query'];

export type CreateFleetVehicleRequest =
  operations['post_api_v1_vehicles']['requestBody']['content']['application/json'];

export type UpdateFleetVehicleRequest =
  operations['patch_api_v1_vehicles_vehicleId']['requestBody']['content']['application/json'];

export type UpdateFleetVehicleAvailabilityRequest =
  operations['patch_api_v1_vehicles_vehicleId_availability']['requestBody']['content']['application/json'];

export type FleetVehicleCategoryReference =
  operations['get_api_v1_reference_vehicle_categories']['responses'][200]['content']['application/json']['data'][number];

export type FleetVehicleModelReference =
  operations['get_api_v1_reference_vehicle_models']['responses'][200]['content']['application/json']['data'][number];

export type VendorCatalogueLot =
  operations['get_api_v1_lots']['responses'][200]['content']['application/json']['data'][number];

export type VendorCatalogueListQuery = NonNullable<
  operations['get_api_v1_lots']['parameters']['query']
>;

export type VendorCommodityReference =
  operations['get_api_v1_reference_commodities']['responses'][200]['content']['application/json']['data'][number];

export type VendorUnitReference =
  operations['get_api_v1_reference_units']['responses'][200]['content']['application/json']['data'][number];

export type VendorOwnedLot =
  operations['get_api_v1_lots_mine']['responses'][200]['content']['application/json']['data'][number];

export type VendorOwnedLotQuery =
  operations['get_api_v1_lots_mine']['parameters']['query'];

export type VendorLotDetail =
  operations['get_api_v1_lots_lotId']['responses'][200]['content']['application/json']['data'];

export type VendorLotPackingProfile = NonNullable<
  VendorLotDetail['packing_profiles']
>[number];
export type VendorPackingProfile =
  operations['get_api_v1_packing_profiles']['responses'][200]['content']['application/json']['data'][number];
export type CreateVendorPackingProfile =
  operations['post_api_v1_packing_profiles']['requestBody']['content']['application/json'];
export type VendorLotPackingSelection = Pick<
  VendorLotPackingProfile,
  'profileId' | 'profileVersion' | 'isDefault'
>;

export type VendorCheckoutFreightPreview =
  operations['post_api_v1_checkout_freight_preview']['responses'][200]['content']['application/json']['data'];
export type VendorCheckoutFreightRequest =
  operations['post_api_v1_checkout_freight_preview']['requestBody']['content']['application/json'];
export type VendorPaymentReadiness =
  operations['get_api_v1_orders_orderId_payment_readiness']['responses'][200]['content']['application/json']['data'];

export type DriverNotificationRecord =
  operations['get_api_v1_notifications']['responses'][200]['content']['application/json']['data'][number];

export type DriverSupportRequest =
  operations['get_api_v1_driver_support_requests']['responses'][200]['content']['application/json']['data'][number];

export type CreateDriverSupportRequest =
  operations['post_api_v1_driver_support_requests']['requestBody']['content']['application/json'];

export type CreateDriverSupportRequestResult =
  operations['post_api_v1_driver_support_requests']['responses'][200]['content']['application/json'];

export type DriverNotificationReadResult =
  operations['post_api_v1_notifications_notificationId_read']['responses'][200]['content']['application/json']['data'];

export type DriverNotificationReadAllResult =
  operations['post_api_v1_notifications_read_all']['responses'][200]['content']['application/json']['data'];

export type VendorNotificationRecord =
  operations['get_api_v1_notifications']['responses'][200]['content']['application/json']['data'][number];

export type VendorNotificationReadResult =
  operations['post_api_v1_notifications_notificationId_read']['responses'][200]['content']['application/json']['data'];

export type VendorNotificationReadAllResult =
  operations['post_api_v1_notifications_read_all']['responses'][200]['content']['application/json']['data'];

export type RealtimeTokenGrant =
  operations['get_api_v1_realtime_token']['responses'][200]['content']['application/json']['data'];

export type VendorDemoOrderPayment =
  operations['post_api_v1_orders_orderId_payments_demo']['responses'][201]['content']['application/json']['data'];

export type VendorOrderDispute =
  operations['get_api_v1_order_disputes']['responses'][200]['content']['application/json']['data'][number];
export type VendorOrderDisputeDetail =
  operations['get_api_v1_order_disputes_disputeId']['responses'][200]['content']['application/json']['data'];
export type ReportVendorOrderDispute =
  operations['post_api_v1_order_disputes']['requestBody']['content']['application/json'];
export type VendorOrderDisputeUpdate =
  operations['post_api_v1_order_disputes_disputeId_updates']['requestBody']['content']['application/json'];

export type DriverLoadManifest =
  operations['get_api_v1_driver_trips_tripId_load_manifest']['responses'][200]['content']['application/json']['data'];

export type FleetDispatchState =
  operations['get_api_v1_transport_requests_requestId_dispatch_state']['responses'][200]['content']['application/json']['data'];

export type FleetCapacityHoldState =
  operations['get_api_v1_transport_requests_requestId_capacity_hold']['responses'][200]['content']['application/json']['data'];

export type FleetTripProgress =
  operations['get_api_v1_fleet_pooling_trips_tripId_progress']['responses'][200]['content']['application/json']['data'];
export type {
  Feedback,
  FeedbackStatus,
  FeedbackCategory,
  FeedbackEvent,
  FeedbackDetail,
  FeedbackPage,
} from './feedback.js';
