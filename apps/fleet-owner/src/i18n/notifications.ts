import { defineAppMessages } from '@vt/i18n';

const en = {
  title: 'Notifications',
  eyebrow: 'Operational alerts',
  scopeRequired: 'Select a fleet business and sign in to load notifications.',
  unavailable: 'Notifications unavailable',
  offline: 'You are offline. Connect and retry to load notifications.',
  loading: 'Loading notifications...',
  loadFailed: 'Could not load notifications. Retry for the selected business.',
  stale: 'Notification refresh failed. Showing the last confirmed inbox.',
  retry: 'Try again',
  retrying: 'Retrying...',
  unreadUnknown: 'Unread count unavailable',
  unread_one: '{{total}} unread operational alert',
  unread_other: '{{total}} unread operational alerts',
  markAll: 'Mark All Read',
  markingAll: 'Marking as read...',
  markedAll: 'All notifications marked as read for this business.',
  markAllFailed: 'Could not mark notifications as read. Retry explicitly.',
  markOneFailed:
    'Could not mark this notification as read. Open it again to retry.',
  missingTarget: 'This notification has no associated target record.',
  invalidTarget: 'This notification has an invalid target.',
  noNotifications: 'No notifications on this page',
  noMore: 'No more notifications on this page. Return to the newest alerts.',
  empty:
    'There are no notifications on this page. Other pages may contain alerts.',
  pageBadge: 'CURRENT PAGE',
  pages: 'Notification pages',
  newest: 'Newest notifications',
  older: 'Older notifications',
  open: 'Open',
  opening: 'Opening...',
  sourceNotice:
    'Known system messages use your language. Custom messages stay original. Read state applies only to the selected business.',
  timeUnavailable: 'Time unavailable',
  kinds: {
    DRIVER_SOS: 'Driver SOS',
    ACK_OVERDUE: 'Acknowledgement overdue',
    DISCREPANCY: 'Discrepancy',
    NEW_REQUEST: 'New request',
    DOCUMENT_REVIEW: 'Document review',
    TRIP_UPDATE: 'Trip update',
    PAYMENT_CONFIRMED: 'Payment confirmation',
  },
  otherKind: 'Notification',
};
const hi: typeof en = {
  title: 'सूचनाएँ',
  eyebrow: 'संचालन संबंधी सूचनाएँ',
  scopeRequired: 'सूचनाएँ लोड करने के लिए फ़्लीट व्यवसाय चुनें और साइन इन करें।',
  unavailable: 'सूचनाएँ उपलब्ध नहीं हैं',
  offline: 'आप ऑफ़लाइन हैं। कनेक्शन जोड़ें और सूचनाएँ लोड करने के लिए फिर प्रयास करें।',
  loading: 'सूचनाएँ लोड हो रही हैं...',
  loadFailed: 'सूचनाएँ लोड नहीं हो सकीं। चुने गए व्यवसाय के लिए फिर प्रयास करें।',
  stale: 'सूचनाएँ ताज़ा नहीं हो सकीं। पिछला पुष्ट इनबॉक्स दिखाया जा रहा है।',
  retry: 'फिर प्रयास करें',
  retrying: 'फिर प्रयास हो रहा है...',
  unreadUnknown: 'अपठित संख्या उपलब्ध नहीं है',
  unread_one: '{{total}} अपठित संचालन सूचना',
  unread_other: '{{total}} अपठित संचालन सूचनाएँ',
  markAll: 'सभी को पढ़ा हुआ चिह्नित करें',
  markingAll: 'पढ़ा हुआ चिह्नित हो रहा है...',
  markedAll: 'इस व्यवसाय की सभी सूचनाएँ पढ़ी हुई चिह्नित की गईं।',
  markAllFailed: 'सूचनाएँ पढ़ी हुई चिह्नित नहीं हो सकीं। स्वयं फिर प्रयास करें।',
  markOneFailed:
    'यह सूचना पढ़ी हुई चिह्नित नहीं हो सकी। फिर प्रयास करने के लिए इसे दोबारा खोलें।',
  missingTarget: 'इस सूचना से कोई लक्षित रिकॉर्ड जुड़ा नहीं है।',
  invalidTarget: 'इस सूचना का लक्ष्य मान्य नहीं है।',
  noNotifications: 'इस पृष्ठ पर कोई सूचना नहीं है',
  noMore: 'इस पृष्ठ पर और सूचनाएँ नहीं हैं। नई सूचनाओं पर लौटें।',
  empty: 'इस पृष्ठ पर कोई सूचना नहीं है। दूसरे पृष्ठों पर सूचनाएँ हो सकती हैं।',
  pageBadge: 'वर्तमान पृष्ठ',
  pages: 'सूचनाओं के पृष्ठ',
  newest: 'सबसे नई सूचनाएँ',
  older: 'पुरानी सूचनाएँ',
  open: 'खोलें',
  opening: 'खुल रहा है...',
  sourceNotice:
    'ज्ञात सिस्टम संदेश आपकी भाषा में दिखते हैं। कस्टम संदेश मूल रूप में रहते हैं। पढ़े जाने की स्थिति केवल चुने गए व्यवसाय पर लागू होती है।',
  timeUnavailable: 'समय उपलब्ध नहीं है',
  kinds: {
    DRIVER_SOS: 'ड्राइवर आपात सूचना',
    ACK_OVERDUE: 'पावती में देरी',
    DISCREPANCY: 'विसंगति',
    NEW_REQUEST: 'नया अनुरोध',
    DOCUMENT_REVIEW: 'दस्तावेज़ समीक्षा',
    TRIP_UPDATE: 'यात्रा अपडेट',
    PAYMENT_CONFIRMED: 'भुगतान की पुष्टि',
  },
  otherKind: 'सूचना',
};
const kn: typeof en = {
  title: 'ಅಧಿಸೂಚನೆಗಳು',
  eyebrow: 'ಕಾರ್ಯಾಚರಣೆಯ ಸೂಚನೆಗಳು',
  scopeRequired:
    'ಅಧಿಸೂಚನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಫ್ಲೀಟ್ ವ್ಯವಹಾರವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ಮತ್ತು ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  unavailable: 'ಅಧಿಸೂಚನೆಗಳು ಲಭ್ಯವಿಲ್ಲ',
  offline: 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಸಂಪರ್ಕಿಸಿ ಮತ್ತು ಅಧಿಸೂಚನೆಗಳಿಗಾಗಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  loading: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  loadFailed: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಆಯ್ದ ವ್ಯವಹಾರಕ್ಕಾಗಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  stale: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಕೊನೆಯ ದೃಢೀಕೃತ ಇನ್‌ಬಾಕ್ಸ್ ತೋರಿಸಲಾಗುತ್ತಿದೆ.',
  retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  retrying: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲಾಗುತ್ತಿದೆ...',
  unreadUnknown: 'ಓದದ ಸೂಚನೆಗಳ ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ',
  unread_one: '{{total}} ಓದದ ಕಾರ್ಯಾಚರಣೆ ಸೂಚನೆ',
  unread_other: '{{total}} ಓದದ ಕಾರ್ಯಾಚರಣೆ ಸೂಚನೆಗಳು',
  markAll: 'ಎಲ್ಲವನ್ನೂ ಓದಿರುವುದಾಗಿ ಗುರುತಿಸಿ',
  markingAll: 'ಓದಿರುವುದಾಗಿ ಗುರುತಿಸಲಾಗುತ್ತಿದೆ...',
  markedAll: 'ಈ ವ್ಯವಹಾರದ ಎಲ್ಲಾ ಅಧಿಸೂಚನೆಗಳನ್ನು ಓದಿರುವುದಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ.',
  markAllFailed: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಓದಿರುವುದಾಗಿ ಗುರುತಿಸಲಾಗಲಿಲ್ಲ. ನೀವೇ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  markOneFailed:
    'ಈ ಅಧಿಸೂಚನೆಯನ್ನು ಓದಿರುವುದಾಗಿ ಗುರುತಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲು ಅದನ್ನು ಪುನಃ ತೆರೆಯಿರಿ.',
  missingTarget: 'ಈ ಅಧಿಸೂಚನೆಗೆ ಸಂಬಂಧಿಸಿದ ಗುರಿ ದಾಖಲೆ ಇಲ್ಲ.',
  invalidTarget: 'ಈ ಅಧಿಸೂಚನೆಯ ಗುರಿ ಅಮಾನ್ಯವಾಗಿದೆ.',
  noNotifications: 'ಈ ಪುಟದಲ್ಲಿ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ',
  noMore: 'ಈ ಪುಟದಲ್ಲಿ ಇನ್ನಷ್ಟು ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ. ಹೊಸ ಸೂಚನೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ.',
  empty: 'ಈ ಪುಟದಲ್ಲಿ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ. ಇತರ ಪುಟಗಳಲ್ಲಿ ಸೂಚನೆಗಳು ಇರಬಹುದು.',
  pageBadge: 'ಪ್ರಸ್ತುತ ಪುಟ',
  pages: 'ಅಧಿಸೂಚನೆ ಪುಟಗಳು',
  newest: 'ಹೊಸ ಅಧಿಸೂಚನೆಗಳು',
  older: 'ಹಳೆಯ ಅಧಿಸೂಚನೆಗಳು',
  open: 'ತೆರೆಯಿರಿ',
  opening: 'ತೆರೆಯಲಾಗುತ್ತಿದೆ...',
  sourceNotice:
    'ತಿಳಿದಿರುವ ಸಿಸ್ಟಂ ಸಂದೇಶಗಳು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ. ಕಸ್ಟಮ್ ಸಂದೇಶಗಳು ಮೂಲದಲ್ಲೇ ಉಳಿಯುತ್ತವೆ. ಓದಿದ ಸ್ಥಿತಿ ಆಯ್ಕೆಮಾಡಿದ ವ್ಯವಹಾರಕ್ಕೆ ಮಾತ್ರ ಅನ್ವಯಿಸುತ್ತದೆ.',
  timeUnavailable: 'ಸಮಯ ಲಭ್ಯವಿಲ್ಲ',
  kinds: {
    DRIVER_SOS: 'ಚಾಲಕ ತುರ್ತು ಸೂಚನೆ',
    ACK_OVERDUE: 'ಸ್ವೀಕೃತಿ ವಿಳಂಬ',
    DISCREPANCY: 'ವ್ಯತ್ಯಾಸ',
    NEW_REQUEST: 'ಹೊಸ ವಿನಂತಿ',
    DOCUMENT_REVIEW: 'ದಾಖಲೆ ಪರಿಶೀಲನೆ',
    TRIP_UPDATE: 'ಪ್ರಯಾಣ ಮಾಹಿತಿ',
    PAYMENT_CONFIRMED: 'ಪಾವತಿ ದೃಢೀಕರಣ',
  },
  otherKind: 'ಅಧಿಸೂಚನೆ',
};
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetNotifications: typeof en;
  }
}
export const fleetNotificationResources = defineAppMessages(
  'vtFleetNotifications',
  { en, hi, kn },
);
export function notificationKindKey(
  value: string,
): keyof typeof en.kinds | undefined {
  return Object.prototype.hasOwnProperty.call(en.kinds, value)
    ? (value as keyof typeof en.kinds)
    : undefined;
}
