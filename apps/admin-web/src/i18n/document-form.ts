import { defineAppMessages } from '@vt/i18n';
const en = {
  previewNeeded:
    'Load and inspect the current private preview before recording a document decision. Use Refresh evidence if the preview fails or expires.',
  invalidTitle: 'Invalid document reference',
  invalidHelp: 'Open a current submission from the review queue.',
  invalidReturn: 'Return to Document Review',
  statuses: {
    READY: 'Uploaded and ready for review',
    PENDING_REVIEW: 'Submitted for review',
    PENDING: 'PENDING',
    APPROVED: 'Approved',
    VERIFIED: 'Approved',
    REJECTED: 'Rejected',
  },
  back: '← Document Review queue',
  title: 'Review submitted document',
  help: 'Decisions are append-only. Review the actual evidence independently and record what you checked. No government or issuer verification is performed.',
  refresh: 'Refresh evidence',
  loading: 'Loading private evidence…',
  unresolved:
    'The result is unresolved. Keep this decision unchanged and retry it with the same key. A refresh does not authorize a new decision. After a reload, re-enter the exact original decision; only opaque retry keys and hashes are retained.',
  currentDecision: 'Current decision and approval',
  awaiting: 'Awaiting independent manual review',
  expired: 'Expired',
  reviewed: 'Reviewed {{time}} · Review expiry (India): {{expiry}}',
  notApplicable: 'Not applicable',
  historical:
    'Historical submission: inspect the replacement before entity approval.',
  current: 'Current submission',
  entityApproval: 'Entity approval:',
  approvalUnavailable: 'Unavailable; open entity review to check',
  openSubject: 'Open complete subject review and this document',
  separate:
    'Manual inspection only. A passing document decision does not approve the vehicle or Driver.',
  details: 'Submission details',
  metadata: 'Submission metadata',
  notLinked: 'Not linked',
  notRecorded: 'Not recorded',
  notDeclared: 'Not declared',
  fields: {
    documentId: 'Document ID',
    subjectId: 'Subject ID',
    businessId: 'Business ID',
    status: 'Submission status',
    submitter: 'Submitted by',
    uploaded: 'Uploaded',
    mime: 'Media type',
    size: 'Upload size / limit (bytes)',
    validUntil: 'Document valid until',
  },
  preview: 'Private evidence preview',
  privateHelp:
    'Short-lived access, at most five minutes. Do not copy, share or record the document image or signed link.',
  storageUnavailable:
    'Private storage is temporarily unavailable. The decision shown above remains recorded; renew the preview before reviewing.',
  accessExpired: 'Evidence access expired. Refresh evidence before reviewing.',
  unsafePreview:
    'Evidence cannot be previewed safely. Refresh or request a supported image/PDF upload; do not approve unseen evidence.',
  renew: 'Renew private preview',
  history: 'Review history',
  historyHelp:
    'Latest 25 decisions, newest first. A passing decision can expire; it does not by itself prove all required documents are ready.',
  historyMeta: 'Reviewer {{reviewer}} · {{time}} · Expires {{expiry}}',
  noHistory: 'No manual decisions recorded.',
  independent: 'Record an independent decision',
  legend: 'Manual review decision',
  decision: 'Decision',
  approve: 'Approve manual review',
  reject: 'Reject',
  forgery: 'Suspected forgery',
  decisionHelp:
    'Approval records human inspection only. Suspected forgery requires resolution by another admin.',
  checks: 'Checks actually performed',
  checksHelp:
    'One check per line, 1–12 checks of 3–160 characters. Do not include full identity numbers.',
  reasonHelp:
    'The decision reason is visible to the document owner. Keep staff-only details in the checks, which remain private to Admin.',
  reason: 'Decision reason',
  expiry: 'Review expires on (India)',
  confirm:
    'I inspected this evidence and the current history. These checks and this decision are accurate human observations, not official verification.',
  saving: 'Saving review…',
  retry: 'Retry same decision',
  save: 'Save manual decision',
  saved: {
    MANUALLY_REVIEWED:
      'Manual review saved. Entity approval is a separate decision; no official verification was performed.',
    REJECTED:
      'Rejection saved. The owner can see the reason and upload replacement evidence.',
    SUSPECTED_FORGERY:
      'Suspected-forgery decision saved. Another Admin must independently resolve it.',
  },
  restrictions: {
    historical:
      'This is historical evidence. Open the current replacement submission before recording a new decision.',
    legacy:
      'This legacy submission has no recorded submitter. Request a fresh upload.',
    self: 'You submitted this document. Another admin must review it.',
    forgery:
      'Another admin must resolve the suspected-forgery decision you recorded.',
    unsubmitted:
      'This evidence is no longer submitted for review. Request a current upload.',
  },
  errors: {
    denied:
      'Staff access denied. Sign in with authorized staff before reviewing.',
    evidenceMissing:
      'Current stored evidence cannot be confirmed. Refresh evidence or request a current upload; do not approve unseen evidence.',
    unavailable:
      'Document unavailable. Check the diagnostic code, then refresh the current evidence.',
    failed:
      'Review could not be confirmed. Check the diagnostic code and current evidence; if the result is unknown, retry the exact original decision.',
    INVALID_REVIEW_RESPONSE:
      'The document service returned an invalid response. Refresh before reviewing.',
    INVALID_REVIEW_CHECKS:
      'Describe 1–12 checks, one per line, with 3–160 characters each.',
    INVALID_REVIEW_REASON: 'Enter a reason of 5–1000 characters.',
    INVALID_REVIEW_EXPIRY:
      'Choose a valid review expiry on or after today in India.',
    REVIEW_OUTLIVES_DOCUMENT: 'Review expiry cannot outlive this document.',
    RETRY_STORAGE_REQUIRED:
      'Cannot read the review retry record. Enable session storage before reviewing.',
    RETRY_RECORD_UNREADABLE:
      'Cannot read the review retry record. Keep this page open and resolve storage access before submitting.',
    EARLIER_DECISION_PENDING:
      'An earlier decision has an unresolved result. Re-enter that exact decision and retry before submitting another.',
    RETRY_KEY_UNAVAILABLE:
      'Cannot preserve a safe retry key. Enable session storage before submitting.',
    DOCUMENT_CHANGED:
      'This document or its review history changed. Refresh evidence and inspect the new state before submitting.',
    REVIEW_REPLY_UNCONFIRMED: 'Could not confirm the review response.',
  },
} as const;
const hi = {
  previewNeeded:
    'दस्तावेज़ निर्णय दर्ज करने से पहले मौजूदा निजी पूर्वावलोकन लोड करके देखें। विफल या समाप्त होने पर साक्ष्य फिर लोड करें।',
  invalidTitle: 'दस्तावेज़ संदर्भ अमान्य है',
  invalidHelp: 'समीक्षा कतार से वर्तमान जमा खोलें।',
  invalidReturn: 'दस्तावेज़ समीक्षा पर लौटें',
  statuses: {
    READY: 'अपलोड हुआ; समीक्षा के लिए तैयार',
    PENDING_REVIEW: 'समीक्षा के लिए जमा',
    PENDING: 'लंबित',
    APPROVED: 'स्वीकृत',
    VERIFIED: 'स्वीकृत',
    REJECTED: 'अस्वीकृत',
  },
  back: '← दस्तावेज़ समीक्षा कतार',
  title: 'जमा दस्तावेज़ की समीक्षा करें',
  help: 'निर्णयों में केवल नए निर्णय जोड़े जाते हैं। वास्तविक साक्ष्य की स्वतंत्र समीक्षा करें और की गई जाँच दर्ज करें। सरकारी या जारीकर्ता सत्यापन नहीं किया जाता।',
  refresh: 'साक्ष्य फिर से लाएँ',
  loading: 'निजी साक्ष्य लोड हो रहा है…',
  unresolved:
    'परिणाम अनसुलझा है। यही निर्णय बिना बदले उसी कुंजी से फिर करें। रीफ़्रेश करने से नया निर्णय अधिकृत नहीं होता। पृष्ठ दोबारा लोड होने पर वही मूल निर्णय फिर भरें; केवल अपारदर्शी पुनः प्रयास कुंजियाँ और हैश रखे जाते हैं।',
  currentDecision: 'वर्तमान निर्णय और स्वीकृति',
  awaiting: 'स्वतंत्र मानवीय समीक्षा की प्रतीक्षा',
  expired: 'समाप्त',
  reviewed: 'समीक्षित {{time}} · समीक्षा समाप्ति (भारत): {{expiry}}',
  notApplicable: 'लागू नहीं',
  historical: 'पुराना जमा: इकाई स्वीकृति से पहले नया प्रतिस्थापन देखें।',
  current: 'वर्तमान जमा',
  entityApproval: 'इकाई स्वीकृति:',
  approvalUnavailable: 'उपलब्ध नहीं; जाँचने के लिए इकाई समीक्षा खोलें',
  openSubject: 'पूरी संबंधित समीक्षा और यह दस्तावेज़ खोलें',
  separate:
    'केवल मानवीय निरीक्षण। सफल दस्तावेज़ निर्णय से वाहन या ड्राइवर स्वीकृत नहीं होता।',
  details: 'जमा करने का विवरण',
  metadata: 'जमा दस्तावेज़ का मेटाडेटा',
  notLinked: 'संबंधित नहीं',
  notRecorded: 'दर्ज नहीं है',
  notDeclared: 'घोषित नहीं है',
  fields: {
    documentId: 'दस्तावेज़ ID',
    subjectId: 'संबंधित इकाई ID',
    businessId: 'व्यवसाय ID',
    status: 'जमा स्थिति',
    submitter: 'जमा करने वाला',
    uploaded: 'अपलोड समय',
    mime: 'मीडिया प्रकार',
    size: 'अपलोड आकार / सीमा (बाइट)',
    validUntil: 'दस्तावेज़ की मान्यता की अंतिम तिथि',
  },
  preview: 'निजी साक्ष्य पूर्वावलोकन',
  privateHelp:
    'अधिकतम पाँच मिनट की सीमित पहुँच। दस्तावेज़ की छवि या हस्ताक्षरित लिंक को कॉपी, साझा या रिकॉर्ड न करें।',
  storageUnavailable:
    'निजी संग्रहण अस्थायी रूप से उपलब्ध नहीं है। ऊपर दिखा निर्णय दर्ज है; समीक्षा से पहले पूर्वावलोकन नवीनीकृत करें।',
  accessExpired: 'साक्ष्य की पहुँच समाप्त हो गई। समीक्षा से पहले साक्ष्य फिर से लाएँ।',
  unsafePreview:
    'साक्ष्य का सुरक्षित पूर्वावलोकन नहीं हो सकता। फिर से लोड करें या समर्थित छवि/PDF अपलोड माँगें; बिना देखे साक्ष्य स्वीकार न करें।',
  renew: 'निजी पूर्वावलोकन नवीनीकृत करें',
  history: 'समीक्षा इतिहास',
  historyHelp:
    'नवीनतम 25 निर्णय, नए पहले। सफल निर्णय समाप्त हो सकता है; उससे सभी आवश्यक दस्तावेज़ तैयार होने का प्रमाण नहीं मिलता।',
  historyMeta: 'समीक्षक {{reviewer}} · {{time}} · समाप्ति {{expiry}}',
  noHistory: 'कोई मानवीय निर्णय दर्ज नहीं है।',
  independent: 'स्वतंत्र निर्णय दर्ज करें',
  legend: 'मानवीय समीक्षा निर्णय',
  decision: 'निर्णय',
  approve: 'मानवीय समीक्षा स्वीकारें',
  reject: 'अस्वीकार करें',
  forgery: 'जालसाजी का संदेह',
  decisionHelp:
    'स्वीकृति से केवल मानवीय निरीक्षण दर्ज होता है। संदिग्ध जालसाजी का समाधान दूसरे एडमिन को करना होगा।',
  checks: 'वास्तव में की गई जाँच',
  checksHelp:
    'हर पंक्ति में एक जाँच; 1–12 जाँच, प्रत्येक 3–160 अक्षर। पूर्ण पहचान संख्या न लिखें।',
  reasonHelp:
    'निर्णय का कारण दस्तावेज़ मालिक को दिखता है। कर्मचारी विवरण जाँच में रखें, जो केवल एडमिन के लिए निजी हैं।',
  reason: 'निर्णय का कारण',
  expiry: 'समीक्षा समाप्ति तिथि (भारत)',
  confirm:
    'मैंने यह साक्ष्य और वर्तमान इतिहास देखा है। ये जाँच और निर्णय सही मानवीय अवलोकन हैं, आधिकारिक सत्यापन नहीं।',
  saving: 'समीक्षा सहेजी जा रही है…',
  retry: 'वही निर्णय फिर करें',
  save: 'मानवीय निर्णय सहेजें',
  saved: {
    MANUALLY_REVIEWED:
      'मानवीय समीक्षा सहेजी गई। इकाई स्वीकृति अलग निर्णय है; आधिकारिक सत्यापन नहीं हुआ।',
    REJECTED:
      'अस्वीकृति सहेजी गई। मालिक कारण देखकर प्रतिस्थापन साक्ष्य अपलोड कर सकता है।',
    SUSPECTED_FORGERY:
      'संदिग्ध जालसाजी का निर्णय सहेजा गया। दूसरे एडमिन को स्वतंत्र समाधान करना होगा।',
  },
  restrictions: {
    historical:
      'यह पुराना साक्ष्य है। नया निर्णय दर्ज करने से पहले वर्तमान प्रतिस्थापन जमा खोलें।',
    legacy: 'इस पुराने जमा का प्रस्तुतकर्ता दर्ज नहीं है। नया अपलोड माँगें।',
    self: 'यह दस्तावेज़ आपने जमा किया। दूसरे एडमिन को समीक्षा करनी होगी।',
    forgery:
      'आपके दर्ज किए संदिग्ध जालसाजी निर्णय का समाधान दूसरे एडमिन को करना होगा।',
    unsubmitted: 'यह साक्ष्य अब समीक्षा के लिए जमा नहीं है। वर्तमान अपलोड माँगें।',
  },
  errors: {
    denied:
      'कर्मचारी पहुँच अस्वीकृत है। समीक्षा से पहले अधिकृत कर्मचारी खाते से साइन इन करें।',
    evidenceMissing:
      'वर्तमान संग्रहित साक्ष्य की पुष्टि नहीं हो सकती। साक्ष्य रीफ़्रेश करें या वर्तमान अपलोड माँगें; बिना देखे साक्ष्य स्वीकार न करें।',
    unavailable: 'दस्तावेज़ उपलब्ध नहीं है। जाँच कोड देखें, फिर वर्तमान साक्ष्य रीफ़्रेश करें।',
    failed:
      'समीक्षा की पुष्टि नहीं हुई। जाँच कोड और वर्तमान साक्ष्य देखें; परिणाम अज्ञात हो तो वही मूल निर्णय फिर करें।',
    INVALID_REVIEW_RESPONSE:
      'दस्तावेज़ सेवा का उत्तर अमान्य है। समीक्षा से पहले रीफ़्रेश करें।',
    INVALID_REVIEW_CHECKS: '1–12 जाँच लिखें, हर पंक्ति में एक, प्रत्येक 3–160 अक्षर।',
    INVALID_REVIEW_REASON: '5–1000 अक्षर का कारण लिखें।',
    INVALID_REVIEW_EXPIRY: 'भारत में आज या बाद की मान्य समीक्षा समाप्ति तिथि चुनें।',
    REVIEW_OUTLIVES_DOCUMENT: 'समीक्षा दस्तावेज़ की मान्यता से आगे नहीं चल सकती।',
    RETRY_STORAGE_REQUIRED:
      'समीक्षा पुनः प्रयास रिकॉर्ड पढ़ नहीं सकते। समीक्षा से पहले सत्र संग्रहण चालू करें।',
    RETRY_RECORD_UNREADABLE:
      'समीक्षा पुनः प्रयास रिकॉर्ड पढ़ नहीं सकते। पृष्ठ खुला रखें और जमा करने से पहले संग्रहण पहुँच ठीक करें।',
    EARLIER_DECISION_PENDING:
      'पिछले निर्णय का परिणाम अनसुलझा है। नया निर्णय देने से पहले वही सटीक निर्णय फिर भरकर पुनः प्रयास करें।',
    RETRY_KEY_UNAVAILABLE:
      'सुरक्षित पुनः प्रयास कुंजी सहेज नहीं सकते। जमा करने से पहले सत्र संग्रहण चालू करें।',
    DOCUMENT_CHANGED:
      'दस्तावेज़ या समीक्षा इतिहास बदल गया। जमा करने से पहले साक्ष्य रीफ़्रेश करके नई स्थिति जाँचें।',
    REVIEW_REPLY_UNCONFIRMED: 'समीक्षा के उत्तर की पुष्टि नहीं हो सकी।',
  },
} as const;
const kn = {
  previewNeeded:
    'ದಾಖಲೆ ನಿರ್ಧಾರ ದಾಖಲಿಸುವ ಮೊದಲು ಪ್ರಸ್ತುತ ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆ ಲೋಡ್ ಮಾಡಿ ಪರಿಶೀಲಿಸಿ. ವಿಫಲವಾದರೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದರೆ ಸಾಕ್ಷ್ಯ ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ.',
  invalidTitle: 'ದಾಖಲೆಯ ಉಲ್ಲೇಖ ಅಮಾನ್ಯವಾಗಿದೆ',
  invalidHelp: 'ಪರಿಶೀಲನೆ ಸರದಿಯಿಂದ ಪ್ರಸ್ತುತ ಸಲ್ಲಿಕೆ ತೆರೆಯಿರಿ.',
  invalidReturn: 'ದಾಖಲೆ ಪರಿಶೀಲನೆಗೆ ಹಿಂತಿರುಗಿ',
  statuses: {
    READY: 'ಅಪ್‌ಲೋಡ್ ಆಗಿದೆ; ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧ',
    PENDING_REVIEW: 'ಪರಿಶೀಲನೆಗಾಗಿ ಸಲ್ಲಿಸಲಾಗಿದೆ',
    PENDING: 'ಬಾಕಿ',
    APPROVED: 'ಅನುಮೋದಿತ',
    VERIFIED: 'ಅನುಮೋದಿತ',
    REJECTED: 'ತಿರಸ್ಕೃತ',
  },
  back: '← ದಾಖಲೆ ಪರಿಶೀಲನೆ ಸರದಿ',
  title: 'ಸಲ್ಲಿಸಿದ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ',
  help: 'ನಿರ್ಧಾರಗಳಿಗೆ ಹೊಸ ನಿರ್ಧಾರಗಳನ್ನು ಮಾತ್ರ ಸೇರಿಸಲಾಗುತ್ತದೆ. ನಿಜವಾದ ಸಾಕ್ಷ್ಯವನ್ನು ಸ್ವತಂತ್ರವಾಗಿ ಪರಿಶೀಲಿಸಿ ಮಾಡಿದ ತಪಾಸಣೆಯನ್ನು ದಾಖಲಿಸಿ. ಸರ್ಕಾರಿ ಅಥವಾ ನೀಡುವ ಸಂಸ್ಥೆಯ ಪರಿಶೀಲನೆ ನಡೆಯುವುದಿಲ್ಲ.',
  refresh: 'ಸಾಕ್ಷ್ಯ ಮತ್ತೆ ಪಡೆಯಿರಿ',
  loading: 'ಖಾಸಗಿ ಸಾಕ್ಷ್ಯ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  unresolved:
    'ಫಲಿತಾಂಶ ಪರಿಹಾರವಾಗಿಲ್ಲ. ಇದೇ ನಿರ್ಧಾರವನ್ನು ಬದಲಿಸದೆ ಅದೇ ಕೀ ಬಳಸಿ ಮತ್ತೆ ಮಾಡಿ. ರಿಫ್ರೆಶ್ ಹೊಸ ನಿರ್ಧಾರಕ್ಕೆ ಅಧಿಕಾರ ನೀಡುವುದಿಲ್ಲ. ಮರುಲೋಡ್ ನಂತರ ಅದೇ ಮೂಲ ನಿರ್ಧಾರ ಮತ್ತೆ ನಮೂದಿಸಿ; ಅರ್ಥವಿವರ ಕಾಣದ ಮರುಪ್ರಯತ್ನ ಕೀಗಳು ಮತ್ತು ಹ್ಯಾಶ್‌ಗಳು ಮಾತ್ರ ಉಳಿಯುತ್ತವೆ.',
  currentDecision: 'ಪ್ರಸ್ತುತ ನಿರ್ಧಾರ ಮತ್ತು ಅನುಮೋದನೆ',
  awaiting: 'ಸ್ವತಂತ್ರ ಮಾನವ ಪರಿಶೀಲನೆಗಾಗಿ ಕಾಯುತ್ತಿದೆ',
  expired: 'ಅವಧಿ ಮುಗಿದಿದೆ',
  reviewed: 'ಪರಿಶೀಲಿಸಿದ್ದು {{time}} · ಪರಿಶೀಲನೆಯ ಮುಕ್ತಾಯ (ಭಾರತ): {{expiry}}',
  notApplicable: 'ಅನ್ವಯಿಸುವುದಿಲ್ಲ',
  historical: 'ಹಳೆಯ ಸಲ್ಲಿಕೆ: ಘಟಕ ಅನುಮೋದನೆಗೂ ಮೊದಲು ಬದಲಿ ಸಲ್ಲಿಕೆ ಪರಿಶೀಲಿಸಿ.',
  current: 'ಪ್ರಸ್ತುತ ಸಲ್ಲಿಕೆ',
  entityApproval: 'ಘಟಕ ಅನುಮೋದನೆ:',
  approvalUnavailable: 'ಲಭ್ಯವಿಲ್ಲ; ಪರಿಶೀಲಿಸಲು ಘಟಕ ಪರಿಶೀಲನೆ ತೆರೆಯಿರಿ',
  openSubject: 'ಪೂರ್ಣ ಸಂಬಂಧಿತ ಪರಿಶೀಲನೆ ಮತ್ತು ಈ ದಾಖಲೆ ತೆರೆಯಿರಿ',
  separate:
    'ಮಾನವ ತಪಾಸಣೆ ಮಾತ್ರ. ಯಶಸ್ವಿ ದಾಖಲೆ ನಿರ್ಧಾರವು ವಾಹನ ಅಥವಾ ಚಾಲಕರನ್ನು ಅನುಮೋದಿಸುವುದಿಲ್ಲ.',
  details: 'ಸಲ್ಲಿಕೆಯ ವಿವರಗಳು',
  metadata: 'ಸಲ್ಲಿಕೆಯ ಮೆಟಾಡೇಟಾ',
  notLinked: 'ಸಂಬಂಧವಿಲ್ಲ',
  notRecorded: 'ದಾಖಲಾಗಿಲ್ಲ',
  notDeclared: 'ಘೋಷಿಸಿಲ್ಲ',
  fields: {
    documentId: 'ದಾಖಲೆ ID',
    subjectId: 'ಸಂಬಂಧಿತ ಘಟಕ ID',
    businessId: 'ವ್ಯವಹಾರ ID',
    status: 'ಸಲ್ಲಿಕೆಯ ಸ್ಥಿತಿ',
    submitter: 'ಸಲ್ಲಿಸಿದವರು',
    uploaded: 'ಅಪ್‌ಲೋಡ್ ಸಮಯ',
    mime: 'ಮಾಧ್ಯಮ ಪ್ರಕಾರ',
    size: 'ಅಪ್‌ಲೋಡ್ ಗಾತ್ರ / ಮಿತಿ (ಬೈಟ್)',
    validUntil: 'ದಾಖಲೆಯ ಮಾನ್ಯತೆಯ ಕೊನೆಯ ದಿನ',
  },
  preview: 'ಖಾಸಗಿ ಸಾಕ್ಷ್ಯ ಪೂರ್ವವೀಕ್ಷಣೆ',
  privateHelp:
    'ಗರಿಷ್ಠ ಐದು ನಿಮಿಷಗಳ ತಾತ್ಕಾಲಿಕ ಪ್ರವೇಶ. ದಾಖಲೆಯ ಚಿತ್ರ ಅಥವಾ ಸಹಿ ಮಾಡಿದ ಲಿಂಕ್ ನಕಲಿಸಬೇಡಿ, ಹಂಚಬೇಡಿ ಅಥವಾ ದಾಖಲಿಸಬೇಡಿ.',
  storageUnavailable:
    'ಖಾಸಗಿ ಸಂಗ್ರಹಣೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ಮೇಲಿನ ನಿರ್ಧಾರ ದಾಖಲಾಗಿದೆ; ಪರಿಶೀಲನೆಗೂ ಮೊದಲು ಪೂರ್ವವೀಕ್ಷಣೆ ನವೀಕರಿಸಿ.',
  accessExpired: 'ಸಾಕ್ಷ್ಯದ ಪ್ರವೇಶ ಅವಧಿ ಮುಗಿದಿದೆ. ಪರಿಶೀಲನೆಗೂ ಮೊದಲು ಸಾಕ್ಷ್ಯ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  unsafePreview:
    'ಸಾಕ್ಷ್ಯವನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಪೂರ್ವವೀಕ್ಷಿಸಲಾಗದು. ರಿಫ್ರೆಶ್ ಮಾಡಿ ಅಥವಾ ಬೆಂಬಲಿತ ಚಿತ್ರ/PDF ಅಪ್‌ಲೋಡ್ ಕೇಳಿ; ಕಾಣದ ಸಾಕ್ಷ್ಯ ಅನುಮೋದಿಸಬೇಡಿ.',
  renew: 'ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆ ನವೀಕರಿಸಿ',
  history: 'ಪರಿಶೀಲನೆ ಇತಿಹಾಸ',
  historyHelp:
    'ಇತ್ತೀಚಿನ 25 ನಿರ್ಧಾರಗಳು, ಹೊಸವು ಮೊದಲು. ಯಶಸ್ವಿ ನಿರ್ಧಾರದ ಅವಧಿ ಮುಗಿಯಬಹುದು; ಅದರಿಂದ ಎಲ್ಲಾ ಅಗತ್ಯ ದಾಖಲೆಗಳು ಸಿದ್ಧವೆಂದು ಸಾಬೀತಾಗುವುದಿಲ್ಲ.',
  historyMeta: 'ಪರಿಶೀಲಕರು {{reviewer}} · {{time}} · ಮುಕ್ತಾಯ {{expiry}}',
  noHistory: 'ಮಾನವ ನಿರ್ಧಾರಗಳು ದಾಖಲಾಗಿಲ್ಲ.',
  independent: 'ಸ್ವತಂತ್ರ ನಿರ್ಧಾರ ದಾಖಲಿಸಿ',
  legend: 'ಮಾನವ ಪರಿಶೀಲನೆ ನಿರ್ಧಾರ',
  decision: 'ನಿರ್ಧಾರ',
  approve: 'ಮಾನವ ಪರಿಶೀಲನೆ ಅನುಮೋದಿಸಿ',
  reject: 'ತಿರಸ್ಕರಿಸಿ',
  forgery: 'ನಕಲಿಯ ಶಂಕೆ',
  decisionHelp:
    'ಅನುಮೋದನೆಯು ಮಾನವ ತಪಾಸಣೆಯನ್ನು ಮಾತ್ರ ದಾಖಲಿಸುತ್ತದೆ. ನಕಲಿಯ ಶಂಕೆಗೆ ಮತ್ತೊಬ್ಬ ಅಡ್ಮಿನ್ ಪರಿಹಾರ ನೀಡಬೇಕು.',
  checks: 'ನಿಜವಾಗಿ ಮಾಡಿದ ತಪಾಸಣೆಗಳು',
  checksHelp:
    'ಸಾಲಿಗೆ ಒಂದು ತಪಾಸಣೆ; 1–12 ತಪಾಸಣೆಗಳು, ಪ್ರತಿಯೊಂದು 3–160 ಅಕ್ಷರಗಳು. ಸಂಪೂರ್ಣ ಗುರುತಿನ ಸಂಖ್ಯೆ ಸೇರಿಸಬೇಡಿ.',
  reasonHelp:
    'ನಿರ್ಧಾರದ ಕಾರಣ ದಾಖಲೆ ಮಾಲೀಕರಿಗೆ ಕಾಣುತ್ತದೆ. ಸಿಬ್ಬಂದಿ ವಿವರಗಳನ್ನು ಅಡ್ಮಿನ್‌ಗೆ ಮಾತ್ರ ಖಾಸಗಿಯಾದ ತಪಾಸಣೆಗಳಲ್ಲಿ ಇರಿಸಿ.',
  reason: 'ನಿರ್ಧಾರದ ಕಾರಣ',
  expiry: 'ಪರಿಶೀಲನೆಯ ಮುಕ್ತಾಯ ದಿನ (ಭಾರತ)',
  confirm:
    'ಈ ಸಾಕ್ಷ್ಯ ಮತ್ತು ಪ್ರಸ್ತುತ ಇತಿಹಾಸ ಪರಿಶೀಲಿಸಿದ್ದೇನೆ. ಈ ತಪಾಸಣೆಗಳು ಮತ್ತು ನಿರ್ಧಾರ ನಿಖರ ಮಾನವ ಅವಲೋಕನಗಳು, ಅಧಿಕೃತ ಪರಿಶೀಲನೆ ಅಲ್ಲ.',
  saving: 'ಪರಿಶೀಲನೆ ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
  retry: 'ಅದೇ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ',
  save: 'ಮಾನವ ನಿರ್ಧಾರ ಉಳಿಸಿ',
  saved: {
    MANUALLY_REVIEWED:
      'ಮಾನವ ಪರಿಶೀಲನೆ ಉಳಿಸಲಾಗಿದೆ. ಘಟಕ ಅನುಮೋದನೆ ಪ್ರತ್ಯೇಕ ನಿರ್ಧಾರ; ಅಧಿಕೃತ ಪರಿಶೀಲನೆ ಆಗಿಲ್ಲ.',
    REJECTED: 'ತಿರಸ್ಕಾರ ಉಳಿಸಲಾಗಿದೆ. ಮಾಲೀಕರು ಕಾರಣ ನೋಡಿ ಬದಲಿ ಸಾಕ್ಷ್ಯ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು.',
    SUSPECTED_FORGERY:
      'ನಕಲಿಯ ಶಂಕೆಯ ನಿರ್ಧಾರ ಉಳಿಸಲಾಗಿದೆ. ಮತ್ತೊಬ್ಬ ಅಡ್ಮಿನ್ ಸ್ವತಂತ್ರ ಪರಿಹಾರ ನೀಡಬೇಕು.',
  },
  restrictions: {
    historical: 'ಇದು ಹಳೆಯ ಸಾಕ್ಷ್ಯ. ಹೊಸ ನಿರ್ಧಾರ ದಾಖಲಿಸುವ ಮೊದಲು ಪ್ರಸ್ತುತ ಬದಲಿ ಸಲ್ಲಿಕೆ ತೆರೆಯಿರಿ.',
    legacy: 'ಈ ಹಳೆಯ ಸಲ್ಲಿಕೆಯಲ್ಲಿ ಸಲ್ಲಿಸಿದವರು ದಾಖಲಾಗಿಲ್ಲ. ಹೊಸ ಅಪ್‌ಲೋಡ್ ಕೇಳಿ.',
    self: 'ಈ ದಾಖಲೆಯನ್ನು ನೀವೇ ಸಲ್ಲಿಸಿದ್ದೀರಿ. ಮತ್ತೊಬ್ಬ ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಬೇಕು.',
    forgery: 'ನೀವು ದಾಖಲಿಸಿದ ನಕಲಿಯ ಶಂಕೆಗೆ ಮತ್ತೊಬ್ಬ ಅಡ್ಮಿನ್ ಪರಿಹಾರ ನೀಡಬೇಕು.',
    unsubmitted: 'ಈ ಸಾಕ್ಷ್ಯ ಈಗ ಪರಿಶೀಲನೆಗಾಗಿ ಸಲ್ಲಿಕೆಯಾಗಿಲ್ಲ. ಪ್ರಸ್ತುತ ಅಪ್‌ಲೋಡ್ ಕೇಳಿ.',
  },
  errors: {
    denied:
      'ಸಿಬ್ಬಂದಿ ಪ್ರವೇಶ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಪರಿಶೀಲನೆಗೂ ಮೊದಲು ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿ ಖಾತೆಯಿಂದ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
    evidenceMissing:
      'ಪ್ರಸ್ತುತ ಸಂಗ್ರಹಿತ ಸಾಕ್ಷ್ಯವನ್ನು ದೃಢೀಕರಿಸಲಾಗದು. ಸಾಕ್ಷ್ಯ ರಿಫ್ರೆಶ್ ಮಾಡಿ ಅಥವಾ ಪ್ರಸ್ತುತ ಅಪ್‌ಲೋಡ್ ಕೇಳಿ; ಕಾಣದ ಸಾಕ್ಷ್ಯ ಅನುಮೋದಿಸಬೇಡಿ.',
    unavailable: 'ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ. ದೋಷ ಕೋಡ್ ನೋಡಿ ಪ್ರಸ್ತುತ ಸಾಕ್ಷ್ಯ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
    failed:
      'ಪರಿಶೀಲನೆ ದೃಢವಾಗಿಲ್ಲ. ದೋಷ ಕೋಡ್ ಮತ್ತು ಪ್ರಸ್ತುತ ಸಾಕ್ಷ್ಯ ನೋಡಿ; ಫಲಿತಾಂಶ ತಿಳಿಯದಿದ್ದರೆ ಅದೇ ಮೂಲ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ.',
    INVALID_REVIEW_RESPONSE:
      'ದಾಖಲೆ ಸೇವೆಯ ಉತ್ತರ ಅಮಾನ್ಯವಾಗಿದೆ. ಪರಿಶೀಲನೆಗೂ ಮೊದಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
    INVALID_REVIEW_CHECKS:
      '1–12 ತಪಾಸಣೆಗಳನ್ನು ಸಾಲಿಗೆ ಒಂದರಂತೆ, ಪ್ರತಿಯೊಂದು 3–160 ಅಕ್ಷರಗಳಲ್ಲಿ ವಿವರಿಸಿ.',
    INVALID_REVIEW_REASON: '5–1000 ಅಕ್ಷರಗಳ ಕಾರಣ ನಮೂದಿಸಿ.',
    INVALID_REVIEW_EXPIRY:
      'ಭಾರತದಲ್ಲಿ ಇಂದು ಅಥವಾ ನಂತರದ ಮಾನ್ಯ ಪರಿಶೀಲನೆಯ ಮುಕ್ತಾಯ ದಿನ ಆರಿಸಿ.',
    REVIEW_OUTLIVES_DOCUMENT: 'ಪರಿಶೀಲನೆಯ ಅವಧಿ ದಾಖಲೆಯ ಮಾನ್ಯತೆಯನ್ನು ಮೀರಬಾರದು.',
    RETRY_STORAGE_REQUIRED:
      'ಪರಿಶೀಲನೆಯ ಮರುಪ್ರಯತ್ನ ದಾಖಲೆ ಓದಲಾಗದು. ಮೊದಲು ಸೆಷನ್ ಸಂಗ್ರಹಣೆ ಸಕ್ರಿಯಗೊಳಿಸಿ.',
    RETRY_RECORD_UNREADABLE:
      'ಪರಿಶೀಲನೆಯ ಮರುಪ್ರಯತ್ನ ದಾಖಲೆ ಓದಲಾಗದು. ಈ ಪುಟ ತೆರೆದಿಟ್ಟು ಸಲ್ಲಿಸುವ ಮೊದಲು ಸಂಗ್ರಹಣೆಯ ಪ್ರವೇಶ ಸರಿಪಡಿಸಿ.',
    EARLIER_DECISION_PENDING:
      'ಹಿಂದಿನ ನಿರ್ಧಾರದ ಫಲಿತಾಂಶ ಪರಿಹಾರವಾಗಿಲ್ಲ. ಮತ್ತೊಂದು ಸಲ್ಲಿಸುವ ಮೊದಲು ಅದೇ ನಿಖರ ನಿರ್ಧಾರ ಮತ್ತೆ ನಮೂದಿಸಿ ಪ್ರಯತ್ನಿಸಿ.',
    RETRY_KEY_UNAVAILABLE:
      'ಸುರಕ್ಷಿತ ಮರುಪ್ರಯತ್ನ ಕೀ ಉಳಿಸಲಾಗದು. ಸಲ್ಲಿಸುವ ಮೊದಲು ಸೆಷನ್ ಸಂಗ್ರಹಣೆ ಸಕ್ರಿಯಗೊಳಿಸಿ.',
    DOCUMENT_CHANGED:
      'ಈ ದಾಖಲೆ ಅಥವಾ ಪರಿಶೀಲನೆಯ ಇತಿಹಾಸ ಬದಲಾಗಿದೆ. ಸಲ್ಲಿಸುವ ಮೊದಲು ಸಾಕ್ಷ್ಯ ರಿಫ್ರೆಶ್ ಮಾಡಿ ಹೊಸ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ.',
    REVIEW_REPLY_UNCONFIRMED: 'ಪರಿಶೀಲನೆಯ ಉತ್ತರ ದೃಢೀಕರಿಸಲಾಗಲಿಲ್ಲ.',
  },
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtAdminDocumentReview: typeof en;
  }
}
export const documentFormResources = defineAppMessages(
  'vtAdminDocumentReview',
  { en, hi, kn },
);
export function isDocumentFormStatus(
  code: string,
): code is keyof typeof en.statuses {
  return Object.hasOwn(en.statuses, code);
}
