import { defineAppMessages } from '@vt/i18n';
const en = {
  documentChecklist: 'Document checklist',
  documentExpiry: 'Review expiry: {{date}}',
  expiryUnavailable: 'Not recorded',
  recordedStatus: 'Recorded subject status: {{status}}',
  finalStep: 'Final subject decision — after document reviews',
  finishDocument:
    'Finish or reconcile the open document decision, then reload current requirements.',
  alreadyApproved:
    'Approval is already recorded. A second approval is unavailable.',
  approvalBlocked:
    'Approval is paused. Resolve the current document or eligibility blockers shown above.',
  reasonNeeded: 'Enter a decision reason of 5–1000 characters to continue.',
  confirmationNeeded:
    'Confirm the independent review before submitting the final decision.',
  invalid: 'Invalid entity reference.',
  queue: 'Return to queue',
  returnQueue: 'Return to verification queue',
  eyebrow: { DRIVER: 'Driver review', VEHICLE: 'Vehicle review' },
  title: 'Driver and Vehicle Verification',
  help: 'Review the documents here, then explicitly approve or reject. This is a {{brand}} human review, not issuer verification.',
  missing:
    'The linked document is missing, replaced or not available in this subject. No other document was opened automatically. Review the current submissions below.',
  receipt: 'Final decision recorded. Current status is shown below.',
  reload: 'Reload current status',
  loading: 'Loading current evidence…',
  approved: { DRIVER: 'Driver approved', VEHICLE: 'Vehicle approved' },
  rejected: 'Rejected · review the requirements below',
  ready: 'Documents complete · awaiting final Admin approval',
  attention: 'Documents need attention',
  reasonUnavailable:
    'Current final rejection reason unavailable. Reload to check.',
  nextDocument: 'Review next document · {{document}}',
  missingUploads:
    'Ask the owner to complete missing uploads or resolve the eligibility blockers below before final approval.',
  finalApproval: 'Go to final approval',
  checking: 'Checking current requirements… Final approval is paused.',
  pendingDocument:
    'A document decision has an unresolved result. Open that document and retry the exact decision before final approval.',
  decisionRecord: 'Decision record',
  revision:
    'Revision {{revision}} · Status {{status}}. Decisions remain audited separately.',
  reviewDocuments: 'Review documents',
  optional: '(optional)',
  hideLabel: 'Hide document · {{document}}',
  reviewLabel: 'Review document · {{document}}',
  hide: 'Hide document',
  review: 'Review document',
  askUpload: 'Ask the owner to upload this document.',
  blockers: 'Approval blockers',
  reviewThis: 'Review this document',
  final: { DRIVER: 'Final Driver decision', VEHICLE: 'Final vehicle decision' },
  decision: 'Decision',
  approve: 'Approve',
  reject: 'Reject',
  reason: 'Decision reason (shared with owner)',
  confirm:
    'I reviewed these requirements independently of the submitter and understand this is not issuer verification.',
  saving: 'Saving decision…',
  retry: 'Retry exact decision',
  actions: {
    APPROVE: { DRIVER: 'Approve Driver', VEHICLE: 'Approve vehicle' },
    REJECT: { DRIVER: 'Reject Driver', VEHICLE: 'Reject vehicle' },
  },
  uncertain:
    'The result is uncertain. Retry the exact decision with its saved key before making another decision.',
  blocker: {
    upload: '{{document}}: ask the owner to finish the upload',
    current: '{{document}}: review or renew this document',
    independent: '{{document}}: an independent Admin must decide',
    active: 'Active enrolled subject and business required',
  },
  errors: {
    unavailable:
      'Verification unavailable. Reload current requirements and ensure retry storage is available before deciding.',
    failed:
      'Decision failed. Check the diagnostic code and current requirements; if the outcome is unknown, retry the unchanged decision.',
    finish:
      'Finish the current document decision and refresh requirements before deciding.',
    confirm:
      'Confirm the independent review and enter a reason of 5–1000 characters.',
    denied:
      'Staff access denied. Sign in with authorized staff before deciding.',
    INVALID_ENTITY_RESPONSE:
      'Invalid verification response. Reload before deciding.',
    INVALID_ENTITY_RETRY:
      'Invalid retry record. Resolve the earlier decision before continuing.',
    EARLIER_ENTITY_PENDING:
      'An earlier decision has an uncertain result. Re-enter the exact decision and reason to retry it.',
    ENTITY_REPLY_UNCONFIRMED:
      'Decision response could not be confirmed. Retry the same decision.',
  },
} as const;
const hi = {
  documentChecklist: 'दस्तावेज़ सूची',
  documentExpiry: 'समीक्षा समाप्ति: {{date}}',
  expiryUnavailable: 'दर्ज नहीं',
  recordedStatus: 'दर्ज व्यक्ति या वाहन स्थिति: {{status}}',
  finalStep: 'दस्तावेज़ समीक्षा के बाद अंतिम निर्णय',
  finishDocument:
    'खुला दस्तावेज़ निर्णय पूरा करें या उसका परिणाम जाँचें, फिर मौजूदा आवश्यकताएँ लोड करें।',
  alreadyApproved: 'स्वीकृति पहले से दर्ज है। दोबारा स्वीकृति उपलब्ध नहीं है।',
  approvalBlocked: 'स्वीकृति रुकी है। ऊपर दी गई दस्तावेज़ या पात्रता बाधाएँ हल करें।',
  reasonNeeded: 'जारी रखने के लिए 5–1000 अक्षरों का निर्णय कारण दर्ज करें।',
  confirmationNeeded: 'अंतिम निर्णय भेजने से पहले स्वतंत्र समीक्षा की पुष्टि करें।',
  invalid: 'इकाई संदर्भ अमान्य है।',
  queue: 'कतार पर लौटें',
  returnQueue: 'सत्यापन कतार पर लौटें',
  eyebrow: { DRIVER: 'ड्राइवर समीक्षा', VEHICLE: 'वाहन समीक्षा' },
  title: 'ड्राइवर और वाहन सत्यापन',
  help: 'यहाँ दस्तावेज़ जाँचें, फिर स्पष्ट रूप से स्वीकार या अस्वीकार करें। यह {{brand}} की मानवीय समीक्षा है, जारीकर्ता सत्यापन नहीं।',
  missing:
    'लिंक का दस्तावेज़ गायब, प्रतिस्थापित या इस इकाई में उपलब्ध नहीं है। दूसरा दस्तावेज़ अपने आप नहीं खोला गया। नीचे वर्तमान जमा देखें।',
  receipt: 'अंतिम निर्णय दर्ज हुआ। वर्तमान स्थिति नीचे है।',
  reload: 'वर्तमान स्थिति फिर से लाएँ',
  loading: 'वर्तमान साक्ष्य लोड हो रहा है…',
  approved: { DRIVER: 'ड्राइवर स्वीकृत', VEHICLE: 'वाहन स्वीकृत' },
  rejected: 'अस्वीकृत · नीचे आवश्यकताएँ देखें',
  ready: 'दस्तावेज़ पूरे · अंतिम एडमिन स्वीकृति की प्रतीक्षा',
  attention: 'दस्तावेज़ों पर ध्यान देना आवश्यक',
  reasonUnavailable: 'वर्तमान अंतिम अस्वीकृति कारण उपलब्ध नहीं है। फिर से लोड करके जाँचें।',
  nextDocument: 'अगला दस्तावेज़ जाँचें · {{document}}',
  missingUploads:
    'अंतिम स्वीकृति से पहले मालिक से अधूरे अपलोड पूरे करवाएँ या नीचे पात्रता बाधाएँ सुलझाएँ।',
  finalApproval: 'अंतिम स्वीकृति पर जाएँ',
  checking: 'वर्तमान आवश्यकताएँ जाँची जा रही हैं… अंतिम स्वीकृति रुकी है।',
  pendingDocument:
    'दस्तावेज़ निर्णय का परिणाम अनसुलझा है। अंतिम स्वीकृति से पहले वह दस्तावेज़ खोलकर वही सटीक निर्णय फिर करें।',
  decisionRecord: 'निर्णय रिकॉर्ड',
  revision: 'संशोधन {{revision}} · स्थिति {{status}}। निर्णयों का अलग ऑडिट रहता है।',
  reviewDocuments: 'दस्तावेज़ जाँचें',
  optional: '(वैकल्पिक)',
  hideLabel: 'दस्तावेज़ छिपाएँ · {{document}}',
  reviewLabel: 'दस्तावेज़ जाँचें · {{document}}',
  hide: 'दस्तावेज़ छिपाएँ',
  review: 'दस्तावेज़ जाँचें',
  askUpload: 'मालिक से यह दस्तावेज़ अपलोड करने को कहें।',
  blockers: 'स्वीकृति की बाधाएँ',
  reviewThis: 'यह दस्तावेज़ जाँचें',
  final: { DRIVER: 'अंतिम ड्राइवर निर्णय', VEHICLE: 'अंतिम वाहन निर्णय' },
  decision: 'निर्णय',
  approve: 'स्वीकार करें',
  reject: 'अस्वीकार करें',
  reason: 'निर्णय का कारण (मालिक को दिखता है)',
  confirm:
    'मैंने प्रस्तुतकर्ता से स्वतंत्र होकर आवश्यकताएँ जाँची हैं और समझता/समझती हूँ कि यह जारीकर्ता सत्यापन नहीं है।',
  saving: 'निर्णय सहेजा जा रहा है…',
  retry: 'वही सटीक निर्णय फिर करें',
  actions: {
    APPROVE: { DRIVER: 'ड्राइवर स्वीकारें', VEHICLE: 'वाहन स्वीकारें' },
    REJECT: { DRIVER: 'ड्राइवर अस्वीकारें', VEHICLE: 'वाहन अस्वीकारें' },
  },
  uncertain:
    'परिणाम अनिश्चित है। नया निर्णय देने से पहले सहेजी गई कुंजी से वही सटीक निर्णय फिर करें।',
  blocker: {
    upload: '{{document}}: मालिक से अपलोड पूरा करवाएँ',
    current: '{{document}}: इस दस्तावेज़ की समीक्षा या नवीनीकरण करें',
    independent: '{{document}}: स्वतंत्र एडमिन को निर्णय देना होगा',
    active: 'सक्रिय नामांकित इकाई और व्यवसाय आवश्यक',
  },
  errors: {
    unavailable:
      'सत्यापन उपलब्ध नहीं है। वर्तमान आवश्यकताएँ फिर लोड करें और निर्णय से पहले पुनः प्रयास संग्रहण सुनिश्चित करें।',
    failed:
      'निर्णय विफल हुआ। जाँच कोड और वर्तमान आवश्यकताएँ देखें; परिणाम अज्ञात हो तो वही निर्णय बिना बदले फिर करें।',
    finish: 'निर्णय देने से पहले वर्तमान दस्तावेज़ निर्णय पूरा करें और आवश्यकताएँ रीफ़्रेश करें।',
    confirm: 'स्वतंत्र समीक्षा की पुष्टि करें और 5–1000 अक्षर का कारण लिखें।',
    denied: 'कर्मचारी पहुँच अस्वीकृत है। निर्णय से पहले अधिकृत खाते से साइन इन करें।',
    INVALID_ENTITY_RESPONSE: 'सत्यापन उत्तर अमान्य है। निर्णय से पहले फिर से लोड करें।',
    INVALID_ENTITY_RETRY:
      'पुनः प्रयास रिकॉर्ड अमान्य है। आगे बढ़ने से पहले पिछला निर्णय सुलझाएँ।',
    EARLIER_ENTITY_PENDING:
      'पिछले निर्णय का परिणाम अनिश्चित है। पुनः प्रयास के लिए वही सटीक निर्णय और कारण फिर लिखें।',
    ENTITY_REPLY_UNCONFIRMED: 'निर्णय के उत्तर की पुष्टि नहीं हुई। वही निर्णय फिर करें।',
  },
} as const;
const kn = {
  documentChecklist: 'ದಾಖಲೆ ಪರಿಶೀಲನಾ ಪಟ್ಟಿ',
  documentExpiry: 'ಪರಿಶೀಲನೆ ಅವಧಿ: {{date}}',
  expiryUnavailable: 'ದಾಖಲಾಗಿಲ್ಲ',
  recordedStatus: 'ದಾಖಲಾದ ಚಾಲಕ ಅಥವಾ ವಾಹನ ಸ್ಥಿತಿ: {{status}}',
  finalStep: 'ದಾಖಲೆ ಪರಿಶೀಲನೆಯ ನಂತರ ಅಂತಿಮ ನಿರ್ಧಾರ',
  finishDocument:
    'ತೆರೆದ ದಾಖಲೆ ನಿರ್ಧಾರ ಪೂರ್ಣಗೊಳಿಸಿ ಅಥವಾ ಅದರ ಫಲಿತಾಂಶ ಪರಿಶೀಲಿಸಿ, ನಂತರ ಪ್ರಸ್ತುತ ಅಗತ್ಯಗಳನ್ನು ಲೋಡ್ ಮಾಡಿ.',
  alreadyApproved: 'ಅನುಮೋದನೆ ಈಗಾಗಲೇ ದಾಖಲಾಗಿದೆ. ಮತ್ತೊಂದು ಅನುಮೋದನೆ ಲಭ್ಯವಿಲ್ಲ.',
  approvalBlocked: 'ಅನುಮೋದನೆ ತಡೆಹಿಡಿದಿದೆ. ಮೇಲೆ ತೋರಿಸಿದ ದಾಖಲೆ ಅಥವಾ ಅರ್ಹತಾ ಅಡ್ಡಿಗಳನ್ನು ಪರಿಹರಿಸಿ.',
  reasonNeeded: 'ಮುಂದುವರಿಯಲು 5–1000 ಅಕ್ಷರಗಳ ನಿರ್ಧಾರ ಕಾರಣ ನಮೂದಿಸಿ.',
  confirmationNeeded: 'ಅಂತಿಮ ನಿರ್ಧಾರ ಸಲ್ಲಿಸುವ ಮೊದಲು ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆ ದೃಢೀಕರಿಸಿ.',
  invalid: 'ಘಟಕದ ಉಲ್ಲೇಖ ಅಮಾನ್ಯವಾಗಿದೆ.',
  queue: 'ಸರದಿಗೆ ಹಿಂತಿರುಗಿ',
  returnQueue: 'ಪರಿಶೀಲನೆ ಸರದಿಗೆ ಹಿಂತಿರುಗಿ',
  eyebrow: { DRIVER: 'ಚಾಲಕರ ಪರಿಶೀಲನೆ', VEHICLE: 'ವಾಹನದ ಪರಿಶೀಲನೆ' },
  title: 'ಚಾಲಕ ಮತ್ತು ವಾಹನ ಪರಿಶೀಲನೆ',
  help: 'ಇಲ್ಲಿ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ, ನಂತರ ಸ್ಪಷ್ಟವಾಗಿ ಅನುಮೋದಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ. ಇದು {{brand}} ಮಾನವ ಪರಿಶೀಲನೆ, ನೀಡುವ ಸಂಸ್ಥೆಯ ಪರಿಶೀಲನೆ ಅಲ್ಲ.',
  missing:
    'ಲಿಂಕ್ ಮಾಡಿದ ದಾಖಲೆ ಕಾಣೆಯಾಗಿದೆ, ಬದಲಾಗಿದೆ ಅಥವಾ ಈ ಘಟಕದಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ. ಇನ್ನೊಂದು ದಾಖಲೆ ಸ್ವಯಂ ತೆರೆಯಲಿಲ್ಲ. ಕೆಳಗಿನ ಪ್ರಸ್ತುತ ಸಲ್ಲಿಕೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  receipt: 'ಅಂತಿಮ ನಿರ್ಧಾರ ದಾಖಲಾಗಿದೆ. ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಕೆಳಗಿದೆ.',
  reload: 'ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಮತ್ತೆ ಪಡೆಯಿರಿ',
  loading: 'ಪ್ರಸ್ತುತ ಸಾಕ್ಷ್ಯ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  approved: { DRIVER: 'ಚಾಲಕ ಅನುಮೋದಿತ', VEHICLE: 'ವಾಹನ ಅನುಮೋದಿತ' },
  rejected: 'ತಿರಸ್ಕೃತ · ಕೆಳಗಿನ ಅವಶ್ಯಕತೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ',
  ready: 'ದಾಖಲೆಗಳು ಪೂರ್ಣ · ಅಂತಿಮ ಅಡ್ಮಿನ್ ಅನುಮೋದನೆಗಾಗಿ ಕಾಯುತ್ತಿದೆ',
  attention: 'ದಾಖಲೆಗಳಿಗೆ ಗಮನ ಅಗತ್ಯ',
  reasonUnavailable: 'ಪ್ರಸ್ತುತ ಅಂತಿಮ ತಿರಸ್ಕಾರದ ಕಾರಣ ಲಭ್ಯವಿಲ್ಲ. ಮರುಲೋಡ್ ಮಾಡಿ ಪರಿಶೀಲಿಸಿ.',
  nextDocument: 'ಮುಂದಿನ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ · {{document}}',
  missingUploads:
    'ಅಂತಿಮ ಅನುಮೋದನೆಗೂ ಮೊದಲು ಮಾಲೀಕರು ಬಾಕಿ ಅಪ್‌ಲೋಡ್ ಪೂರ್ಣಗೊಳಿಸಲಿ ಅಥವಾ ಕೆಳಗಿನ ಅರ್ಹತಾ ತಡೆಗಳನ್ನು ಪರಿಹರಿಸಿ.',
  finalApproval: 'ಅಂತಿಮ ಅನುಮೋದನೆಗೆ ಹೋಗಿ',
  checking: 'ಪ್ರಸ್ತುತ ಅವಶ್ಯಕತೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ… ಅಂತಿಮ ಅನುಮೋದನೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ನಿಂತಿದೆ.',
  pendingDocument:
    'ದಾಖಲೆ ನಿರ್ಧಾರದ ಫಲಿತಾಂಶ ಪರಿಹಾರವಾಗಿಲ್ಲ. ಅಂತಿಮ ಅನುಮೋದನೆಗೂ ಮೊದಲು ಆ ದಾಖಲೆ ತೆರೆದು ಅದೇ ನಿಖರ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ.',
  decisionRecord: 'ನಿರ್ಧಾರದ ದಾಖಲೆ',
  revision:
    'ಪರಿಷ್ಕರಣೆ {{revision}} · ಸ್ಥಿತಿ {{status}}. ನಿರ್ಧಾರಗಳಿಗೆ ಪ್ರತ್ಯೇಕ ಆಡಿಟ್ ಉಳಿಯುತ್ತದೆ.',
  reviewDocuments: 'ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ',
  optional: '(ಐಚ್ಛಿಕ)',
  hideLabel: 'ದಾಖಲೆ ಮರೆಮಾಡಿ · {{document}}',
  reviewLabel: 'ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ · {{document}}',
  hide: 'ದಾಖಲೆ ಮರೆಮಾಡಿ',
  review: 'ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ',
  askUpload: 'ಈ ದಾಖಲೆಯನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಮಾಲೀಕರಿಗೆ ಹೇಳಿ.',
  blockers: 'ಅನುಮೋದನೆಯ ತಡೆಗಳು',
  reviewThis: 'ಈ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ',
  final: { DRIVER: 'ಅಂತಿಮ ಚಾಲಕ ನಿರ್ಧಾರ', VEHICLE: 'ಅಂತಿಮ ವಾಹನ ನಿರ್ಧಾರ' },
  decision: 'ನಿರ್ಧಾರ',
  approve: 'ಅನುಮೋದಿಸಿ',
  reject: 'ತಿರಸ್ಕರಿಸಿ',
  reason: 'ನಿರ್ಧಾರದ ಕಾರಣ (ಮಾಲೀಕರಿಗೆ ಕಾಣುತ್ತದೆ)',
  confirm:
    'ಸಲ್ಲಿಸಿದವರಿಂದ ಸ್ವತಂತ್ರವಾಗಿ ಈ ಅವಶ್ಯಕತೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿದ್ದೇನೆ ಮತ್ತು ಇದು ನೀಡುವ ಸಂಸ್ಥೆಯ ಪರಿಶೀಲನೆ ಅಲ್ಲವೆಂದು ಅರ್ಥಮಾಡಿಕೊಂಡಿದ್ದೇನೆ.',
  saving: 'ನಿರ್ಧಾರ ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
  retry: 'ಅದೇ ನಿಖರ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ',
  actions: {
    APPROVE: { DRIVER: 'ಚಾಲಕರನ್ನು ಅನುಮೋದಿಸಿ', VEHICLE: 'ವಾಹನ ಅನುಮೋದಿಸಿ' },
    REJECT: { DRIVER: 'ಚಾಲಕರನ್ನು ತಿರಸ್ಕರಿಸಿ', VEHICLE: 'ವಾಹನ ತಿರಸ್ಕರಿಸಿ' },
  },
  uncertain:
    'ಫಲಿತಾಂಶ ಅನಿಶ್ಚಿತವಾಗಿದೆ. ಮತ್ತೊಂದು ನಿರ್ಧಾರಕ್ಕೂ ಮೊದಲು ಉಳಿಸಿದ ಕೀ ಬಳಸಿ ಅದೇ ನಿಖರ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ.',
  blocker: {
    upload: '{{document}}: ಮಾಲೀಕರು ಅಪ್‌ಲೋಡ್ ಪೂರ್ಣಗೊಳಿಸಲಿ',
    current: '{{document}}: ಈ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ನವೀಕರಿಸಿ',
    independent: '{{document}}: ಸ್ವತಂತ್ರ ಅಡ್ಮಿನ್ ನಿರ್ಧರಿಸಬೇಕು',
    active: 'ಸಕ್ರಿಯವಾಗಿ ನೋಂದಾಯಿತ ಘಟಕ ಮತ್ತು ವ್ಯವಹಾರ ಅಗತ್ಯ',
  },
  errors: {
    unavailable:
      'ಪರಿಶೀಲನೆ ಲಭ್ಯವಿಲ್ಲ. ಪ್ರಸ್ತುತ ಅವಶ್ಯಕತೆಗಳನ್ನು ಮರುಲೋಡ್ ಮಾಡಿ, ನಿರ್ಧಾರಕ್ಕೂ ಮೊದಲು ಮರುಪ್ರಯತ್ನ ಸಂಗ್ರಹಣೆ ಲಭ್ಯವೆಂದು ಖಚಿತಪಡಿಸಿ.',
    failed:
      'ನಿರ್ಧಾರ ವಿಫಲವಾಗಿದೆ. ದೋಷ ಕೋಡ್ ಮತ್ತು ಪ್ರಸ್ತುತ ಅವಶ್ಯಕತೆಗಳನ್ನು ನೋಡಿ; ಫಲಿತಾಂಶ ತಿಳಿಯದಿದ್ದರೆ ಅದೇ ನಿರ್ಧಾರ ಬದಲಿಸದೆ ಮತ್ತೆ ಮಾಡಿ.',
    finish: 'ನಿರ್ಧಾರಕ್ಕೂ ಮೊದಲು ಪ್ರಸ್ತುತ ದಾಖಲೆ ನಿರ್ಧಾರ ಪೂರ್ಣಗೊಳಿಸಿ ಅವಶ್ಯಕತೆಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
    confirm: 'ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆ ದೃಢೀಕರಿಸಿ 5–1000 ಅಕ್ಷರಗಳ ಕಾರಣ ನಮೂದಿಸಿ.',
    denied: 'ಸಿಬ್ಬಂದಿ ಪ್ರವೇಶ ನಿರಾಕರಿಸಲಾಗಿದೆ. ನಿರ್ಧಾರಕ್ಕೂ ಮೊದಲು ಅಧಿಕೃತ ಖಾತೆಯಿಂದ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
    INVALID_ENTITY_RESPONSE:
      'ಪರಿಶೀಲನೆಯ ಉತ್ತರ ಅಮಾನ್ಯವಾಗಿದೆ. ನಿರ್ಧಾರಕ್ಕೂ ಮೊದಲು ಮರುಲೋಡ್ ಮಾಡಿ.',
    INVALID_ENTITY_RETRY:
      'ಮರುಪ್ರಯತ್ನ ದಾಖಲೆ ಅಮಾನ್ಯವಾಗಿದೆ. ಮುಂದುವರಿಯುವ ಮೊದಲು ಹಿಂದಿನ ನಿರ್ಧಾರ ಪರಿಹರಿಸಿ.',
    EARLIER_ENTITY_PENDING:
      'ಹಿಂದಿನ ನಿರ್ಧಾರದ ಫಲಿತಾಂಶ ಅನಿಶ್ಚಿತವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲು ಅದೇ ನಿಖರ ನಿರ್ಧಾರ ಮತ್ತು ಕಾರಣ ನಮೂದಿಸಿ.',
    ENTITY_REPLY_UNCONFIRMED: 'ನಿರ್ಧಾರದ ಉತ್ತರ ದೃಢವಾಗಿಲ್ಲ. ಅದೇ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ.',
  },
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtAdminSubject: typeof en;
  }
}
export const subjectResources = defineAppMessages('vtAdminSubject', {
  en,
  hi,
  kn,
});
export const subjectBlockerMessages = {
  'submitted evidence required': 'upload',
  'current independent manual review required': 'current',
  'an independent Admin must decide': 'independent',
} as const;
export function isSubjectBlocker(
  value: string,
): value is keyof typeof subjectBlockerMessages {
  return Object.hasOwn(subjectBlockerMessages, value);
}
