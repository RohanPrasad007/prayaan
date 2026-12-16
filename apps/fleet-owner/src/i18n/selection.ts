import { createTextI18n, defineAppMessages, indianLocales } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';
const en = {
  continue: 'Continue to Driver review',
  title: 'Choose transport',
  idle: 'Available truck',
  travelling: 'Add to travelling truck',
  paths: 'Transport path',
  intro:
    'Choose a truck for this load. Planning is separate from pickup readiness and does not confirm dispatch.',
  load: 'Current load',
  refresh: 'Refresh vehicle choices',
  loading: 'Checking vehicles and current trips…',
  scope: 'Select a Fleet business and sign in before choosing transport.',
  unavailable:
    'This request is unavailable for planning in the selected Fleet business.',
  measurements:
    'Cargo weight and volume are missing. Ask the seller to record measurements, then retry vehicle selection.',
  idleHelp:
    'Roster checks and the latest fit preview are advisory. Review the schedule, physical fit and Driver before dispatch; no capacity is reserved here.',
  candidate: 'Roster candidate',
  selected: 'Selected',
  notSelected: 'Select truck',
  capacity: 'Declared capacity',
  unknown: 'Not confirmed',
  fit: 'Vehicle fit and planning window',
  fitPending:
    'Confirm the latest static fit before continuing. Schedule and reservation checks remain separate.',
  fitPassed:
    'Static fit passed. Schedule, physical review and reservation remain unconfirmed.',
  blocked: 'Not available for this load',
  noIdle:
    'No idle truck is available for this load. Review the blockers or choose a travelling truck.',
  poolHelp:
    'Keep the existing truck, Driver and trip. Preview the remaining road route and every load’s timing and capacity before assigning.',
  noTrips: 'No travelling trucks returned for this Fleet business.',
  discoveryFailure:
    'Travelling trucks could not be checked. Refresh before choosing transport; do not start a second assignment.',
  loadBlocked:
    'This load is not currently available for pooling. Review the server blocker or refresh.',
  search:
    'Pickup search uses a {{radius}} km straight-line radius around the truck or remaining saved road route. It is discovery, not road distance or booking approval.',
  gps: 'GPS quality is separate: the existing policy allows at most {{accuracy}} m uncertainty and {{age}} seconds age. Fresh GPS is required for road calculation and assignment.',
  gpsReady: 'GPS reported usable',
  gpsBlocked: 'GPS needs Driver refresh',
  gpsUnknown: 'GPS quality unconfirmed',
  poolEnabled: 'Accepting compatible loads',
  poolDisabled: 'Not accepting more loads',
  routeReview: 'Road route and load review',
  previewFresh: 'Calculated preview — review before assigning',
  previewHelp:
    'Road metrics and stop changes below belong to this exact preview. Passenger-car routing does not certify truck access. Missing geometry is never replaced with a straight line.',
  stalePreview:
    'Current trip or load checks are unavailable or changed. Refresh and calculate again before assigning.',
  uncertainResult:
    'Assignment response does not match the selected trip. Check the existing assignment before starting another booking.',
  previewState: 'Preview and assignment',
  facts: 'Review cargo, gates and fixed freight',
  reason: 'Blocker',
};
const hi: Record<keyof typeof en, string> = {
  continue: 'ड्राइवर समीक्षा पर आगे बढ़ें',
  fitPassed: 'स्थिर उपयुक्तता जाँच सफल है। समय, भौतिक समीक्षा और आरक्षण अभी अपुष्ट हैं।',
  title: 'परिवहन चुनें',
  idle: 'उपलब्ध ट्रक',
  travelling: 'चलते ट्रक में जोड़ें',
  paths: 'परिवहन का तरीका',
  intro:
    'इस माल के लिए ट्रक चुनें। योजना पिकअप तैयारी से अलग है और रवानगी की पुष्टि नहीं है।',
  load: 'मौजूदा माल',
  refresh: 'वाहन विकल्प ताज़ा करें',
  loading: 'वाहन और मौजूदा यात्राएँ जाँची जा रही हैं…',
  scope: 'परिवहन चुनने से पहले फ़्लीट व्यवसाय चुनें और साइन इन करें।',
  unavailable: 'चुने गए फ़्लीट व्यवसाय में यह अनुरोध योजना के लिए उपलब्ध नहीं है।',
  measurements:
    'माल का वज़न और आयतन उपलब्ध नहीं है। विक्रेता से माप दर्ज करवाएँ, फिर वाहन चयन दोबारा करें।',
  idleHelp:
    'सूची और नवीनतम उपयुक्तता जाँच सलाह हैं। रवानगी से पहले समय, भौतिक उपयुक्तता और ड्राइवर जाँचें; यहाँ क्षमता आरक्षित नहीं होती।',
  candidate: 'सूची का उम्मीदवार',
  selected: 'चुना गया',
  notSelected: 'ट्रक चुनें',
  capacity: 'घोषित क्षमता',
  unknown: 'पुष्टि नहीं हुई',
  fit: 'वाहन उपयुक्तता और योजना समय',
  fitPending:
    'आगे बढ़ने से पहले नवीनतम स्थिर उपयुक्तता जाँचें। समय और आरक्षण की जाँच अलग है।',
  blocked: 'इस माल के लिए उपलब्ध नहीं',
  noIdle: 'इस माल के लिए खाली ट्रक उपलब्ध नहीं है। अवरोध देखें या चलता ट्रक चुनें।',
  poolHelp:
    'मौजूदा ट्रक, ड्राइवर और यात्रा बनाए रखें। आवंटन से पहले शेष सड़क मार्ग, हर माल का समय और क्षमता देखें।',
  noTrips: 'इस फ़्लीट व्यवसाय के लिए चलते ट्रक नहीं मिले।',
  discoveryFailure:
    'चलते ट्रक जाँचे नहीं जा सके। परिवहन चुनने से पहले ताज़ा करें; दूसरा आवंटन शुरू न करें।',
  loadBlocked:
    'यह माल अभी पूलिंग के लिए उपलब्ध नहीं है। सर्वर का अवरोध देखें या ताज़ा करें।',
  search:
    'पिकअप खोज ट्रक या शेष सहेजे सड़क मार्ग से {{radius}} किमी सीधी दूरी में होती है। यह सड़क दूरी या बुकिंग स्वीकृति नहीं है।',
  gps: 'GPS गुणवत्ता अलग है: मौजूदा नीति में अधिकतम {{accuracy}} मीटर अनिश्चितता और {{age}} सेकंड पुराना स्थान मान्य है। मार्ग गणना और आवंटन के लिए ताज़ा GPS चाहिए।',
  gpsReady: 'GPS उपयोग योग्य बताया गया',
  gpsBlocked: 'ड्राइवर को GPS ताज़ा करना है',
  gpsUnknown: 'GPS गुणवत्ता अपुष्ट',
  poolEnabled: 'अनुकूल माल स्वीकार कर रहा है',
  poolDisabled: 'अधिक माल स्वीकार नहीं कर रहा',
  routeReview: 'सड़क मार्ग और माल की समीक्षा',
  previewFresh: 'गणना प्राप्त — आवंटन से पहले समीक्षा करें',
  previewHelp:
    'नीचे के सड़क माप और स्टॉप बदलाव इसी गणना के हैं। यात्री कार मार्ग ट्रक पहुँच प्रमाणित नहीं करता। गायब मार्ग को सीधी रेखा से नहीं भरा जाता।',
  stalePreview:
    'मौजूदा यात्रा या माल की जाँच उपलब्ध नहीं या बदल गई है। आवंटन से पहले ताज़ा करके फिर गणना करें।',
  uncertainResult:
    'आवंटन का उत्तर चुनी यात्रा से मेल नहीं खाता। नई बुकिंग से पहले मौजूदा आवंटन जाँचें।',
  previewState: 'गणना और आवंटन',
  facts: 'माल, गेट और निश्चित भाड़ा देखें',
  reason: 'अवरोध',
};
const kn: Record<keyof typeof en, string> = {
  continue: 'ಚಾಲಕ ಪರಿಶೀಲನೆಗೆ ಮುಂದುವರಿಯಿರಿ',
  fitPassed:
    'ಸ್ಥಿರ ಹೊಂದಾಣಿಕೆ ಪರಿಶೀಲನೆ ಯಶಸ್ವಿ. ಸಮಯ, ಭೌತಿಕ ಪರಿಶೀಲನೆ ಮತ್ತು ಕಾಯ್ದಿರಿಸುವಿಕೆ ಇನ್ನೂ ದೃಢವಾಗಿಲ್ಲ.',
  title: 'ಸಾರಿಗೆ ಆಯ್ಕೆ ಮಾಡಿ',
  idle: 'ಲಭ್ಯ ಟ್ರಕ್',
  travelling: 'ಚಲಿಸುತ್ತಿರುವ ಟ್ರಕ್‌ಗೆ ಸೇರಿಸಿ',
  paths: 'ಸಾರಿಗೆ ವಿಧಾನ',
  intro: 'ಈ ಸರಕಿಗೆ ಟ್ರಕ್ ಆಯ್ಕೆ ಮಾಡಿ. ಯೋಜನೆ ಪಿಕಪ್ ಸಿದ್ಧತೆಯಿಂದ ಪ್ರತ್ಯೇಕ; ರವಾನೆ ದೃಢೀಕರಣವಲ್ಲ.',
  load: 'ಪ್ರಸ್ತುತ ಸರಕು',
  refresh: 'ವಾಹನ ಆಯ್ಕೆಗಳನ್ನು ನವೀಕರಿಸಿ',
  loading: 'ವಾಹನಗಳು ಮತ್ತು ಪ್ರಸ್ತುತ ಪ್ರಯಾಣಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  scope: 'ಸಾರಿಗೆ ಆಯ್ಕೆಗೆ ಮೊದಲು ಫ್ಲೀಟ್ ವ್ಯವಹಾರ ಆಯ್ಕೆ ಮಾಡಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  unavailable: 'ಆಯ್ದ ಫ್ಲೀಟ್ ವ್ಯವಹಾರದಲ್ಲಿ ಈ ವಿನಂತಿಗೆ ಯೋಜನೆ ಲಭ್ಯವಿಲ್ಲ.',
  measurements:
    'ಸರಕು ತೂಕ ಮತ್ತು ಗಾತ್ರ ಇಲ್ಲ. ಮಾರಾಟಗಾರ ಮਾਪನ ದಾಖಲಿಸಿದ ನಂತರ ವಾಹನ ಆಯ್ಕೆ ಮರುಪ್ರಯತ್ನಿಸಿ.',
  idleHelp:
    'ವಾಹನ ಪಟ್ಟಿ ಮತ್ತು ಇತ್ತೀಚಿನ ಹೊಂದಾಣಿಕೆ ಪರಿಶೀಲನೆ ಸಲಹೆ ಮಾತ್ರ. ರವಾನೆಗೂ ಮೊದಲು ಸಮಯ, ಭೌತಿಕ ಹೊಂದಾಣಿಕೆ ಮತ್ತು ಚಾಲಕ ಪರಿಶೀಲಿಸಿ; ಇಲ್ಲಿ ಸಾಮರ್ಥ್ಯ ಕಾಯ್ದಿರಿಸುವುದಿಲ್ಲ.',
  candidate: 'ಪಟ್ಟಿಯ ಅಭ್ಯರ್ಥಿ',
  selected: 'ಆಯ್ಕೆಯಾಗಿದೆ',
  notSelected: 'ಟ್ರಕ್ ಆಯ್ಕೆ ಮಾಡಿ',
  capacity: 'ಘೋಷಿತ ಸಾಮರ್ಥ್ಯ',
  unknown: 'ದೃಢವಾಗಿಲ್ಲ',
  fit: 'ವಾಹನ ಹೊಂದಾಣಿಕೆ ಮತ್ತು ಯೋಜನೆ ಸಮಯ',
  fitPending:
    'ಮುಂದುವರಿಯುವ ಮೊದಲು ಇತ್ತೀಚಿನ ಸ್ಥಿರ ಹೊಂದಾಣಿಕೆ ದೃಢಪಡಿಸಿ. ಸಮಯ ಮತ್ತು ಕಾಯ್ದಿರಿಸುವಿಕೆ ಪರಿಶೀಲನೆ ಪ್ರತ್ಯೇಕ.',
  blocked: 'ಈ ಸರಕಿಗೆ ಲಭ್ಯವಿಲ್ಲ',
  noIdle: 'ಈ ಸರಕಿಗೆ ಖಾಲಿ ಟ್ರಕ್ ಇಲ್ಲ. ಅಡ್ಡಿಗಳನ್ನು ನೋಡಿ ಅಥವಾ ಚಲಿಸುತ್ತಿರುವ ಟ್ರಕ್ ಆಯ್ಕೆ ಮಾಡಿ.',
  poolHelp:
    'ಈಗಿರುವ ಟ್ರಕ್, ಚಾಲಕ ಮತ್ತು ಪ್ರಯಾಣ ಉಳಿಸಿ. ನಿಯೋಜನೆಗೂ ಮೊದಲು ಶೇಷ ರಸ್ತೆ ಮಾರ್ಗ, ಪ್ರತಿಯೊಂದು ಸರಕಿನ ಸಮಯ ಮತ್ತು ಸಾಮರ್ಥ್ಯ ಪರಿಶೀಲಿಸಿ.',
  noTrips: 'ಈ ಫ್ಲೀಟ್ ವ್ಯವಹಾರಕ್ಕೆ ಚಲಿಸುತ್ತಿರುವ ಟ್ರಕ್‌ಗಳು ಬಂದಿಲ್ಲ.',
  discoveryFailure:
    'ಚಲಿಸುತ್ತಿರುವ ಟ್ರಕ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗಲಿಲ್ಲ. ಸಾರಿಗೆ ಆಯ್ಕೆಗೆ ಮೊದಲು ನವೀಕರಿಸಿ; ಇನ್ನೊಂದು ನಿಯೋಜನೆ ಆರಂಭಿಸಬೇಡಿ.',
  loadBlocked: 'ಈ ಸರಕು ಈಗ ಪೂಲಿಂಗ್‌ಗೆ ಲಭ್ಯವಿಲ್ಲ. ಸರ್ವರ್ ಅಡ್ಡಿಯನ್ನು ನೋಡಿ ಅಥವಾ ನವೀಕರಿಸಿ.',
  search:
    'ಪಿಕಪ್ ಹುಡುಕಾಟ ಟ್ರಕ್ ಅಥವಾ ಉಳಿದ ಉಳಿಸಿದ ರಸ್ತೆ ಮಾರ್ಗದ {{radius}} ಕಿಮೀ ನೇರ ದೂರದಲ್ಲಿ ನಡೆಯುತ್ತದೆ. ಇದು ರಸ್ತೆ ದೂರ ಅಥವಾ ಬುಕಿಂಗ್ ಅನುಮತಿ ಅಲ್ಲ.',
  gps: 'GPS ಗುಣಮಟ್ಟ ಪ್ರತ್ಯೇಕ: ಪ್ರಸ್ತುತ ನೀತಿ ಗರಿಷ್ಠ {{accuracy}} ಮೀ ಅನಿಶ್ಚಿತತೆ ಮತ್ತು {{age}} ಸೆಕೆಂಡ್ ಹಳೆಯ ಸ್ಥಾನ ಅನುಮತಿಸುತ್ತದೆ. ರಸ್ತೆ ಲೆಕ್ಕ ಮತ್ತು ನಿಯೋಜನೆಗೆ ತಾಜಾ GPS ಅಗತ್ಯ.',
  gpsReady: 'GPS ಬಳಕೆಗೆ ಯೋಗ್ಯವೆಂದು ಬಂದಿದೆ',
  gpsBlocked: 'ಚಾಲಕ GPS ನವೀಕರಿಸಬೇಕು',
  gpsUnknown: 'GPS ಗುಣಮಟ್ಟ ದೃಢವಾಗಿಲ್ಲ',
  poolEnabled: 'ಹೊಂದುವ ಸರಕುಗಳನ್ನು ಸ್ವೀಕರಿಸುತ್ತಿದೆ',
  poolDisabled: 'ಹೆಚ್ಚಿನ ಸರಕು ಸ್ವೀಕರಿಸುತ್ತಿಲ್ಲ',
  routeReview: 'ರಸ್ತೆ ಮಾರ್ಗ ಮತ್ತು ಸರಕು ಪರಿಶೀಲನೆ',
  previewFresh: 'ಲೆಕ್ಕಾಚಾರ ಸಿದ್ಧ — ನಿಯೋಜನೆಗೂ ಮೊದಲು ಪರಿಶೀಲಿಸಿ',
  previewHelp:
    'ಕೆಳಗಿನ ರಸ್ತೆ ಅಳತೆ ಮತ್ತು ನಿಲ್ದಾಣ ಬದಲಾವಣೆಗಳು ಈ ಪೂರ್ವವೀಕ್ಷಣೆಗೆ ಸೇರಿವೆ. ಪ್ರಯಾಣಿಕ ಕಾರಿನ ಮಾರ್ಗ ಟ್ರಕ್ ಪ್ರವೇಶ ಪ್ರಮಾಣೀಕರಿಸುವುದಿಲ್ಲ. ಕಾಣದ ಮಾರ್ಗವನ್ನು ನೇರ ರೇಖೆಯಿಂದ ತುಂಬುವುದಿಲ್ಲ.',
  stalePreview:
    'ಪ್ರಸ್ತುತ ಪ್ರಯಾಣ ಅಥವಾ ಸರಕು ಪರಿಶೀಲನೆ ಲಭ್ಯವಿಲ್ಲ ಅಥವಾ ಬದಲಾಗಿದೆ. ನಿಯೋಜನೆಗೂ ಮೊದಲು ನವೀಕರಿಸಿ ಮತ್ತೆ ಲೆಕ್ಕ ಹಾಕಿ.',
  uncertainResult:
    'ನಿಯೋಜನೆ ಉತ್ತರ ಆಯ್ದ ಪ್ರಯಾಣಕ್ಕೆ ಹೊಂದುವುದಿಲ್ಲ. ಇನ್ನೊಂದು ಬುಕಿಂಗ್ ಆರಂಭಿಸುವ ಮೊದಲು ಈಗಿರುವ ನಿಯೋಜನೆ ಪರಿಶೀಲಿಸಿ.',
  previewState: 'ಪೂರ್ವವೀಕ್ಷಣೆ ಮತ್ತು ನಿಯೋಜನೆ',
  facts: 'ಸರಕು, ಗೇಟ್ ಮತ್ತು ನಿಗದಿತ ದರ ನೋಡಿ',
  reason: 'ಅಡ್ಡಿ',
};
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetSelection: typeof en;
  }
}
export const fleetSelectionResources = defineAppMessages('vtFleetSelection', {
  en,
  hi,
  kn,
});
const engine = createTextI18n('en', fleetSelectionResources);
const translations = {
  en: engine.getFixedT('en', 'vtFleetSelection'),
  hi: engine.getFixedT('hi', 'vtFleetSelection'),
  kn: engine.getFixedT('kn', 'vtFleetSelection'),
};
export function useSelectionMessages() {
  const { language } = useOptionalVtLanguage();
  return { t: translations[language], locale: indianLocales[language] };
}
