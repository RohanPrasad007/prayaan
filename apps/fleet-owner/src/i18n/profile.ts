import { defineAppMessages } from '@vt/i18n';
const en = {
  title: 'PROFILE',
  areas: 'Manage confirmed operating bases and directed service corridors',
  loading: 'Loading owner profile and workspace...',
  scopeRequired: 'Select a fleet business and sign in to load your profile.',
  offline: 'Profile unavailable while offline. Reconnect and retry.',
  loadFailed: 'Could not load profile.',
  stale:
    'Could not refresh profile. Previous details are shown; retry for current information.',
  retry: 'Retry',
  business: 'Fleet business',
  account: 'Account',
  subscription: 'Subscription',
  noEmail: 'No email on profile',
  noPhone: 'No phone on profile',
  noSubscription: 'No active subscription',
  billing: 'View billing',
  signOut: 'SIGN OUT',
  signingOut: 'Signing out...',
  signOutFailed:
    'Sign-out could not be confirmed. Retry sign-out before using this account again.',
  unknownStatus: 'Status unavailable',
  statuses: {
    ACTIVE: 'Active',
    PENDING_REVIEW: 'Pending review',
    SUSPENDED: 'Suspended',
    INACTIVE: 'Inactive',
    TRIAL: 'Trial',
    EXPIRED: 'Expired',
    CANCELLED: 'Cancelled',
    LOCKED: 'Locked',
  },
  ratingsRegion: 'Fleet ratings',
  ratingsTitle: 'Ratings from completed consignments',
  ratingsLoading: 'Loading ratings…',
  ratingsFailed: 'Could not load ratings.',
  ratingsRetry: 'Retry ratings',
  noRatings: 'No ratings yet. No score is assumed.',
  published_one: '{{score}} / 5 · {{total}} published review',
  published_other: '{{score}} / 5 · {{total}} published reviews',
  ratingDetails:
    'Communication: {{communication}} / 5 · Timeliness: {{timeliness}} / 5',
  unavailable: 'Unavailable',
  limitedSample: 'Limited sample: fewer than five published reviews.',
  ratingsPolicy:
    'Verified completed-consignment reviews only; unrated transactions are not treated as positive ratings.',
};
const hi: typeof en = {
  title: 'प्रोफ़ाइल',
  areas: 'पुष्ट संचालन केंद्र और दिशानुसार सेवा मार्ग प्रबंधित करें',
  loading: 'मालिक की प्रोफ़ाइल और कार्यस्थान लोड हो रहे हैं...',
  scopeRequired: 'प्रोफ़ाइल लोड करने के लिए फ़्लीट व्यवसाय चुनें और साइन इन करें।',
  offline: 'ऑफ़लाइन रहते हुए प्रोफ़ाइल उपलब्ध नहीं है। कनेक्शन जोड़ें और फिर प्रयास करें।',
  loadFailed: 'प्रोफ़ाइल लोड नहीं हो सकी।',
  stale:
    'प्रोफ़ाइल की नई जानकारी नहीं मिली। पुराने विवरण दिखाए गए हैं; वर्तमान जानकारी के लिए फिर प्रयास करें।',
  retry: 'फिर प्रयास करें',
  business: 'फ़्लीट व्यवसाय',
  account: 'खाता',
  subscription: 'सदस्यता',
  noEmail: 'प्रोफ़ाइल में ईमेल नहीं है',
  noPhone: 'प्रोफ़ाइल में फ़ोन नहीं है',
  noSubscription: 'कोई सक्रिय सदस्यता नहीं',
  billing: 'बिलिंग देखें',
  signOut: 'साइन आउट',
  signingOut: 'साइन आउट हो रहा है...',
  signOutFailed:
    'साइन आउट की पुष्टि नहीं हो सकी। खाता फिर इस्तेमाल करने से पहले साइन आउट दोबारा करें।',
  unknownStatus: 'स्थिति उपलब्ध नहीं',
  statuses: {
    ACTIVE: 'सक्रिय',
    PENDING_REVIEW: 'समीक्षा लंबित',
    SUSPENDED: 'निलंबित',
    INACTIVE: 'निष्क्रिय',
    TRIAL: 'परीक्षण अवधि',
    EXPIRED: 'समाप्त',
    CANCELLED: 'रद्द',
    LOCKED: 'लॉक है',
  },
  ratingsRegion: 'फ़्लीट रेटिंग',
  ratingsTitle: 'पूरी हुई खेपों की रेटिंग',
  ratingsLoading: 'रेटिंग लोड हो रही है…',
  ratingsFailed: 'रेटिंग लोड नहीं हो सकी।',
  ratingsRetry: 'रेटिंग फिर लोड करें',
  noRatings: 'अभी कोई रेटिंग नहीं है। कोई अंक मानकर नहीं चला गया है।',
  published_one: '{{score}} / 5 · {{total}} प्रकाशित समीक्षा',
  published_other: '{{score}} / 5 · {{total}} प्रकाशित समीक्षाएँ',
  ratingDetails: 'संवाद: {{communication}} / 5 · समयबद्धता: {{timeliness}} / 5',
  unavailable: 'उपलब्ध नहीं',
  limitedSample: 'सीमित नमूना: पाँच से कम प्रकाशित समीक्षाएँ।',
  ratingsPolicy:
    'केवल सत्यापित पूरी हुई खेपों की समीक्षाएँ; बिना रेटिंग वाले लेनदेन को सकारात्मक रेटिंग नहीं माना जाता।',
};
const kn: typeof en = {
  title: 'ಪ್ರೊಫೈಲ್',
  areas: 'ದೃಢೀಕೃತ ಕಾರ್ಯಾಚರಣೆ ನೆಲೆಗಳು ಮತ್ತು ದಿಕ್ಕು ನಿರ್ದಿಷ್ಟ ಸೇವಾ ಮಾರ್ಗಗಳನ್ನು ನಿರ್ವಹಿಸಿ',
  loading: 'ಮಾಲೀಕರ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಕಾರ್ಯಸ್ಥಳ ಲೋಡ್ ಆಗುತ್ತಿವೆ...',
  scopeRequired: 'ಪ್ರೊಫೈಲ್ ಲೋಡ್ ಮಾಡಲು ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  offline: 'ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಪ್ರೊಫೈಲ್ ಲಭ್ಯವಿಲ್ಲ. ಸಂಪರ್ಕ ಮರುಸ್ಥಾಪಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  loadFailed: 'ಪ್ರೊಫೈಲ್ ಲೋಡ್ ಆಗಲಿಲ್ಲ.',
  stale: 'ಪ್ರೊಫೈಲ್‌ನ ಹೊಸ ಮಾಹಿತಿ ಸಿಗಲಿಲ್ಲ. ಹಿಂದಿನ ವಿವರಗಳಿವೆ; ಪ್ರಸ್ತುತ ಮಾಹಿತಿಗಾಗಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  business: 'ಫ್ಲೀಟ್ ವ್ಯವಹಾರ',
  account: 'ಖಾತೆ',
  subscription: 'ಚಂದಾದಾರಿಕೆ',
  noEmail: 'ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಇಮೇಲ್ ಇಲ್ಲ',
  noPhone: 'ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಫೋನ್ ಇಲ್ಲ',
  noSubscription: 'ಸಕ್ರಿಯ ಚಂದಾದಾರಿಕೆ ಇಲ್ಲ',
  billing: 'ಬಿಲ್ಲಿಂಗ್ ನೋಡಿ',
  signOut: 'ಸೈನ್ ಔಟ್',
  signingOut: 'ಸೈನ್ ಔಟ್ ಆಗುತ್ತಿದೆ...',
  signOutFailed: 'ಸೈನ್ ಔಟ್ ದೃಢವಾಗಿಲ್ಲ. ಖಾತೆ ಮತ್ತೆ ಬಳಸುವ ಮೊದಲು ಸೈನ್ ಔಟ್ ಮರುಪ್ರಯತ್ನಿಸಿ.',
  unknownStatus: 'ಸ್ಥಿತಿ ಲಭ್ಯವಿಲ್ಲ',
  statuses: {
    ACTIVE: 'ಸಕ್ರಿಯ',
    PENDING_REVIEW: 'ಪರಿಶೀಲನೆ ಬಾಕಿ',
    SUSPENDED: 'ಅಮಾನತುಗೊಂಡಿದೆ',
    INACTIVE: 'ನಿಷ್ಕ್ರಿಯ',
    TRIAL: 'ಪ್ರಯೋಗ ಅವಧಿ',
    EXPIRED: 'ಅವಧಿ ಮುಗಿದಿದೆ',
    CANCELLED: 'ರದ್ದಾಗಿದೆ',
    LOCKED: 'ಲಾಕ್ ಆಗಿದೆ',
  },
  ratingsRegion: 'ಫ್ಲೀಟ್ ರೇಟಿಂಗ್‌ಗಳು',
  ratingsTitle: 'ಪೂರ್ಣಗೊಂಡ ಸರಕು ಸಾಗಣೆಗಳ ರೇಟಿಂಗ್‌ಗಳು',
  ratingsLoading: 'ರೇಟಿಂಗ್‌ಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ…',
  ratingsFailed: 'ರೇಟಿಂಗ್‌ಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಆಗಲಿಲ್ಲ.',
  ratingsRetry: 'ರೇಟಿಂಗ್‌ಗಳನ್ನು ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ',
  noRatings: 'ಇನ್ನೂ ರೇಟಿಂಗ್‌ಗಳಿಲ್ಲ. ಯಾವುದೇ ಅಂಕವನ್ನು ಊಹಿಸಿಲ್ಲ.',
  published_one: '{{score}} / 5 · {{total}} ಪ್ರಕಟಿತ ವಿಮರ್ಶೆ',
  published_other: '{{score}} / 5 · {{total}} ಪ್ರಕಟಿತ ವಿಮರ್ಶೆಗಳು',
  ratingDetails: 'ಸಂವಹನ: {{communication}} / 5 · ಸಮಯಪಾಲನೆ: {{timeliness}} / 5',
  unavailable: 'ಲಭ್ಯವಿಲ್ಲ',
  limitedSample: 'ಸೀಮಿತ ಮಾದರಿ: ಐದಕ್ಕಿಂತ ಕಡಿಮೆ ಪ್ರಕಟಿತ ವಿಮರ್ಶೆಗಳು.',
  ratingsPolicy:
    'ದೃಢೀಕೃತ ಪೂರ್ಣಗೊಂಡ ಸರಕು ಸಾಗಣೆಯ ವಿಮರ್ಶೆಗಳು ಮಾತ್ರ; ರೇಟಿಂಗ್ ಇಲ್ಲದ ವ್ಯವಹಾರಗಳನ್ನು ಸಕಾರಾತ್ಮಕ ರೇಟಿಂಗ್ ಎಂದು ಪರಿಗಣಿಸುವುದಿಲ್ಲ.',
};
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetProfile: typeof en;
  }
}
export const fleetProfileResources = defineAppMessages('vtFleetProfile', {
  en,
  hi,
  kn,
});
export function profileStatusKey(
  value: string,
): keyof typeof en.statuses | undefined {
  return Object.prototype.hasOwnProperty.call(en.statuses, value)
    ? (value as keyof typeof en.statuses)
    : undefined;
}
