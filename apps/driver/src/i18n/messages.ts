import { translateDriverCopy } from './translate';
import type { DriverCopyKey } from './catalog';
import type { DriverLanguage } from './driverLanguage';
const en = {
  checklist: 'Complete pre-load checklist',
  quantities: 'Record loading quantities',
  arriveDelivery: 'Confirm delivery arrival',
  evidence: 'Record delivery evidence',
  handover: 'Verify receiver handover',
  report: 'Report an issue',
  cancel: 'Cancel trip',
  continueAction: 'Continue',
  home: 'Home',
  shipments: 'Shipments',
  alerts: 'Alerts',
  profile: 'Profile',
  language: 'App language',
  languageHelp: 'Choose the language for all Driver screens and guidance.',
  languageError: 'Language could not be saved. Select it again to retry.',
  queue: 'Assigned shipments',
  queueHelp:
    'Check the consignment reference and booked route before each action.',
  all: 'All',
  current: 'Current work',
  completed: 'Completed',
  inTransit: 'In transit',
  allocated: 'Allocated',
  pickup: 'Pickup',
  delivery: 'Delivery',
  manifest: 'Cargo',
  schedule: 'Schedule',
  details: 'View details',
  pickupAction: 'View pickup steps',
  tripAction: 'View trip steps',
  summary: 'Delivery summary',
  kyc: 'Complete KYC to continue',
  kycHelp:
    'Trip execution requires an approved driver profile. Shipment details remain available.',
  missingTrip:
    'Trip link unavailable. Open details or contact your fleet operator.',
  unknownAddress: 'Address unavailable',
  unknownWeight: 'Weight not recorded',
  unknownPackages: 'Packages not recorded',
  provisional: 'Provisional measurements — seller confirmation required',
  unknownSchedule: 'Not scheduled',
  pickupTime: 'Planned pickup',
  deliveryTime: 'Planned delivery',
  awaitingBuyer: 'Awaiting buyer confirmation',
  next: 'Next step',
  packagingPending:
    'Seller packaging is pending. Assignment does not authorize pickup.',
  packagingUnknown: 'Cargo readiness is not confirmed. Refresh before pickup.',
  assignedHelp:
    'Review pickup instructions. Seller cargo readiness and accepted freight are required for a seller-issued pickup code.',
  atPickupHelp:
    'Complete the pre-load checklist for this trip before loading confirmation.',
  loadingHelp:
    'Record the actual loading quantities and required evidence before departure.',
  transitHelp:
    'Follow this trip’s delivery instructions. Confirm arrival only at the correct destination.',
  atDeliveryHelp:
    'Record unloading quantities and required delivery evidence for this trip.',
  unloadingHelp:
    'Complete the receiver handover steps. Submission is not buyer acceptance.',
  awaitingBuyerHelp:
    'Delivery has been submitted. Wait for server-confirmed buyer acceptance; do not repeat handover.',
  deliveredHelp: 'Open this trip’s confirmed delivery summary.',
  disputedHelp:
    'Review the recorded exception and contact your fleet operator before continuing.',
  cancelledHelp:
    'This work is cancelled. Do not pick up or deliver this consignment.',
  refresh: 'Refresh',
  loading: 'Loading shipments…',
  loadError: 'Could not load shipments',
  retry: 'Retry',
  empty: 'No assigned shipments',
  emptyHelp:
    'New assignments will appear here after your fleet operator dispatches them.',
  noMatch: 'No shipments in this filter',
  noMatchHelp: 'Choose another filter to see your other shipments.',
  reference: 'Consignment',
  tripReference: 'Trip',
  loaded: 'Loaded',
  atPickup: 'At pickup',
  atDelivery: 'At delivery',
  disputed: 'Disputed',
  cancelled: 'Cancelled',
  recorded: 'Recorded',
  pendingSync: 'Saved on this device — waiting for server confirmation',
  offlineTitle: 'Pending sync',
  syncing: 'Syncing pending actions',
  retrySync: 'Retry syncing pending actions',
} satisfies Record<string, DriverCopyKey>;
export function driverMessages(language: DriverLanguage): DriverMessages {
  return Object.fromEntries(
    Object.entries(en).map(([key, value]) => [
      key,
      translateDriverCopy(language, value),
    ]),
  ) as DriverMessages;
}
export type DriverMessages = { [Key in keyof typeof en]: string };
