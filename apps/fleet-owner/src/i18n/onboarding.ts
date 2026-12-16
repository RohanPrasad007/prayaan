import { defineAppMessages } from '@vt/i18n';
const en = {
  title: 'Fleet Business Onboarding',
  step: 'Initial Setup · Step 1 of 1',
  help: 'Register your transport enterprise to start viewing live transport requests, assigning vehicles, and dispatching drivers.',
  signOut: 'Sign Out',
  name: 'Company / Fleet Name',
  contact: 'Contact Person Name',
  phone: 'Operating Phone (10 digits)',
  city: 'Base Mandi / City',
  state: 'State',
  selectState: 'Select your state',
  optional: '(Optional)',
  nameHint: 'e.g. Mahalaxmi Transport Services',
  contactHint: 'e.g. Rakesh Sharma',
  cityHint: 'e.g. Bhubaneswar',
  gstinHint: 'e.g. 21AAACM1234F1Z5',
  noticeTitle: 'What this form saves:',
  notice:
    'Fleet business name and role are saved to the platform. A provided contact-name update is attempted separately. Phone, city, state and GSTIN entered here are not stored by this form.',
  creating: 'Registering Fleet Business...',
  create: 'Create Fleet Workspace (Register Fleet Business) →',
  footer: '{{brand}} · Fleet Owner Portal',
  coverage:
    'This onboarding form and workspace access use this language. Other Fleet workflows are still in English. Original names and records keep their source language.',
  activationTitle: 'Admin Activation Required',
  activationBefore:
    'Your account is authenticated, but business onboarding requires admin activation for this email. Contact',
  activationAfter: 'for account activation.',
  saved:
    'Your Fleet business was saved. Refresh its identity instead of registering another business.',
  retryIdentity: 'Retry Fleet identity',
  resolving: 'Refreshing Fleet identity…',
  errors: {
    name: 'Company / Fleet Name must be at least 3 characters.',
    contact: 'Contact Person Name must be at least 2 characters if provided.',
    phone: 'Enter a valid 10-digit Indian mobile number.',
    city: 'Base Mandi / City must be at least 2 characters if provided.',
    state: 'State is required.',
    gstin:
      'Enter a valid 15-character GSTIN (e.g. 21AAACM1234F1Z5) or leave blank.',
    failed: 'Failed to complete fleet business onboarding. Please try again.',
    identityRefresh:
      'Business was saved, but Fleet identity could not be refreshed. Retry session resolution; do not create another business.',
    signOut:
      'Server sign-out could not be confirmed. Retry signing out; private access is not restored.',
  },
  states: {
    'Andhra Pradesh': 'Andhra Pradesh',
    Assam: 'Assam',
    Bihar: 'Bihar',
    Chhattisgarh: 'Chhattisgarh',
    Delhi: 'Delhi',
    Gujarat: 'Gujarat',
    Haryana: 'Haryana',
    'Himachal Pradesh': 'Himachal Pradesh',
    Jharkhand: 'Jharkhand',
    Karnataka: 'Karnataka',
    Kerala: 'Kerala',
    'Madhya Pradesh': 'Madhya Pradesh',
    Maharashtra: 'Maharashtra',
    Odisha: 'Odisha',
    Punjab: 'Punjab',
    Rajasthan: 'Rajasthan',
    'Tamil Nadu': 'Tamil Nadu',
    Telangana: 'Telangana',
    'Uttar Pradesh': 'Uttar Pradesh',
    Uttarakhand: 'Uttarakhand',
    'West Bengal': 'West Bengal',
  },
} as const;
const hi = {
  title: 'फ़्लीट व्यवसाय पंजीकरण',
  step: 'शुरुआती सेटअप · चरण 1 में से 1',
  help: 'लाइव परिवहन अनुरोध देखने, वाहन सौंपने और ड्राइवर भेजने के लिए अपना परिवहन व्यवसाय पंजीकृत करें।',
  signOut: 'साइन आउट करें',
  name: 'कंपनी / फ़्लीट का नाम',
  contact: 'संपर्क व्यक्ति का नाम',
  phone: 'परिचालन फ़ोन (10 अंक)',
  city: 'आधार मंडी / शहर',
  state: 'राज्य',
  selectState: 'अपना राज्य चुनें',
  optional: '(वैकल्पिक)',
  nameHint: 'जैसे Mahalaxmi Transport Services',
  contactHint: 'जैसे Rakesh Sharma',
  cityHint: 'जैसे Bhubaneswar',
  gstinHint: 'जैसे 21AAACM1234F1Z5',
  noticeTitle: 'इस फ़ॉर्म में क्या सहेजा जाता है:',
  notice:
    'फ़्लीट व्यवसाय का नाम और भूमिका प्लेटफ़ॉर्म पर सहेजे जाते हैं। संपर्क नाम दिया हो तो उसे बदलने का प्रयास अलग से होता है। यहाँ दर्ज फ़ोन, शहर, राज्य और GSTIN इस फ़ॉर्म से सहेजे नहीं जाते।',
  creating: 'फ़्लीट व्यवसाय पंजीकृत हो रहा है…',
  create: 'फ़्लीट कार्यक्षेत्र बनाएँ (व्यवसाय पंजीकृत करें) →',
  footer: '{{brand}} · फ़्लीट मालिक पोर्टल',
  coverage:
    'यह पंजीकरण फ़ॉर्म और कार्यक्षेत्र पहुँच इस भाषा में हैं। फ़्लीट के अन्य कार्य अभी अंग्रेज़ी में हैं। मूल नाम और रिकॉर्ड अपनी स्रोत भाषा रखते हैं।',
  activationTitle: 'एडमिन सक्रियण आवश्यक',
  activationBefore:
    'आपका खाता प्रमाणित है, लेकिन इस ईमेल के व्यवसाय पंजीकरण के लिए एडमिन सक्रियण आवश्यक है। संपर्क करें',
  activationAfter: 'से खाता सक्रिय कराने के लिए।',
  saved:
    'आपका फ़्लीट व्यवसाय सहेजा गया है। दूसरा व्यवसाय पंजीकृत करने के बजाय उसकी पहचान दोबारा जाँचें।',
  retryIdentity: 'फ़्लीट पहचान दोबारा जाँचें',
  resolving: 'फ़्लीट पहचान फिर जाँची जा रही है…',
  errors: {
    name: 'कंपनी / फ़्लीट का नाम कम से कम 3 अक्षरों का होना चाहिए।',
    contact: 'संपर्क व्यक्ति का नाम दिया हो तो कम से कम 2 अक्षरों का होना चाहिए।',
    phone: 'सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।',
    city: 'आधार मंडी / शहर दिया हो तो कम से कम 2 अक्षरों का होना चाहिए।',
    state: 'राज्य आवश्यक है।',
    gstin: 'सही 15 अक्षरों का GSTIN दर्ज करें (जैसे 21AAACM1234F1Z5) या खाली छोड़ें।',
    failed: 'फ़्लीट व्यवसाय पंजीकरण पूरा नहीं हो सका। फिर कोशिश करें।',
    identityRefresh:
      'व्यवसाय सहेजा गया है, लेकिन फ़्लीट पहचान फिर नहीं जाँची जा सकी। सत्र की फिर जाँच करें; दूसरा व्यवसाय न बनाएँ।',
    signOut:
      'सर्वर पर साइन आउट की पुष्टि नहीं हो सकी। फिर साइन आउट करें; निजी पहुँच बहाल नहीं होती।',
  },
  states: {
    'Andhra Pradesh': 'आंध्र प्रदेश',
    Assam: 'असम',
    Bihar: 'बिहार',
    Chhattisgarh: 'छत्तीसगढ़',
    Delhi: 'दिल्ली',
    Gujarat: 'गुजरात',
    Haryana: 'हरियाणा',
    'Himachal Pradesh': 'हिमाचल प्रदेश',
    Jharkhand: 'झारखंड',
    Karnataka: 'कर्नाटक',
    Kerala: 'केरल',
    'Madhya Pradesh': 'मध्य प्रदेश',
    Maharashtra: 'महाराष्ट्र',
    Odisha: 'ओडिशा',
    Punjab: 'पंजाब',
    Rajasthan: 'राजस्थान',
    'Tamil Nadu': 'तमिलनाडु',
    Telangana: 'तेलंगाना',
    'Uttar Pradesh': 'उत्तर प्रदेश',
    Uttarakhand: 'उत्तराखंड',
    'West Bengal': 'पश्चिम बंगाल',
  },
} as const;
const kn = {
  title: 'ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ನೋಂದಣಿ',
  step: 'ಆರಂಭಿಕ ಸಿದ್ಧತೆ · ಹಂತ 1 ರಲ್ಲಿ 1',
  help: 'ನೇರ ಸಾರಿಗೆ ವಿನಂತಿಗಳನ್ನು ನೋಡಲು, ವಾಹನ ನಿಯೋಜಿಸಲು ಮತ್ತು ಚಾಲಕರನ್ನು ಕಳುಹಿಸಲು ನಿಮ್ಮ ಸಾರಿಗೆ ವ್ಯವಹಾರ ನೋಂದಾಯಿಸಿ.',
  signOut: 'ಸೈನ್ ಔಟ್ ಮಾಡಿ',
  name: 'ಕಂಪನಿ / ಫ್ಲೀಟ್ ಹೆಸರು',
  contact: 'ಸಂಪರ್ಕ ವ್ಯಕ್ತಿಯ ಹೆಸರು',
  phone: 'ಕಾರ್ಯಾಚರಣೆಯ ಫೋನ್ (10 ಅಂಕಿಗಳು)',
  city: 'ಮೂಲ ಮಂಡಿ / ನಗರ',
  state: 'ರಾಜ್ಯ',
  selectState: 'ನಿಮ್ಮ ರಾಜ್ಯ ಆರಿಸಿ',
  optional: '(ಐಚ್ಛಿಕ)',
  nameHint: 'ಉದಾ. Mahalaxmi Transport Services',
  contactHint: 'ಉದಾ. Rakesh Sharma',
  cityHint: 'ಉದಾ. Bhubaneswar',
  gstinHint: 'ಉದಾ. 21AAACM1234F1Z5',
  noticeTitle: 'ಈ ಫಾರ್ಮ್ ಏನು ಉಳಿಸುತ್ತದೆ:',
  notice:
    'ಫ್ಲೀಟ್ ವ್ಯವಹಾರದ ಹೆಸರು ಮತ್ತು ಪಾತ್ರವನ್ನು ವೇದಿಕೆಯಲ್ಲಿ ಉಳಿಸಲಾಗುತ್ತದೆ. ಸಂಪರ್ಕ ಹೆಸರು ನೀಡಿದರೆ ಅದನ್ನು ನವೀಕರಿಸಲು ಪ್ರತ್ಯೇಕವಾಗಿ ಪ್ರಯತ್ನಿಸಲಾಗುತ್ತದೆ. ಇಲ್ಲಿ ನಮೂದಿಸಿದ ಫೋನ್, ನಗರ, ರಾಜ್ಯ ಮತ್ತು GSTIN ಅನ್ನು ಈ ಫಾರ್ಮ್ ಉಳಿಸುವುದಿಲ್ಲ.',
  creating: 'ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ನೋಂದಾಯಿಸಲಾಗುತ್ತಿದೆ…',
  create: 'ಫ್ಲೀಟ್ ಕಾರ್ಯಸ್ಥಳ ರಚಿಸಿ (ವ್ಯವಹಾರ ನೋಂದಣಿ) →',
  footer: '{{brand}} · ಫ್ಲೀಟ್ ಮಾಲೀಕರ ಪೋರ್ಟಲ್',
  coverage:
    'ಈ ನೋಂದಣಿ ಫಾರ್ಮ್ ಮತ್ತು ಕಾರ್ಯಸ್ಥಳ ಪ್ರವೇಶ ಈ ಭಾಷೆಯಲ್ಲಿವೆ. ಇತರ ಫ್ಲೀಟ್ ಕಾರ್ಯಗಳು ಇನ್ನೂ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿವೆ. ಮೂಲ ಹೆಸರುಗಳು ಮತ್ತು ದಾಖಲೆಗಳು ತಮ್ಮ ಮೂಲ ಭಾಷೆಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ.',
  activationTitle: 'ಆಡಳಿತಗಾರರ ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ ಅಗತ್ಯ',
  activationBefore:
    'ನಿಮ್ಮ ಖಾತೆ ದೃಢಪಡಿಸಲಾಗಿದೆ, ಆದರೆ ಈ ಇಮೇಲ್ ವ್ಯವಹಾರ ನೋಂದಣಿಗೆ ಆಡಳಿತಗಾರರ ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ ಅಗತ್ಯ. ಸಂಪರ್ಕಿಸಿ',
  activationAfter: 'ಅವರನ್ನು ಖಾತೆ ಸಕ್ರಿಯಗೊಳಿಸಲು.',
  saved:
    'ನಿಮ್ಮ ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ಉಳಿಸಲಾಗಿದೆ. ಮತ್ತೊಂದು ವ್ಯವಹಾರ ನೋಂದಾಯಿಸುವ ಬದಲು ಅದರ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ.',
  retryIdentity: 'ಫ್ಲೀಟ್ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ',
  resolving: 'ಫ್ಲೀಟ್ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  errors: {
    name: 'ಕಂಪನಿ / ಫ್ಲೀಟ್ ಹೆಸರು ಕನಿಷ್ಠ 3 ಅಕ್ಷರಗಳಿರಬೇಕು.',
    contact: 'ಸಂಪರ್ಕ ವ್ಯಕ್ತಿಯ ಹೆಸರು ನೀಡಿದರೆ ಕನಿಷ್ಠ 2 ಅಕ್ಷರಗಳಿರಬೇಕು.',
    phone: 'ಸರಿಯಾದ 10 ಅಂಕಿಗಳ ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.',
    city: 'ಮೂಲ ಮಂಡಿ / ನಗರ ನೀಡಿದರೆ ಕನಿಷ್ಠ 2 ಅಕ್ಷರಗಳಿರಬೇಕು.',
    state: 'ರಾಜ್ಯ ಅಗತ್ಯ.',
    gstin: 'ಸರಿಯಾದ 15 ಅಕ್ಷರಗಳ GSTIN ನಮೂದಿಸಿ (ಉದಾ. 21AAACM1234F1Z5) ಅಥವಾ ಖಾಲಿ ಬಿಡಿ.',
    failed: 'ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ನೋಂದಣಿ ಪೂರ್ಣಗೊಳಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    identityRefresh:
      'ವ್ಯವಹಾರ ಉಳಿಸಲಾಗಿದೆ, ಆದರೆ ಫ್ಲೀಟ್ ಗುರುತು ಮತ್ತೆ ಪರಿಶೀಲಿಸಲಾಗಲಿಲ್ಲ. ಸೆಷನ್ ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ; ಇನ್ನೊಂದು ವ್ಯವಹಾರ ರಚಿಸಬೇಡಿ.',
    signOut: 'ಸರ್ವರ್ ಸೈನ್ ಔಟ್ ದೃಢಪಡಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಸೈನ್ ಔಟ್ ಮಾಡಿ; ಖಾಸಗಿ ಪ್ರವೇಶ ಮರಳುವುದಿಲ್ಲ.',
  },
  states: {
    'Andhra Pradesh': 'ಆಂಧ್ರ ಪ್ರದೇಶ',
    Assam: 'ಅಸ್ಸಾಂ',
    Bihar: 'ಬಿಹಾರ',
    Chhattisgarh: 'ಛತ್ತೀಸ್‌ಗಢ',
    Delhi: 'ದೆಹಲಿ',
    Gujarat: 'ಗುಜರಾತ್',
    Haryana: 'ಹರಿಯಾಣ',
    'Himachal Pradesh': 'ಹಿಮಾಚಲ ಪ್ರದೇಶ',
    Jharkhand: 'ಜಾರ್ಖಂಡ್',
    Karnataka: 'ಕರ್ನಾಟಕ',
    Kerala: 'ಕೇರಳ',
    'Madhya Pradesh': 'ಮಧ್ಯ ಪ್ರದೇಶ',
    Maharashtra: 'ಮಹಾರಾಷ್ಟ್ರ',
    Odisha: 'ಒಡಿಶಾ',
    Punjab: 'ಪಂಜಾಬ್',
    Rajasthan: 'ರಾಜಸ್ಥಾನ',
    'Tamil Nadu': 'ತಮಿಳುನಾಡು',
    Telangana: 'ತೆಲಂಗಾಣ',
    'Uttar Pradesh': 'ಉತ್ತರ ಪ್ರದೇಶ',
    Uttarakhand: 'ಉತ್ತರಾಖಂಡ',
    'West Bengal': 'ಪಶ್ಚಿಮ ಬಂಗಾಳ',
  },
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetOnboarding: typeof en;
  }
}
export const fleetOnboardingResources = defineAppMessages('vtFleetOnboarding', {
  en,
  hi,
  kn,
});
export type OnboardingErrorKey = keyof typeof en.errors;
export function onboardingErrorKey(key: unknown): OnboardingErrorKey {
  return typeof key === 'string' &&
    Object.prototype.hasOwnProperty.call(en.errors, key)
    ? (key as OnboardingErrorKey)
    : 'failed';
}
export const onboardingStates = Object.keys(
  en.states,
) as (keyof typeof en.states)[];
