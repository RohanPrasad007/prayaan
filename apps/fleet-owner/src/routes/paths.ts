export const ROUTES = {
  HOME: '/',
  DASHBOARD: '/dashboard',
  ONBOARDING: '/onboarding',

  // Transport Requests
  TRANSPORT_REQUESTS: '/transport-requests',
  QUOTES: '/quotes',
  FREIGHT_PAYMENTS: '/freight-payments',
  TRANSPORT_REQUEST_DETAIL: '/transport-requests/:id',
  TRANSPORT_REQUEST_SELECT_VEHICLE: '/transport-requests/:id/select-vehicle',
  TRANSPORT_REQUEST_ASSIGN_DRIVER: '/transport-requests/:id/assign-driver',

  // Assignments / Trips
  ASSIGNMENTS: '/assignments',
  ASSIGNMENT_DETAIL: '/assignments/:id',
  ASSIGNMENT_REASSIGN: '/assignments/:id/reassign',

  // Vehicles
  VEHICLES: '/vehicles',
  VEHICLE_ADD: '/vehicles/add',
  VEHICLE_EDIT: '/vehicles/:id/edit',
  VEHICLE_AVAILABILITY: '/vehicles/availability',
  VEHICLE_DETAIL: '/vehicles/:id',
  VEHICLE_UPLOAD: '/vehicles/:id/upload',

  // Drivers
  DRIVERS: '/drivers',
  DRIVER_DETAIL: '/drivers/:id',

  // Notifications
  NOTIFICATIONS: '/notifications',

  // Subscription
  SUBSCRIPTION: '/subscription',
  SUBSCRIPTION_CHECKOUT: '/subscription/checkout',
  SUBSCRIPTION_RESULT: '/subscription/result',
  SUBSCRIPTION_BILLING: '/subscription/billing',

  // Profile & Auth
  PROFILE: '/profile',
  LOGIN: '/login',
  VERIFY_OTP: '/verify-otp',
} as const;
