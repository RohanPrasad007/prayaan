import { defineAppMessages } from '@vt/i18n';
export function isBankRecordState(
  key: string,
): key is keyof typeof en.bankStates {
  return Object.hasOwn(en.bankStates, key);
}
const en = {
  lookupExample:
    'Choose Business, Order or Trip and enter its complete public reference (for example VT-…) or UUID, 3–100 characters. A business name is not an exact reference.',
  broaderRecords: 'Search names or partial references in Records',
  invalidLookupInput:
    'Choose a supported type and a complete reference of 3–100 characters. No lookup has been sent.',
  lookupNotFound:
    'No {{type}} matches “{{reference}}”. Check the type and complete reference, or try the broader Records search.',
  backLookup: 'Back to exact lookup',
  businessKinds: { VENDOR: 'Vendor business', FLEET_OWNER: 'Fleet business' },
  bankStates: {
    INSTRUCTED: 'Instructions recorded',
    ACKNOWLEDGED: 'Beneficiary acknowledged',
    PAYER_CLAIMED: 'Payer reports transfer sent',
    PAYEE_CONFIRMED: 'Payee reports credit',
    DISPUTED: 'Disputed',
    REVERSED: 'Reversal recorded',
    VOIDED: 'Instruction voided',
  },
  recordDetails: 'Technical record details',
  invalidWorkspace:
    'Record context is incomplete or outside the supported bounds. Refresh before relying on its relationships.',
  missingReference: 'Reference unavailable',
  bankBoundary:
    'Party-recorded bank instructions and confirmations only. This workspace cannot independently confirm bank credit.',
  eventsUnavailable: 'Linked event information is unavailable.',
  exactSearch: 'Exact-reference search',
  lookup: 'Record lookup',
  lookupHelp:
    'Find one business, order or trip by exact public reference or ID. This screen omits contacts, banking, documents and private media.',
  type: 'Record type',
  reference: 'Exact reference or ID',
  hint: 'VT-… or UUID',
  searching: 'Searching…',
  search: 'Search',
  types: {
    business: 'Business',
    order: 'Order',
    trip: 'Trip',
    consignment: 'Consignment',
  },
  summary: '{{type}} summary',
  unknownType: 'Record type: {{code}}',
  open: 'Open linked workspace',
  timeline: 'Timeline',
  noTimeline: 'No timeline events available for this record.',
  lookupFailed:
    'Lookup failed. Check the reference and diagnostic code, then search again.',
  context: 'Linked operational context',
  workspace: 'Record workspace',
  workspaceHelp:
    'Read-only, bounded operational context. Party bank confirmations are not independently verified settlement.',
  another: 'Find another record',
  refresh: 'Refresh record',
  unavailable: 'Record unavailable. Refresh and try again.',
  loading: 'Loading linked records…',
  events: 'Recent trip events',
  noEvents: 'No linked trip events.',
  bound: 'Bounded to 30 linked records; refine search for more.',
  empty: 'No linked records.',
  groups: {
    businesses: 'businesses',
    orders: 'orders',
    consignments: 'consignments',
    trips: 'trips',
    cases: 'cases',
    bank: 'bank',
  },
  paise: '{{amount}} paise',
  technical: 'Technical field: {{code}}',
  fields: {
    id: 'ID',
    public_ref: 'Public reference',
    name: 'Name',
    kind: 'Kind',
    status: 'Status',
    created_at: 'Created at',
    buyer_business_id: 'Buyer business ID',
    owner_business_id: 'Fleet business ID',
    seller_business_id: 'Seller business ID',
    order_id: 'Order ID',
    placed_at: 'Placed at',
    planned_start_at: 'Planned start',
    planned_end_at: 'Planned end',
  },
} as const;
const hi = {
  lookupExample:
    'व्यवसाय, ऑर्डर या यात्रा चुनें और उसका पूरा सार्वजनिक संदर्भ (जैसे VT-…) या UUID भरें, 3–100 अक्षर। व्यवसाय का नाम सटीक संदर्भ नहीं है।',
  broaderRecords: 'रिकॉर्ड में नाम या आंशिक संदर्भ खोजें',
  invalidLookupInput:
    'समर्थित प्रकार और 3–100 अक्षर का पूरा संदर्भ चुनें। कोई खोज नहीं भेजी गई है।',
  lookupNotFound:
    '“{{reference}}” से कोई {{type}} नहीं मिला। प्रकार और पूरा संदर्भ जाँचें या रिकॉर्ड में व्यापक खोज करें।',
  backLookup: 'सटीक खोज पर वापस जाएँ',
  businessKinds: { VENDOR: 'विक्रेता व्यवसाय', FLEET_OWNER: 'फ़्लीट व्यवसाय' },
  bankStates: {
    INSTRUCTED: 'निर्देश दर्ज',
    ACKNOWLEDGED: 'लाभार्थी ने स्वीकार किया',
    PAYER_CLAIMED: 'भुगतानकर्ता ने हस्तांतरण भेजने की सूचना दी',
    PAYEE_CONFIRMED: 'प्राप्तकर्ता ने रकम आने की सूचना दी',
    DISPUTED: 'विवादित',
    REVERSED: 'वापसी दर्ज',
    VOIDED: 'निर्देश निरस्त',
  },
  recordDetails: 'रिकॉर्ड का तकनीकी विवरण',
  invalidWorkspace:
    'रिकॉर्ड का संदर्भ अधूरा है या समर्थित सीमा के बाहर है। संबंधित रिकॉर्ड पर भरोसा करने से पहले फिर लोड करें।',
  missingReference: 'संदर्भ उपलब्ध नहीं है',
  bankBoundary:
    'केवल पक्षों द्वारा दर्ज बैंक निर्देश और पुष्टि। यह कार्यक्षेत्र स्वतंत्र रूप से बैंक में रकम आने की पुष्टि नहीं कर सकता।',
  eventsUnavailable: 'संबंधित घटनाओं की जानकारी उपलब्ध नहीं है।',
  exactSearch: 'सटीक संदर्भ खोज',
  lookup: 'रिकॉर्ड खोज',
  lookupHelp:
    'सटीक सार्वजनिक संदर्भ या ID से व्यवसाय, ऑर्डर या यात्रा खोजें। इस स्क्रीन में संपर्क, बैंक विवरण, दस्तावेज़ और निजी मीडिया नहीं दिखाए जाते।',
  type: 'रिकॉर्ड का प्रकार',
  reference: 'सटीक संदर्भ या ID',
  hint: 'VT-… या UUID',
  searching: 'खोज जारी है…',
  search: 'खोजें',
  types: {
    business: 'व्यवसाय',
    order: 'ऑर्डर',
    trip: 'यात्रा',
    consignment: 'खेप',
  },
  summary: '{{type}} का सारांश',
  unknownType: 'रिकॉर्ड प्रकार: {{code}}',
  open: 'संबंधित कार्यक्षेत्र खोलें',
  timeline: 'समयरेखा',
  noTimeline: 'इस रिकॉर्ड के लिए समयरेखा की घटनाएँ उपलब्ध नहीं हैं।',
  lookupFailed: 'खोज विफल हुई। संदर्भ और जाँच कोड देखें, फिर दोबारा खोजें।',
  context: 'संबंधित परिचालन संदर्भ',
  workspace: 'रिकॉर्ड कार्यक्षेत्र',
  workspaceHelp:
    'केवल पढ़ने योग्य, सीमित परिचालन संदर्भ। पक्षों की बैंक पुष्टि स्वतंत्र रूप से सत्यापित निपटान नहीं है।',
  another: 'दूसरा रिकॉर्ड खोजें',
  refresh: 'रिकॉर्ड फिर से लाएँ',
  unavailable: 'रिकॉर्ड उपलब्ध नहीं है। फिर से लोड करके प्रयास करें।',
  loading: 'संबंधित रिकॉर्ड लोड हो रहे हैं…',
  events: 'यात्रा की हाल की घटनाएँ',
  noEvents: 'यात्रा की कोई संबंधित घटना नहीं है।',
  bound: 'अधिकतम 30 संबंधित रिकॉर्ड; अधिक के लिए खोज सीमित करें।',
  empty: 'कोई संबंधित रिकॉर्ड नहीं है।',
  groups: {
    businesses: 'व्यवसाय',
    orders: 'ऑर्डर',
    consignments: 'खेप',
    trips: 'यात्राएँ',
    cases: 'मामले',
    bank: 'बैंक',
  },
  paise: '{{amount}} पैसे',
  technical: 'तकनीकी फ़ील्ड: {{code}}',
  fields: {
    id: 'ID',
    public_ref: 'सार्वजनिक संदर्भ',
    name: 'नाम',
    kind: 'प्रकार',
    status: 'स्थिति',
    created_at: 'बनाने का समय',
    buyer_business_id: 'खरीदार व्यवसाय ID',
    owner_business_id: 'फ़्लीट व्यवसाय ID',
    seller_business_id: 'विक्रेता व्यवसाय ID',
    order_id: 'ऑर्डर ID',
    placed_at: 'ऑर्डर देने का समय',
    planned_start_at: 'नियोजित शुरुआत',
    planned_end_at: 'नियोजित अंत',
  },
} as const;
const kn = {
  lookupExample:
    'ವ್ಯಾಪಾರ, ಆರ್ಡರ್ ಅಥವಾ ಪ್ರಯಾಣ ಆಯ್ಕೆಮಾಡಿ; ಪೂರ್ಣ ಸಾರ್ವಜನಿಕ ಉಲ್ಲೇಖ (ಉದಾ. VT-…) ಅಥವಾ UUID ನಮೂದಿಸಿ, 3–100 ಅಕ್ಷರಗಳು. ವ್ಯಾಪಾರದ ಹೆಸರು ನಿಖರ ಉಲ್ಲೇಖವಲ್ಲ.',
  broaderRecords: 'ದಾಖಲೆಗಳಲ್ಲಿ ಹೆಸರು ಅಥವಾ ಭಾಗಶಃ ಉಲ್ಲೇಖ ಹುಡುಕಿ',
  invalidLookupInput:
    'ಬೆಂಬಲಿತ ಪ್ರಕಾರ ಮತ್ತು 3–100 ಅಕ್ಷರಗಳ ಪೂರ್ಣ ಉಲ್ಲೇಖ ಆಯ್ಕೆಮಾಡಿ. ಹುಡುಕಾಟ ಕಳುಹಿಸಿಲ್ಲ.',
  lookupNotFound:
    '“{{reference}}” ಗೆ ಹೊಂದುವ {{type}} ಇಲ್ಲ. ಪ್ರಕಾರ ಮತ್ತು ಪೂರ್ಣ ಉಲ್ಲೇಖ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ದಾಖಲೆಗಳಲ್ಲಿ ವ್ಯಾಪಕವಾಗಿ ಹುಡುಕಿ.',
  backLookup: 'ನಿಖರ ಹುಡುಕಾಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
  businessKinds: { VENDOR: 'ಮಾರಾಟಗಾರ ವ್ಯಾಪಾರ', FLEET_OWNER: 'ಫ್ಲೀಟ್ ವ್ಯಾಪಾರ' },
  bankStates: {
    INSTRUCTED: 'ಸೂಚನೆಗಳು ದಾಖಲಾಗಿವೆ',
    ACKNOWLEDGED: 'ಫಲಾನುಭವಿ ಒಪ್ಪಿದ್ದಾರೆ',
    PAYER_CLAIMED: 'ಪಾವತಿದಾರರು ವರ್ಗಾವಣೆ ಕಳುಹಿಸಿದ್ದಾಗಿ ತಿಳಿಸಿದ್ದಾರೆ',
    PAYEE_CONFIRMED: 'ಸ್ವೀಕರಿಸುವವರು ಜಮೆಯಾಗಿದೆ ಎಂದು ತಿಳಿಸಿದ್ದಾರೆ',
    DISPUTED: 'ವಿವಾದಿತ',
    REVERSED: 'ಹಿಂತಿರುಗಿಸುವಿಕೆ ದಾಖಲಾಗಿದೆ',
    VOIDED: 'ಸೂಚನೆ ರದ್ದಾಗಿದೆ',
  },
  recordDetails: 'ತಾಂತ್ರಿಕ ದಾಖಲೆ ವಿವರಗಳು',
  invalidWorkspace:
    'ದಾಖಲೆಯ ಸಂದರ್ಭ ಅಪೂರ್ಣವಾಗಿದೆ ಅಥವಾ ಬೆಂಬಲಿತ ಮಿತಿಯ ಹೊರಗಿದೆ. ಸಂಬಂಧಿತ ದಾಖಲೆಗಳನ್ನು ಅವಲಂಬಿಸುವ ಮೊದಲು ಮರುಲೋಡ್ ಮಾಡಿ.',
  missingReference: 'ಉಲ್ಲೇಖ ಲಭ್ಯವಿಲ್ಲ',
  bankBoundary:
    'ಪಕ್ಷಗಳು ದಾಖಲಿಸಿದ ಬ್ಯಾಂಕ್ ಸೂಚನೆಗಳು ಮತ್ತು ದೃಢೀಕರಣಗಳು ಮಾತ್ರ. ಈ ಕಾರ್ಯಕ್ಷೇತ್ರವು ಬ್ಯಾಂಕ್ ಜಮೆಯನ್ನು ಸ್ವತಂತ್ರವಾಗಿ ಖಚಿತಪಡಿಸುವುದಿಲ್ಲ.',
  eventsUnavailable: 'ಸಂಬಂಧಿತ ಘಟನೆಗಳ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.',
  exactSearch: 'ನಿಖರ ಉಲ್ಲೇಖ ಹುಡುಕಾಟ',
  lookup: 'ದಾಖಲೆ ಹುಡುಕಾಟ',
  lookupHelp:
    'ನಿಖರ ಸಾರ್ವಜನಿಕ ಉಲ್ಲೇಖ ಅಥವಾ ID ಬಳಸಿ ವ್ಯವಹಾರ, ಆರ್ಡರ್ ಅಥವಾ ಪ್ರಯಾಣ ಹುಡುಕಿ. ಈ ಪರದೆಯಲ್ಲಿ ಸಂಪರ್ಕ, ಬ್ಯಾಂಕ್ ವಿವರ, ದಾಖಲೆಗಳು ಮತ್ತು ಖಾಸಗಿ ಮಾಧ್ಯಮ ತೋರಿಸಲಾಗುವುದಿಲ್ಲ.',
  type: 'ದಾಖಲೆಯ ಪ್ರಕಾರ',
  reference: 'ನಿಖರ ಉಲ್ಲೇಖ ಅಥವಾ ID',
  hint: 'VT-… ಅಥವಾ UUID',
  searching: 'ಹುಡುಕಲಾಗುತ್ತಿದೆ…',
  search: 'ಹುಡುಕಿ',
  types: {
    business: 'ವ್ಯವಹಾರ',
    order: 'ಆರ್ಡರ್',
    trip: 'ಪ್ರಯಾಣ',
    consignment: 'ಸರಕು ರವಾನೆ',
  },
  summary: '{{type}} ಸಾರಾಂಶ',
  unknownType: 'ದಾಖಲೆ ಪ್ರಕಾರ: {{code}}',
  open: 'ಸಂಬಂಧಿತ ಕಾರ್ಯಕ್ಷೇತ್ರ ತೆರೆಯಿರಿ',
  timeline: 'ಕಾಲರೇಖೆ',
  noTimeline: 'ಈ ದಾಖಲೆಗೆ ಕಾಲರೇಖೆಯ ಘಟನೆಗಳು ಲಭ್ಯವಿಲ್ಲ.',
  lookupFailed: 'ಹುಡುಕಾಟ ವಿಫಲವಾಗಿದೆ. ಉಲ್ಲೇಖ ಮತ್ತು ದೋಷ ಕೋಡ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಹುಡುಕಿ.',
  context: 'ಸಂಬಂಧಿತ ಕಾರ್ಯಾಚರಣೆಯ ಸಂದರ್ಭ',
  workspace: 'ದಾಖಲೆ ಕಾರ್ಯಕ್ಷೇತ್ರ',
  workspaceHelp:
    'ಓದಲು ಮಾತ್ರ ಇರುವ ಸೀಮಿತ ಕಾರ್ಯಾಚರಣೆಯ ಸಂದರ್ಭ. ಪಕ್ಷಗಳ ಬ್ಯಾಂಕ್ ದೃಢೀಕರಣವು ಸ್ವತಂತ್ರವಾಗಿ ಪರಿಶೀಲಿಸಿದ ಪಾವತಿ ಇತ್ಯರ್ಥವಲ್ಲ.',
  another: 'ಇನ್ನೊಂದು ದಾಖಲೆ ಹುಡುಕಿ',
  refresh: 'ದಾಖಲೆ ಮತ್ತೆ ಪಡೆಯಿರಿ',
  unavailable: 'ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ. ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  loading: 'ಸಂಬಂಧಿತ ದಾಖಲೆಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ…',
  events: 'ಪ್ರಯಾಣದ ಇತ್ತೀಚಿನ ಘಟನೆಗಳು',
  noEvents: 'ಸಂಬಂಧಿತ ಪ್ರಯಾಣದ ಘಟನೆಗಳಿಲ್ಲ.',
  bound: 'ಗರಿಷ್ಠ 30 ಸಂಬಂಧಿತ ದಾಖಲೆಗಳು; ಹೆಚ್ಚಿನದಕ್ಕೆ ಹುಡುಕಾಟವನ್ನು ಮಿತಿಗೊಳಿಸಿ.',
  empty: 'ಸಂಬಂಧಿತ ದಾಖಲೆಗಳಿಲ್ಲ.',
  groups: {
    businesses: 'ವ್ಯವಹಾರಗಳು',
    orders: 'ಆರ್ಡರ್‌ಗಳು',
    consignments: 'ಸರಕು ರವಾನೆಗಳು',
    trips: 'ಪ್ರಯಾಣಗಳು',
    cases: 'ಪ್ರಕರಣಗಳು',
    bank: 'ಬ್ಯಾಂಕ್',
  },
  paise: '{{amount}} ಪೈಸೆ',
  technical: 'ತಾಂತ್ರಿಕ ಕ್ಷೇತ್ರ: {{code}}',
  fields: {
    id: 'ID',
    public_ref: 'ಸಾರ್ವಜನಿಕ ಉಲ್ಲೇಖ',
    name: 'ಹೆಸರು',
    kind: 'ಪ್ರಕಾರ',
    status: 'ಸ್ಥಿತಿ',
    created_at: 'ರಚಿಸಿದ ಸಮಯ',
    buyer_business_id: 'ಖರೀದಿದಾರ ವ್ಯವಹಾರ ID',
    owner_business_id: 'ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ID',
    seller_business_id: 'ಮಾರಾಟಗಾರ ವ್ಯವಹಾರ ID',
    order_id: 'ಆರ್ಡರ್ ID',
    placed_at: 'ಆರ್ಡರ್ ನೀಡಿದ ಸಮಯ',
    planned_start_at: 'ಯೋಜಿತ ಆರಂಭ',
    planned_end_at: 'ಯೋಜಿತ ಅಂತ್ಯ',
  },
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtAdminRecords: typeof en;
  }
}
export const recordResources = defineAppMessages('vtAdminRecords', {
  en,
  hi,
  kn,
});
export function isRecordField(key: string): key is keyof typeof en.fields {
  return Object.hasOwn(en.fields, key);
}
export function isRecordType(key: string): key is keyof typeof en.types {
  return Object.hasOwn(en.types, key);
}
