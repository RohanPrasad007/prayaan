import { fleetRequestResources } from './requests';
import { fleetSelectionResources } from './selection';
import { fleetDriverResources } from './drivers';
import { fleetVehicleResources } from './vehicles';
import { fleetProfileResources } from './profile';
import { fleetNotificationResources } from './notifications';
import { fleetDashboardResources } from './dashboard';
import { fleetNavigationResources } from './navigation';
import { fleetAuthResources } from './auth';
import { fleetAccessResources } from './access';
import { fleetOnboardingResources } from './onboarding';
export const fleetResources = {
  en: {
    ...fleetSelectionResources.en,
    ...fleetRequestResources.en,
    ...fleetDriverResources.en,
    ...fleetVehicleResources.en,
    ...fleetAuthResources.en,
    ...fleetAccessResources.en,
    ...fleetOnboardingResources.en,
    ...fleetNavigationResources.en,
    ...fleetDashboardResources.en,
    ...fleetProfileResources.en,
    ...fleetNotificationResources.en,
  },
  hi: {
    ...fleetSelectionResources.hi,
    ...fleetRequestResources.hi,
    ...fleetDriverResources.hi,
    ...fleetVehicleResources.hi,
    ...fleetAuthResources.hi,
    ...fleetAccessResources.hi,
    ...fleetOnboardingResources.hi,
    ...fleetNavigationResources.hi,
    ...fleetDashboardResources.hi,
    ...fleetProfileResources.hi,
    ...fleetNotificationResources.hi,
  },
  kn: {
    ...fleetSelectionResources.kn,
    ...fleetRequestResources.kn,
    ...fleetDriverResources.kn,
    ...fleetVehicleResources.kn,
    ...fleetAuthResources.kn,
    ...fleetAccessResources.kn,
    ...fleetOnboardingResources.kn,
    ...fleetNavigationResources.kn,
    ...fleetDashboardResources.kn,
    ...fleetProfileResources.kn,
    ...fleetNotificationResources.kn,
  },
};
