import { defineAppMessages } from '@vt/i18n';
const en = {
  unavailableTitle: 'Fleet workspace unavailable',
  signOutFailed:
    'Server sign-out could not be confirmed. Private content stays hidden. Use Sign out to retry revocation.',
  unavailable:
    'Fleet session verification is temporarily unavailable. Private content is hidden. Retry the current session.',
  throttled:
    'Session verification is temporarily unavailable. Retry after the cooldown.',
  identityInvalid:
    'Fleet identity could not be verified. Retry the current session.',
  denied:
    'This account has no active Fleet membership with FLEET_OPERATOR permission. Ask your Fleet owner to restore access; no new business has been created.',
  retry: 'Retry Fleet identity',
  signOut: 'Sign out',
  returnLogin: 'Return to Fleet sign-in',
  chooseTitle: 'Choose your Fleet workspace',
  chooseHelp:
    'More than one Fleet business is authorized. Make a one-time choice for this account; {{brand}} will validate it with the server.',
  useBusiness: 'Use {{business}}',
  coverage:
    'Workspace access uses this language. Other Fleet workflows are still in English. Original names and records keep their source language.',
  loadingTitle: 'INITIALIZING APPLICATION',
  loadingHelp: 'Resolving local session & verifying workspace security...',
  loadingAria: 'Application loading and session resolution',
  loadingPortal: 'FLEET OWNER PORTAL · INITIALIZATION',
  loadingProgress: 'RESOLVING SESSION',
  loadingTag: 'Restoring your workspace',
} as const;
const hi = {
  unavailableTitle: 'फ़्लीट कार्यक्षेत्र उपलब्ध नहीं है',
  signOutFailed:
    'सर्वर पर साइन आउट की पुष्टि नहीं हो सकी। निजी सामग्री छिपी रहेगी। सत्र समाप्त करने की फिर कोशिश के लिए साइन आउट चुनें।',
  unavailable:
    'फ़्लीट सत्र सत्यापन अस्थायी रूप से उपलब्ध नहीं है। निजी सामग्री छिपी है। वर्तमान सत्र की फिर जाँच करें।',
  throttled:
    'सत्र सत्यापन अस्थायी रूप से उपलब्ध नहीं है। प्रतीक्षा अवधि के बाद फिर कोशिश करें।',
  identityInvalid: 'फ़्लीट पहचान सत्यापित नहीं हो सकी। वर्तमान सत्र की फिर जाँच करें।',
  denied:
    'इस खाते के पास FLEET_OPERATOR अनुमति वाली सक्रिय फ़्लीट सदस्यता नहीं है। पहुँच बहाल करने के लिए अपने फ़्लीट मालिक से कहें; कोई नया व्यवसाय नहीं बनाया गया है।',
  retry: 'फ़्लीट पहचान दोबारा जाँचें',
  signOut: 'साइन आउट करें',
  returnLogin: 'फ़्लीट साइन इन पर लौटें',
  chooseTitle: 'अपना फ़्लीट कार्यक्षेत्र चुनें',
  chooseHelp:
    'एक से अधिक फ़्लीट व्यवसाय अधिकृत हैं। इस खाते के लिए एक बार चुनाव करें; {{brand}} सर्वर से इसकी जाँच करेगा।',
  useBusiness: '{{business}} का उपयोग करें',
  coverage:
    'कार्यक्षेत्र पहुँच इस भाषा में है। फ़्लीट के अन्य कार्य अभी अंग्रेज़ी में हैं। मूल नाम और रिकॉर्ड अपनी स्रोत भाषा रखते हैं।',
  loadingTitle: 'ऐप तैयार हो रहा है',
  loadingHelp: 'स्थानीय सत्र और कार्यक्षेत्र की सुरक्षा की जाँच हो रही है…',
  loadingAria: 'ऐप लोड और सत्र की जाँच',
  loadingPortal: 'फ़्लीट मालिक पोर्टल · शुरुआत',
  loadingProgress: 'सत्र की जाँच हो रही है',
  loadingTag: 'आपका कार्यक्षेत्र बहाल हो रहा है',
} as const;
const kn = {
  unavailableTitle: 'ಫ್ಲೀಟ್ ಕಾರ್ಯಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ',
  signOutFailed:
    'ಸರ್ವರ್ ಸೈನ್ ಔಟ್ ದೃಢಪಡಿಸಲಾಗಲಿಲ್ಲ. ಖಾಸಗಿ ವಿಷಯ ಮರೆಮಾಡಿರುತ್ತದೆ. ಸೆಷನ್ ರದ್ದತಿಗೆ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲು ಸೈನ್ ಔಟ್ ಆರಿಸಿ.',
  unavailable:
    'ಫ್ಲೀಟ್ ಸೆಷನ್ ಪರಿಶೀಲನೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ಖಾಸಗಿ ವಿಷಯ ಮರೆಮಾಡಲಾಗಿದೆ. ಪ್ರಸ್ತುತ ಸೆಷನ್ ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ.',
  throttled: 'ಸೆಷನ್ ಪರಿಶೀಲನೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ಕಾಯುವ ಅವಧಿಯ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  identityInvalid: 'ಫ್ಲೀಟ್ ಗುರುತು ಪರಿಶೀಲಿಸಲಾಗಲಿಲ್ಲ. ಪ್ರಸ್ತುತ ಸೆಷನ್ ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ.',
  denied:
    'ಈ ಖಾತೆಗೆ FLEET_OPERATOR ಅನುಮತಿಯ ಸಕ್ರಿಯ ಫ್ಲೀಟ್ ಸದಸ್ಯತ್ವ ಇಲ್ಲ. ಪ್ರವೇಶ ಮರಳಿಸಲು ನಿಮ್ಮ ಫ್ಲೀಟ್ ಮಾಲೀಕರನ್ನು ಕೇಳಿ; ಹೊಸ ವ್ಯವಹಾರ ರಚಿಸಲಾಗಿಲ್ಲ.',
  retry: 'ಫ್ಲೀಟ್ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ',
  signOut: 'ಸೈನ್ ಔಟ್ ಮಾಡಿ',
  returnLogin: 'ಫ್ಲೀಟ್ ಸೈನ್ ಇನ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  chooseTitle: 'ನಿಮ್ಮ ಫ್ಲೀಟ್ ಕಾರ್ಯಸ್ಥಳ ಆರಿಸಿ',
  chooseHelp:
    'ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಫ್ಲೀಟ್ ವ್ಯವಹಾರಗಳಿಗೆ ಅನುಮತಿ ಇದೆ. ಈ ಖಾತೆಗೆ ಒಮ್ಮೆ ಆಯ್ಕೆ ಮಾಡಿ; {{brand}} ಸರ್ವರ್ ಮೂಲಕ ಅದನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ.',
  useBusiness: '{{business}} ಬಳಸಿ',
  coverage:
    'ಕಾರ್ಯಸ್ಥಳ ಪ್ರವೇಶ ಈ ಭಾಷೆಯಲ್ಲಿದೆ. ಇತರ ಫ್ಲೀಟ್ ಕಾರ್ಯಗಳು ಇನ್ನೂ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿವೆ. ಮೂಲ ಹೆಸರುಗಳು ಮತ್ತು ದಾಖಲೆಗಳು ತಮ್ಮ ಮೂಲ ಭಾಷೆಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ.',
  loadingTitle: 'ಅಪ್ಲಿಕೇಶನ್ ಪ್ರಾರಂಭಿಸಲಾಗುತ್ತಿದೆ',
  loadingHelp: 'ಸ್ಥಳೀಯ ಸೆಷನ್ ಮತ್ತು ಕಾರ್ಯಸ್ಥಳ ಸುರಕ್ಷತೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  loadingAria: 'ಅಪ್ಲಿಕೇಶನ್ ಲೋಡ್ ಮತ್ತು ಸೆಷನ್ ಪರಿಶೀಲನೆ',
  loadingPortal: 'ಫ್ಲೀಟ್ ಮಾಲೀಕರ ಪೋರ್ಟಲ್ · ಪ್ರಾರಂಭ',
  loadingProgress: 'ಸೆಷನ್ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ',
  loadingTag: 'ನಿಮ್ಮ ಕಾರ್ಯಸ್ಥಳ ಮರುಸ್ಥಾಪಿಸಲಾಗುತ್ತಿದೆ',
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetAccess: typeof en;
  }
}
export const fleetAccessResources = defineAppMessages('vtFleetAccess', {
  en,
  hi,
  kn,
});
