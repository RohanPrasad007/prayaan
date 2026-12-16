import { createTextI18n, defineAppMessages, indianLocales } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';
const en = {
  title: 'Drivers',
  scope:
    'Drivers returned for the selected Fleet business. App activation, recorded KYC, duty and current assignments are separate checks.',
  search: 'Search name, reference, email or vehicle',
  clear: 'Clear search and filters',
  activation: 'App account',
  pending: 'Activation pending',
  active: 'Account activated',
  suspended: 'Account suspended',
  unknown: 'Not confirmed',
  kyc: 'Recorded KYC',
  duty: 'Duty',
  AVAILABLE: 'On duty',
  OFF_DUTY: 'Off duty',
  ON_ASSIGNMENT: 'On trip',
  UNKNOWN: 'Duty unknown',
  ALL: 'All drivers',
  VERIFIED: 'Recorded approved',
  REJECTED: 'Rejected',
  PENDING_REVIEW: 'Review pending',
  UPLOADED_AWAITING_REVIEW: 'Review pending',
  NOT_UPLOADED: 'Documents not recorded',
  assignment: 'Current assignment',
  noAssignment: 'No active assignment returned',
  assignmentUnknown: 'Assignment check unavailable or incomplete',
  limit:
    'The existing assignment endpoint returns at most 100 records. Unmatched Drivers are not confirmed free.',
  review: 'Review profile',
  reviewTrip: 'Review active assignment',
  activate: 'Prepare activation',
  reviewKyc: 'Review KYC and documents',
  phone: 'Operational phone (masked)',
  email: 'Driver login email',
  missing: 'Not recorded',
  back: 'Back to drivers',
  capabilities: 'Capabilities and assignment checks',
  capabilityHelp:
    'Vehicle, cargo and route eligibility are checked during transport planning. Activation, recorded approval or being on duty alone does not authorize dispatch.',
  copyError: 'Could not copy. Select the code and copy it manually.',
  codeError:
    'Activation could not be confirmed. Refresh the profile before trying again.',
  codeNotice:
    'Share this code only with this Driver. Generating another code replaces previous unused codes; a generated code does not activate the account.',
  linkedAccount:
    'The account is activated. A current device session and dispatch eligibility are not checked here.',
  refresh: 'Refresh profile',
  expiryUnknown: 'Expiry not returned',
  issuedHours:
    'Issued for {{hours}} hours; expiry is relative to generation, not page refresh.',
  copy: 'Copy code',
  copied: 'Copied',
  reference: 'Reference',
  vehicle: 'Standing vehicle preference',
  vehicleHelp: 'A standing preference does not create a trip assignment.',
  returned: 'Returned drivers: {{total}}',
  register: 'Register driver',
} as const;
const hi: Record<keyof typeof en, string> = {
  title: 'ड्राइवर',
  scope:
    'चुने गए फ़्लीट व्यवसाय के ड्राइवर। ऐप सक्रियण, दर्ज KYC, ड्यूटी और वर्तमान आवंटन अलग जाँच हैं।',
  search: 'नाम, संदर्भ, ईमेल या वाहन खोजें',
  clear: 'खोज और फ़िल्टर साफ़ करें',
  activation: 'ऐप खाता',
  pending: 'सक्रियण बाकी',
  active: 'खाता सक्रिय',
  suspended: 'खाता निलंबित',
  unknown: 'पुष्टि नहीं हुई',
  kyc: 'दर्ज KYC',
  duty: 'ड्यूटी',
  AVAILABLE: 'ड्यूटी पर',
  OFF_DUTY: 'ड्यूटी से बाहर',
  ON_ASSIGNMENT: 'यात्रा पर',
  UNKNOWN: 'ड्यूटी अज्ञात',
  ALL: 'सभी ड्राइवर',
  VERIFIED: 'दर्ज अनुमोदन',
  REJECTED: 'अस्वीकृत',
  PENDING_REVIEW: 'समीक्षा बाकी',
  UPLOADED_AWAITING_REVIEW: 'समीक्षा बाकी',
  NOT_UPLOADED: 'दस्तावेज़ दर्ज नहीं',
  assignment: 'वर्तमान आवंटन',
  noAssignment: 'कोई सक्रिय आवंटन नहीं मिला',
  assignmentUnknown: 'आवंटन जाँच अनुपलब्ध या अधूरी',
  limit:
    'मौजूदा आवंटन स्रोत अधिकतम 100 रिकॉर्ड देता है। मेल न मिलने पर ड्राइवर को खाली न मानें।',
  review: 'प्रोफ़ाइल देखें',
  reviewTrip: 'सक्रिय आवंटन देखें',
  activate: 'सक्रियण तैयार करें',
  reviewKyc: 'KYC और दस्तावेज़ देखें',
  phone: 'संचालन फ़ोन (आंशिक)',
  email: 'ड्राइवर लॉगिन ईमेल',
  missing: 'दर्ज नहीं',
  back: 'ड्राइवरों पर वापस जाएँ',
  capabilities: 'क्षमताएँ और आवंटन जाँच',
  capabilityHelp:
    'वाहन, माल और मार्ग पात्रता परिवहन योजना में जाँची जाती है। केवल सक्रियण, दर्ज अनुमोदन या ड्यूटी रवानगी की अनुमति नहीं है।',
  copyError: 'कॉपी नहीं हुआ। कोड चुनकर स्वयं कॉपी करें।',
  codeError: 'सक्रियण की पुष्टि नहीं हुई। फिर प्रयास से पहले प्रोफ़ाइल रीफ़्रेश करें।',
  codeNotice:
    'यह कोड केवल इस ड्राइवर से साझा करें। नया कोड पुराने अप्रयुक्त कोड बदलता है; कोड बनने से खाता सक्रिय नहीं होता।',
  linkedAccount:
    'खाता सक्रिय है। वर्तमान डिवाइस सत्र और रवानगी पात्रता यहाँ नहीं जाँचे गए हैं।',
  refresh: 'प्रोफ़ाइल रीफ़्रेश करें',
  expiryUnknown: 'समाप्ति समय नहीं मिला',
  issuedHours: 'बनने से {{hours}} घंटे तक; समय पेज रीफ़्रेश से नहीं बढ़ता।',
  copy: 'कोड कॉपी करें',
  copied: 'कॉपी हुआ',
  reference: 'संदर्भ',
  vehicle: 'स्थायी वाहन प्राथमिकता',
  vehicleHelp: 'स्थायी प्राथमिकता यात्रा आवंटन नहीं बनाती।',
  returned: 'प्राप्त ड्राइवर: {{total}}',
  register: 'ड्राइवर पंजीकृत करें',
};
const kn: Record<keyof typeof en, string> = {
  title: 'ಚಾಲಕರು',
  scope:
    'ಆಯ್ದ ಫ್ಲೀಟ್ ವ್ಯವಹಾರದ ಚಾಲಕರು. ಆ್ಯಪ್ ಸಕ್ರಿಯತೆ, ದಾಖಲಾದ KYC, ಕರ್ತವ್ಯ ಮತ್ತು ಪ್ರಸ್ತುತ ನಿಯೋಜನೆಗಳು ಪ್ರತ್ಯೇಕ ಪರಿಶೀಲನೆಗಳು.',
  search: 'ಹೆಸರು, ಉಲ್ಲೇಖ, ಇಮೇಲ್ ಅಥವಾ ವಾಹನ ಹುಡುಕಿ',
  clear: 'ಹುಡುಕಾಟ ಮತ್ತು ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ',
  activation: 'ಆ್ಯಪ್ ಖಾತೆ',
  pending: 'ಸಕ್ರಿಯತೆ ಬಾಕಿ',
  active: 'ಖಾತೆ ಸಕ್ರಿಯವಾಗಿದೆ',
  suspended: 'ಖಾತೆ ಅಮಾನತಾಗಿದೆ',
  unknown: 'ದೃಢಪಟ್ಟಿಲ್ಲ',
  kyc: 'ದಾಖಲಾದ KYC',
  duty: 'ಕರ್ತವ್ಯ',
  AVAILABLE: 'ಕರ್ತವ್ಯದಲ್ಲಿದ್ದಾರೆ',
  OFF_DUTY: 'ಕರ್ತವ್ಯದ ಹೊರಗೆ',
  ON_ASSIGNMENT: 'ಪ್ರಯಾಣದಲ್ಲಿದ್ದಾರೆ',
  UNKNOWN: 'ಕರ್ತವ್ಯ ತಿಳಿದಿಲ್ಲ',
  ALL: 'ಎಲ್ಲ ಚಾಲಕರು',
  VERIFIED: 'ದಾಖಲಾದ ಅನುಮೋದನೆ',
  REJECTED: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
  PENDING_REVIEW: 'ಪರಿಶೀಲನೆ ಬಾಕಿ',
  UPLOADED_AWAITING_REVIEW: 'ಪರಿಶೀಲನೆ ಬಾಕಿ',
  NOT_UPLOADED: 'ದಾಖಲೆಗಳು ದಾಖಲಾಗಿಲ್ಲ',
  assignment: 'ಪ್ರಸ್ತುತ ನಿಯೋಜನೆ',
  noAssignment: 'ಸಕ್ರಿಯ ನಿಯೋಜನೆ ಬಂದಿಲ್ಲ',
  assignmentUnknown: 'ನಿಯೋಜನೆ ಪರಿಶೀಲನೆ ಲಭ್ಯವಿಲ್ಲ ಅಥವಾ ಅಪೂರ್ಣ',
  limit:
    'ಈಗಿನ ನಿಯೋಜನೆ ಮೂಲ ಗರಿಷ್ಠ 100 ದಾಖಲೆಗಳನ್ನು ನೀಡುತ್ತದೆ. ಹೊಂದದ ಚಾಲಕರು ಖಾಲಿ ಎಂದು ದೃಢಪಟ್ಟಿಲ್ಲ.',
  review: 'ಪ್ರೊಫೈಲ್ ಪರಿಶೀಲಿಸಿ',
  reviewTrip: 'ಸಕ್ರಿಯ ನಿಯೋಜನೆ ಪರಿಶೀಲಿಸಿ',
  activate: 'ಸಕ್ರಿಯತೆ ಸಿದ್ಧಪಡಿಸಿ',
  reviewKyc: 'KYC ಮತ್ತು ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ',
  phone: 'ಕಾರ್ಯಾಚರಣೆಯ ಫೋನ್ (ಮರೆಮಾಡಲಾಗಿದೆ)',
  email: 'ಚಾಲಕ ಲಾಗಿನ್ ಇಮೇಲ್',
  missing: 'ದಾಖಲಾಗಿಲ್ಲ',
  back: 'ಚಾಲಕರಿಗೆ ಹಿಂತಿರುಗಿ',
  capabilities: 'ಸಾಮರ್ಥ್ಯ ಮತ್ತು ನಿಯೋಜನೆ ಪರಿಶೀಲನೆ',
  capabilityHelp:
    'ವಾಹನ, ಸರಕು ಮತ್ತು ಮಾರ್ಗ ಅರ್ಹತೆ ಸಾರಿಗೆ ಯೋಜನೆಯಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ. ಸಕ್ರಿಯತೆ, ದಾಖಲಾದ ಅನುಮೋದನೆ ಅಥವಾ ಕರ್ತವ್ಯ ಮಾತ್ರ ರವಾನೆ ಅನುಮತಿ ಅಲ್ಲ.',
  copyError: 'ನಕಲಿಸಲಾಗಲಿಲ್ಲ. ಕೋಡ್ ಆಯ್ದು ಕೈಯಾರೆ ನಕಲಿಸಿ.',
  codeError: 'ಸಕ್ರಿಯತೆ ದೃಢವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಪ್ರೊಫೈಲ್ ನವೀಕರಿಸಿ.',
  codeNotice:
    'ಈ ಕೋಡ್ ಈ ಚಾಲಕರೊಂದಿಗೆ ಮಾತ್ರ ಹಂಚಿಕೊಳ್ಳಿ. ಹೊಸ ಕೋಡ್ ಹಿಂದಿನ ಬಳಸದ ಕೋಡ್‌ಗಳನ್ನು ಬದಲಿಸುತ್ತದೆ; ಕೋಡ್ ಸೃಷ್ಟಿಸುವುದು ಖಾತೆ ಸಕ್ರಿಯಗೊಳಿಸುವುದಿಲ್ಲ.',
  linkedAccount:
    'ಖಾತೆ ಸಕ್ರಿಯವಾಗಿದೆ. ಪ್ರಸ್ತುತ ಸಾಧನ ಸೆಷನ್ ಮತ್ತು ರವಾನೆ ಅರ್ಹತೆ ಇಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿಲ್ಲ.',
  refresh: 'ಪ್ರೊಫೈಲ್ ನವೀಕರಿಸಿ',
  expiryUnknown: 'ಮುಕ್ತಾಯ ಸಮಯ ಬಂದಿಲ್ಲ',
  issuedHours: 'ಸೃಷ್ಟಿಸಿದಾಗಿನಿಂದ {{hours}} ಗಂಟೆಗಳು; ಪುಟ ನವೀಕರಣದಿಂದ ಸಮಯ ಹೆಚ್ಚುವುದಿಲ್ಲ.',
  copy: 'ಕೋಡ್ ನಕಲಿಸಿ',
  copied: 'ನಕಲಿಸಲಾಗಿದೆ',
  reference: 'ಉಲ್ಲೇಖ',
  vehicle: 'ನಿಯತ ವಾಹನ ಆದ್ಯತೆ',
  vehicleHelp: 'ನಿಯತ ಆದ್ಯತೆ ಪ್ರಯಾಣ ನಿಯೋಜನೆ ಸೃಷ್ಟಿಸುವುದಿಲ್ಲ.',
  returned: 'ಬಂದ ಚಾಲಕರು: {{total}}',
  register: 'ಚಾಲಕ ನೋಂದಾಯಿಸಿ',
};
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetDrivers: typeof en;
  }
}
export const fleetDriverResources = defineAppMessages('vtFleetDrivers', {
  en,
  hi,
  kn,
});
const engine = createTextI18n('en', fleetDriverResources);
const translators = {
  en: engine.getFixedT('en', 'vtFleetDrivers'),
  hi: engine.getFixedT('hi', 'vtFleetDrivers'),
  kn: engine.getFixedT('kn', 'vtFleetDrivers'),
};
export function useDriverMessages() {
  const { language } = useOptionalVtLanguage();
  return { t: translators[language], locale: indianLocales[language] };
}
