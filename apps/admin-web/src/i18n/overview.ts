import { defineAppMessages } from '@vt/i18n';
const en = {
  snapshotLabel: 'Operations snapshot',
  loading: 'Loading current snapshot…',
  unknown: 'Unknown',
  partial:
    'Some snapshot fields are unavailable. Available counts remain visible; unknown values are not zero.',
  customerWork: 'Customer work',
  caseScope:
    'Counts include only OPEN support requests, disputes and incidents at the checked time.',
  noCases: 'No open cases were reported in this snapshot.',
  reviewsTitle: 'Reviews and approvals',
  reviewScope:
    'Open the Review Desk for current document, e-way evidence and rating queues. Review counts are not included in this snapshot.',
  systemHealth: 'System health',
  healthScope:
    'Worker heartbeat and background backlog are separate from customer decisions. These are snapshots, not live delivery guarantees.',
  heartbeatHelp:
    'Heartbeat becomes stale after 15 minutes; snapshots older than 2 minutes require refresh.',
  pendingRetry: 'Pending or waiting to retry',
  failedUnavailable: 'Failed or unavailable',
  pendingDelivery: 'Pending delivery',
  deadLetters: 'Dead lettered',
  pendingOutbox: 'Inspect pending outbox',
  live: 'Live operations',
  title: 'Platform overview',
  description:
    'A bounded snapshot of current work and worker health. Counts are taken when this page loads.',
  checked: 'Checked {{time}}',
  noSnapshot: 'No snapshot yet',
  refresh: 'Refresh',
  unavailable: 'Overview unavailable. Refresh and try again.',
  worker: 'Worker heartbeat',
  stale: 'Stale',
  old: 'Snapshot old',
  healthy: 'Healthy',
  lastCompleted: 'Last completed {{time}}',
  noUpdate: 'No update',
  integration: 'Integration work',
  failed: 'Inspect failed work · {{total}}',
  outbox: 'Outbox',
  dead: 'Inspect dead letters · {{total}}',
  cases: 'Open cases',
  kinds: 'Support, disputes and incidents',
  review: 'Open review backlog',
  inspect: 'Inspect pending work',
  ageHelp: 'Snapshots age locally; refresh before operational decisions.',
  queue: 'Case queue',
  support: 'Support',
  disputes: 'Disputes',
  incidents: 'Incidents',
  openCases: 'Open case queue →',
  find: 'Find a record',
  lookupHelp:
    'Look up one business, order or trip by its exact reference or ID. Sensitive fields stay out of this view.',
  lookup: 'Open lookup →',
} as const;
const hi = {
  snapshotLabel: 'संचालन स्नैपशॉट',
  loading: 'मौजूदा स्नैपशॉट लोड हो रहा है…',
  unknown: 'अज्ञात',
  partial:
    'स्नैपशॉट की कुछ जानकारी उपलब्ध नहीं है। उपलब्ध संख्याएँ दिख रही हैं; अज्ञात मान शून्य नहीं हैं।',
  customerWork: 'ग्राहक कार्य',
  caseScope: 'जाँच के समय केवल OPEN सहायता अनुरोध, विवाद और घटनाएँ गिने जाते हैं।',
  noCases: 'इस स्नैपशॉट में कोई खुला मामला दर्ज नहीं है।',
  reviewsTitle: 'समीक्षा और स्वीकृति',
  reviewScope:
    'मौजूदा दस्तावेज़, इ-वे साक्ष्य और रेटिंग की सूची के लिए समीक्षा केंद्र खोलें। समीक्षा संख्या इस स्नैपशॉट में नहीं है।',
  systemHealth: 'सिस्टम की स्थिति',
  healthScope:
    'वर्कर संकेत और पृष्ठभूमि कार्य ग्राहक निर्णयों से अलग हैं। यह स्नैपशॉट है, लाइव डिलीवरी की गारंटी नहीं।',
  heartbeatHelp:
    'वर्कर संकेत 15 मिनट बाद पुराना होता है; 2 मिनट पुराने स्नैपशॉट को फिर से लोड करें।',
  pendingRetry: 'लंबित या पुनः प्रयास की प्रतीक्षा',
  failedUnavailable: 'विफल या उपलब्ध नहीं',
  pendingDelivery: 'डिलीवरी लंबित',
  deadLetters: 'अंतिम रूप से विफल',
  pendingOutbox: 'लंबित आउटबॉक्स देखें',
  live: 'लाइव संचालन',
  title: 'प्लेटफ़ॉर्म का अवलोकन',
  description:
    'मौजूदा कार्य और वर्कर की स्थिति का सीमित स्नैपशॉट। संख्याएँ यह पेज खुलने के समय की हैं।',
  checked: '{{time}} पर जाँचा गया',
  noSnapshot: 'अभी कोई स्नैपशॉट नहीं',
  refresh: 'फिर से लोड करें',
  unavailable: 'अवलोकन उपलब्ध नहीं है। फिर से लोड करके कोशिश करें।',
  worker: 'वर्कर का स्थिति संकेत',
  stale: 'पुराना',
  old: 'स्नैपशॉट पुराना है',
  healthy: 'ठीक है',
  lastCompleted: 'आखिरी बार पूरा हुआ: {{time}}',
  noUpdate: 'कोई अपडेट नहीं',
  integration: 'इंटीग्रेशन कार्य',
  failed: 'विफल कार्य देखें · {{total}}',
  outbox: 'आउटबॉक्स',
  dead: 'अंतिम रूप से विफल देखें · {{total}}',
  cases: 'खुले मामले',
  kinds: 'सहायता, विवाद और घटनाएँ',
  review: 'लंबित समीक्षा खोलें',
  inspect: 'लंबित कार्य देखें',
  ageHelp: 'स्नैपशॉट समय के साथ पुराने होते हैं; संचालन का निर्णय लेने से पहले फिर से लोड करें।',
  queue: 'मामलों की सूची',
  support: 'सहायता',
  disputes: 'विवाद',
  incidents: 'घटनाएँ',
  openCases: 'मामलों की सूची खोलें →',
  find: 'रिकॉर्ड खोजें',
  lookupHelp:
    'सही संदर्भ या ID से एक व्यवसाय, ऑर्डर या यात्रा खोजें। संवेदनशील जानकारी इस दृश्य में नहीं दिखाई जाती।',
  lookup: 'खोज खोलें →',
} as const;
const kn = {
  snapshotLabel: 'ಕಾರ್ಯಾಚರಣೆ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್',
  loading: 'ಪ್ರಸ್ತುತ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  unknown: 'ತಿಳಿದಿಲ್ಲ',
  partial:
    'ಸ್ನ್ಯಾಪ್‌ಶಾಟ್‌ನ ಕೆಲವು ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ. ಲಭ್ಯ ಎಣಿಕೆಗಳು ಕಾಣುತ್ತವೆ; ತಿಳಿಯದ ಮೌಲ್ಯಗಳು ಶೂನ್ಯವಲ್ಲ.',
  customerWork: 'ಗ್ರಾಹಕರ ಕೆಲಸ',
  caseScope:
    'ಪರಿಶೀಲಿಸಿದ ಸಮಯದ OPEN ಸಹಾಯ ವಿನಂತಿಗಳು, ವಿವಾದಗಳು ಮತ್ತು ಘಟನೆಗಳನ್ನು ಮಾತ್ರ ಎಣಿಸಲಾಗುತ್ತದೆ.',
  noCases: 'ಈ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್‌ನಲ್ಲಿ ತೆರೆದ ಪ್ರಕರಣಗಳು ವರದಿಯಾಗಿಲ್ಲ.',
  reviewsTitle: 'ಪರಿಶೀಲನೆ ಮತ್ತು ಅನುಮೋದನೆ',
  reviewScope:
    'ಪ್ರಸ್ತುತ ದಾಖಲೆ, ಇ-ವೇ ಸಾಕ್ಷ್ಯ ಮತ್ತು ರೇಟಿಂಗ್ ಪಟ್ಟಿಗಳಿಗೆ ಪರಿಶೀಲನಾ ಕೇಂದ್ರ ತೆರೆಯಿರಿ. ಪರಿಶೀಲನೆ ಎಣಿಕೆಗಳು ಈ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್‌ನಲ್ಲಿಲ್ಲ.',
  systemHealth: 'ವ್ಯವಸ್ಥೆಯ ಸ್ಥಿತಿ',
  healthScope:
    'ವರ್ಕರ್ ಸಂಕೇತ ಮತ್ತು ಹಿನ್ನೆಲೆ ಕೆಲಸ ಗ್ರಾಹಕ ನಿರ್ಧಾರಗಳಿಂದ ಪ್ರತ್ಯೇಕ. ಇವು ಸ್ನ್ಯಾಪ್‌ಶಾಟ್‌ಗಳು, ನೇರ ವಿತರಣೆಯ ಭರವಸೆಯಲ್ಲ.',
  heartbeatHelp:
    'ವರ್ಕರ್ ಸಂಕೇತ 15 ನಿಮಿಷಗಳ ನಂತರ ಹಳೆಯದು; 2 ನಿಮಿಷಕ್ಕಿಂತ ಹಳೆಯ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ.',
  pendingRetry: 'ಬಾಕಿ ಅಥವಾ ಮರುಪ್ರಯತ್ನಕ್ಕೆ ಕಾಯುತ್ತಿದೆ',
  failedUnavailable: 'ವಿಫಲ ಅಥವಾ ಲಭ್ಯವಿಲ್ಲ',
  pendingDelivery: 'ವಿತರಣೆ ಬಾಕಿ',
  deadLetters: 'ಅಂತಿಮವಾಗಿ ವಿಫಲ',
  pendingOutbox: 'ಬಾಕಿ ಔಟ್‌ಬಾಕ್ಸ್ ನೋಡಿ',
  live: 'ನೇರ ಕಾರ್ಯಾಚರಣೆಗಳು',
  title: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅವಲೋಕನ',
  description:
    'ಪ್ರಸ್ತುತ ಕೆಲಸ ಮತ್ತು ವರ್ಕರ್ ಸ್ಥಿತಿಯ ಸೀಮಿತ ಚಿತ್ರಣ. ಈ ಪುಟ ತೆರೆದಾಗಿನ ಎಣಿಕೆಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತದೆ.',
  checked: '{{time}} ಕ್ಕೆ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  noSnapshot: 'ಇನ್ನೂ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ ಇಲ್ಲ',
  refresh: 'ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ',
  unavailable: 'ಅವಲೋಕನ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ ಪ್ರಯತ್ನಿಸಿ.',
  worker: 'ವರ್ಕರ್ ಸ್ಥಿತಿ ಸಂಕೇತ',
  stale: 'ಹಳೆಯದು',
  old: 'ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ ಹಳೆಯದು',
  healthy: 'ಸರಿಯಾಗಿದೆ',
  lastCompleted: 'ಕೊನೆಯದಾಗಿ ಪೂರ್ಣಗೊಂಡ ಸಮಯ: {{time}}',
  noUpdate: 'ನವೀಕರಣವಿಲ್ಲ',
  integration: 'ಇಂಟಿಗ್ರೇಶನ್ ಕೆಲಸ',
  failed: 'ವಿಫಲ ಕೆಲಸ ನೋಡಿ · {{total}}',
  outbox: 'ಔಟ್‌ಬಾಕ್ಸ್',
  dead: 'ಅಂತಿಮ ವಿಫಲತೆಗಳನ್ನು ನೋಡಿ · {{total}}',
  cases: 'ತೆರೆದ ಪ್ರಕರಣಗಳು',
  kinds: 'ಸಹಾಯ, ವಿವಾದಗಳು ಮತ್ತು ಘಟನೆಗಳು',
  review: 'ಬಾಕಿ ಪರಿಶೀಲನೆಗಳನ್ನು ತೆರೆಯಿರಿ',
  inspect: 'ಬಾಕಿ ಕೆಲಸವನ್ನು ನೋಡಿ',
  ageHelp:
    'ಸಮಯ ಕಳೆದಂತೆ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ ಹಳೆಯದಾಗುತ್ತದೆ; ಕಾರ್ಯಾಚರಣೆಯ ನಿರ್ಧಾರಕ್ಕೂ ಮೊದಲು ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ.',
  queue: 'ಪ್ರಕರಣಗಳ ಪಟ್ಟಿ',
  support: 'ಸಹಾಯ',
  disputes: 'ವಿವಾದಗಳು',
  incidents: 'ಘಟನೆಗಳು',
  openCases: 'ಪ್ರಕರಣಗಳ ಪಟ್ಟಿಯನ್ನು ತೆರೆಯಿರಿ →',
  find: 'ದಾಖಲೆ ಹುಡುಕಿ',
  lookupHelp:
    'ನಿಖರ ಉಲ್ಲೇಖ ಅಥವಾ ID ಬಳಸಿ ಒಂದು ವ್ಯವಹಾರ, ಆರ್ಡರ್ ಅಥವಾ ಪ್ರಯಾಣವನ್ನು ಹುಡುಕಿ. ಸೂಕ್ಷ್ಮ ಮಾಹಿತಿಯನ್ನು ಇಲ್ಲಿ ತೋರಿಸಲಾಗುವುದಿಲ್ಲ.',
  lookup: 'ಹುಡುಕಾಟ ತೆರೆಯಿರಿ →',
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtAdminOverview: typeof en;
  }
}
export const overviewResources = defineAppMessages('vtAdminOverview', {
  en,
  hi,
  kn,
});
