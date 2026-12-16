import { defineAppMessages } from '@vt/i18n';
const en = {
  documentTitle: '{{brand}} Operations',
  documentDescription: 'Internal {{brand}} operations dashboard',
  nav: {
    overview: 'Overview',
    records: 'Records',
    review: 'Review Desk',
    cases: 'Cases',
    operations: 'Operations',
    audit: 'Audit',
    staff: 'Staff',
  },
  operations: 'Operations',
  internal: 'Internal',
  coverage:
    'Interface text follows this language. Original records and external services keep their source language.',
  navigation: 'Platform navigation',
  skip: 'Skip to main content',
  admin: 'ADMIN',
  superAdmin: 'SUPER ADMIN',
  signOut: 'Sign out',
  closed: 'Admin session closed locally',
  confirming: 'Confirming server sign-out…',
  logoutFailed:
    'Private content is cleared. Server sign-out could not be confirmed. Retry to revoke this session.',
  retryLogout: 'Retry sign-out',
  returnLogin: 'Return to staff sign-in',
  checking: 'Checking staff access…',
  signedInAs: 'Signed in as {{email}}',
  identityUnavailable:
    'Signed-in email is unavailable. Sign out before using another account.',
  switchAccount: 'Sign out and switch account',
  denied: 'Access denied',
  deniedHelp:
    'Only the four approved {{brand}} team accounts can use this dashboard. Sign in with your verified team email.',
  unavailable: 'The staff service is unavailable. Private content is hidden.',
  retryAccess: 'Retry staff access',
  superRequired: 'Super admin access required',
  superHelp: 'This page is available only to the {{brand}} super admin.',
  returnOverview: 'Return to overview',
} as const;
const hi = {
  documentTitle: '{{brand}} संचालन',
  documentDescription: '{{brand}} का आंतरिक संचालन डैशबोर्ड',
  nav: {
    overview: 'अवलोकन',
    records: 'रिकॉर्ड',
    review: 'समीक्षा केंद्र',
    cases: 'मामले',
    operations: 'संचालन',
    audit: 'ऑडिट',
    staff: 'कर्मचारी',
  },
  operations: 'संचालन',
  internal: 'आंतरिक',
  coverage:
    'इंटरफ़ेस का पाठ इस भाषा में है। मूल रिकॉर्ड और बाहरी सेवाएँ अपनी स्रोत भाषा रखते हैं।',
  navigation: 'प्लेटफ़ॉर्म नेविगेशन',
  skip: 'मुख्य सामग्री पर जाएँ',
  admin: 'एडमिन',
  superAdmin: 'सुपर एडमिन',
  signOut: 'साइन आउट करें',
  closed: 'एडमिन सत्र इस डिवाइस पर बंद कर दिया गया है',
  confirming: 'सर्वर पर साइन आउट की पुष्टि हो रही है…',
  logoutFailed:
    'निजी सामग्री हटा दी गई है। सर्वर पर साइन आउट की पुष्टि नहीं हुई। इस सत्र को रद्द करने के लिए फिर से कोशिश करें।',
  retryLogout: 'साइन आउट फिर से करें',
  returnLogin: 'कर्मचारी साइन इन पर लौटें',
  checking: 'कर्मचारी पहुँच जाँची जा रही है…',
  signedInAs: '{{email}} से साइन इन है',
  identityUnavailable:
    'साइन इन ईमेल उपलब्ध नहीं है। दूसरा खाता उपयोग करने से पहले साइन आउट करें।',
  switchAccount: 'साइन आउट करके खाता बदलें',
  denied: 'पहुँच की अनुमति नहीं है',
  deniedHelp:
    'केवल {{brand}} टीम के चार स्वीकृत खाते इस डैशबोर्ड का उपयोग कर सकते हैं। अपने सत्यापित टीम ईमेल से साइन इन करें।',
  unavailable: 'कर्मचारी सेवा उपलब्ध नहीं है। निजी सामग्री छिपा दी गई है।',
  retryAccess: 'कर्मचारी पहुँच फिर से जाँचें',
  superRequired: 'सुपर एडमिन की अनुमति आवश्यक है',
  superHelp: 'यह पेज केवल {{brand}} के सुपर एडमिन के लिए उपलब्ध है।',
  returnOverview: 'अवलोकन पर लौटें',
} as const;
const kn = {
  documentTitle: '{{brand}} ಕಾರ್ಯಾಚರಣೆಗಳು',
  documentDescription: '{{brand}} ಆಂತರಿಕ ಕಾರ್ಯಾಚರಣೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  nav: {
    overview: 'ಅವಲೋಕನ',
    records: 'ದಾಖಲೆಗಳು',
    review: 'ಪರಿಶೀಲನಾ ಕೇಂದ್ರ',
    cases: 'ಪ್ರಕರಣಗಳು',
    operations: 'ಕಾರ್ಯಾಚರಣೆಗಳು',
    audit: 'ಆಡಿಟ್',
    staff: 'ಸಿಬ್ಬಂದಿ',
  },
  operations: 'ಕಾರ್ಯಾಚರಣೆಗಳು',
  internal: 'ಆಂತರಿಕ',
  coverage:
    'ಇಂಟರ್‌ಫೇಸ್ ಪಠ್ಯ ಈ ಭಾಷೆಯನ್ನು ಅನುಸರಿಸುತ್ತದೆ. ಮೂಲ ದಾಖಲೆಗಳು ಮತ್ತು ಹೊರಗಿನ ಸೇವೆಗಳು ತಮ್ಮ ಮೂಲ ಭಾಷೆಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ.',
  navigation: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ನ್ಯಾವಿಗೇಶನ್',
  skip: 'ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ',
  admin: 'ನಿರ್ವಾಹಕ',
  superAdmin: 'ಮುಖ್ಯ ನಿರ್ವಾಹಕ',
  signOut: 'ಸೈನ್ ಔಟ್ ಮಾಡಿ',
  closed: 'ಈ ಸಾಧನದಲ್ಲಿ ನಿರ್ವಾಹಕ ಸೆಷನ್ ಮುಚ್ಚಲಾಗಿದೆ',
  confirming: 'ಸರ್ವರ್ ಸೈನ್ ಔಟ್ ದೃಢೀಕರಿಸಲಾಗುತ್ತಿದೆ…',
  logoutFailed:
    'ಖಾಸಗಿ ವಿಷಯವನ್ನು ತೆಗೆದುಹಾಕಲಾಗಿದೆ. ಸರ್ವರ್ ಸೈನ್ ಔಟ್ ದೃಢಪಟ್ಟಿಲ್ಲ. ಈ ಸೆಷನ್ ಹಿಂಪಡೆಯಲು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  retryLogout: 'ಸೈನ್ ಔಟ್ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  returnLogin: 'ಸಿಬ್ಬಂದಿ ಸೈನ್ ಇನ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  checking: 'ಸಿಬ್ಬಂದಿ ಪ್ರವೇಶ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  signedInAs: '{{email}} ಮೂಲಕ ಸೈನ್ ಇನ್ ಆಗಿದೆ',
  identityUnavailable: 'ಸೈನ್ ಇನ್ ಇಮೇಲ್ ಲಭ್ಯವಿಲ್ಲ. ಬೇರೆ ಖಾತೆ ಬಳಸುವ ಮೊದಲು ಸೈನ್ ಔಟ್ ಮಾಡಿ.',
  switchAccount: 'ಸೈನ್ ಔಟ್ ಮಾಡಿ ಖಾತೆ ಬದಲಿಸಿ',
  denied: 'ಪ್ರವೇಶ ನಿರಾಕರಿಸಲಾಗಿದೆ',
  deniedHelp:
    '{{brand}} ತಂಡದ ಅನುಮೋದಿತ ನಾಲ್ಕು ಖಾತೆಗಳು ಮಾತ್ರ ಈ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಬಳಸಬಹುದು. ನಿಮ್ಮ ಪರಿಶೀಲಿಸಿದ ತಂಡದ ಇಮೇಲ್‌ನಿಂದ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  unavailable: 'ಸಿಬ್ಬಂದಿ ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ. ಖಾಸಗಿ ವಿಷಯವನ್ನು ಮರೆಮಾಡಲಾಗಿದೆ.',
  retryAccess: 'ಸಿಬ್ಬಂದಿ ಪ್ರವೇಶ ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ',
  superRequired: 'ಮುಖ್ಯ ನಿರ್ವಾಹಕ ಪ್ರವೇಶ ಅಗತ್ಯವಿದೆ',
  superHelp: 'ಈ ಪುಟವು {{brand}} ಮುಖ್ಯ ನಿರ್ವಾಹಕರಿಗೆ ಮಾತ್ರ ಲಭ್ಯವಿದೆ.',
  returnOverview: 'ಅವಲೋಕನಕ್ಕೆ ಹಿಂತಿರುಗಿ',
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtAdminShell: typeof en;
  }
}
export const shellResources = defineAppMessages('vtAdminShell', { en, hi, kn });
