import { DbBusiness, DbBusinessCapability } from './schema-entities';

export interface VendorProfile {
  id: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: {
    line1: string;
    city: string;
    state: string;
    pincode: string;
  };
  gstin?: string;
  pan?: string;
  isVerified: boolean;
  role: 'vendor'; // Permitted BUYER/SELLER modes come from the validated business
  subscriptionStatus: 'active' | 'inactive' | 'expired' | 'pending';
  listingPublicationEligible: boolean;
  manualPriceUpdatesRemainingToday: number; // Max 2 per IST calendar day

  // Normalized Schema Reference (Difference 3 as per data.md)
  business?: DbBusiness;
  capabilities?: DbBusinessCapability[];
  businesses?: any[];
}
