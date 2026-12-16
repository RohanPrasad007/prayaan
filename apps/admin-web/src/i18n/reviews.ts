import { defineAppMessages } from '@vt/i18n';
const en = {
  reviewText: 'Review under moderation',
  noComment: 'No written review supplied.',
  ratingRevision: 'Revision {{version}}',
  hideRating: 'Hide public rating',
  restoreRating: 'Publish / restore public rating',
  hideOutcome:
    'Hide removes this rating from public view. The original review and reasoned history remain recorded; shipment, approval and payment outcomes do not change.',
  restoreOutcome:
    'Publish restores this rating to public view. It does not verify the trade or change shipment, approval or payment outcomes.',
  ratingContext:
    'Decision for {{subject}} · {{reference}} · revision {{version}}.',
  manualBoundary:
    'Record only the inspection you performed. This action does not issue a bill, authenticate its issuer or approve the vehicle.',
  business: 'Submitting business',
  applicability: 'Current applicability',
  required: 'Required',
  notApplicable: 'Not applicable',
  notRecorded: 'Not recorded',
  decisionVersions: 'Applicability versions',
  versions: 'Bill {{bill}} · Current {{current}}',
  evidenceHeading: 'Private evidence',
  noHistory: 'No review events recorded.',
  eventDetails: 'Event details and references',
  ownSubmission:
    'You submitted this evidence. A different authorized Admin must review it.',
  notAwaiting:
    'This bill is not awaiting review. Check its recorded status before taking further action.',
  notRequired:
    'The current applicability does not require this bill. Reload and check the shipment decision.',
  changedApplicability:
    'The applicability decision changed. This bill belongs to an earlier version; inspect the current shipment decision.',
  billExpired:
    'The bill validity has expired or is unavailable. It cannot be recorded as current manually reviewed evidence. A rejection remains available under the existing rules.',
  previewRequired:
    'Load and inspect the current private preview before recording a passing review. Reload if access failed or expired.',
  back: 'Back to queue',
  independent: 'Independent staff decision',
  titles: { eway: 'Party e-way evidence', ratings: 'Rating moderation' },
  descriptions: {
    eway: 'Human review of party-supplied evidence, not government verification or bill issuance.',
    ratings:
      'Moderation changes public visibility only; every decision preserves a reasoned revision.',
  },
  loading: 'Loading current record…',
  unavailable: 'Current record unavailable. Reload and try again.',
  reload: 'Reload current record',
  shipment: 'Open shipment workspace',
  expired: 'Private preview expired. Reload before reviewing.',
  history: 'History',
  recordDecision: 'Record a decision',
  decision: 'Decision',
  reason: 'Reason',
  confirmation: 'I confirm this exact decision for this current record.',
  blocked:
    'Decision unavailable: check independent reviewer, current applicability/status, evidence preview and expiry.',
  recovering:
    'Outcome unknown. Retry this unchanged action with its original key; conflicting edits are blocked.',
  storageError: 'Retry storage unavailable. Enable storage before deciding.',
  decisionError:
    'Decision failed. Check the diagnostic code and current evidence; retry the unchanged action if its outcome is unknown.',
  saved:
    'Decision recorded. Reloading current state; no official authenticity or commercial outcome is implied.',
  saving: 'Saving…',
  retry: 'Retry exact decision',
  confirm: 'Confirm decision',
  technical: 'Technical field: {{code}}',
  fields: {
    status: 'Status',
    bill_number: 'Bill number',
    invoice_reference: 'Invoice reference',
    vehicle_number: 'Vehicle number',
    valid_until: 'Valid until',
    subject_name: 'Subject name',
    reviewer_name: 'Reviewer name',
    overall: 'Overall rating',
    version: 'Version',
    comment: 'Comment',
    change_reason: 'Change reason',
    created_at: 'Created at',
    decision: 'Decision',
    note: 'Note',
    actor_user_id: 'Actor ID',
  },
  preview: {
    failed:
      'Private preview unavailable. Reload the current record before reviewing.',
    loading: 'Loading private preview…',
    openPdf: 'Open private PDF preview in a new tab',
    pdfTitle: 'Submitted document PDF',
    pdfHelp:
      'If your browser blocks the embedded PDF, open the private preview above and inspect it before confirming.',
    image: 'Submitted document evidence',
  },
} as const;
const hi = {
  reviewText: 'मॉडरेशन के लिए समीक्षा',
  noComment: 'कोई लिखित समीक्षा नहीं दी गई।',
  ratingRevision: 'संशोधन {{version}}',
  hideRating: 'सार्वजनिक रेटिंग छिपाएँ',
  restoreRating: 'सार्वजनिक रेटिंग प्रकाशित / पुनः दिखाएँ',
  hideOutcome:
    'छिपाने पर यह रेटिंग सार्वजनिक रूप से नहीं दिखेगी। मूल समीक्षा और कारण सहित इतिहास दर्ज रहेंगे; खेप, स्वीकृति और भुगतान के परिणाम नहीं बदलेंगे।',
  restoreOutcome:
    'प्रकाशित करने पर यह रेटिंग फिर सार्वजनिक होगी। इससे व्यापार सत्यापित नहीं होता और खेप, स्वीकृति या भुगतान का परिणाम नहीं बदलता।',
  ratingContext: '{{subject}} · {{reference}} · संशोधन {{version}} के लिए निर्णय।',
  manualBoundary:
    'केवल अपनी की हुई जाँच दर्ज करें। इस कार्रवाई से बिल जारी नहीं होता, जारीकर्ता की प्रामाणिकता सिद्ध नहीं होती और वाहन स्वीकृत नहीं होता।',
  business: 'जमा करने वाला व्यवसाय',
  applicability: 'वर्तमान लागू स्थिति',
  required: 'आवश्यक',
  notApplicable: 'लागू नहीं',
  notRecorded: 'दर्ज नहीं है',
  decisionVersions: 'लागू निर्णय के संस्करण',
  versions: 'बिल {{bill}} · वर्तमान {{current}}',
  evidenceHeading: 'निजी साक्ष्य',
  noHistory: 'कोई समीक्षा घटना दर्ज नहीं है।',
  eventDetails: 'घटना का विवरण और संदर्भ',
  ownSubmission:
    'यह साक्ष्य आपने जमा किया है। कोई दूसरा अधिकृत एडमिन इसकी समीक्षा करे।',
  notAwaiting:
    'यह बिल समीक्षा की प्रतीक्षा में नहीं है। आगे की कार्रवाई से पहले दर्ज स्थिति जाँचें।',
  notRequired:
    'वर्तमान लागू निर्णय में यह बिल आवश्यक नहीं है। फिर लोड करके खेप का निर्णय जाँचें।',
  changedApplicability:
    'लागू निर्णय बदल गया है। यह बिल पुराने संस्करण का है; खेप का वर्तमान निर्णय देखें।',
  billExpired:
    'बिल की वैधता समाप्त है या उपलब्ध नहीं है। इसे वर्तमान मानवीय समीक्षित साक्ष्य नहीं माना जा सकता। मौजूदा नियमों के अनुसार अस्वीकृति उपलब्ध है।',
  previewRequired:
    'सकारात्मक समीक्षा से पहले वर्तमान निजी पूर्वावलोकन लोड करके देखें। पहुँच विफल या समाप्त हो तो फिर लोड करें।',
  back: 'कतार पर लौटें',
  independent: 'स्वतंत्र कर्मचारी निर्णय',
  titles: { eway: 'पक्ष द्वारा दिया गया ई-वे साक्ष्य', ratings: 'रेटिंग का मॉडरेशन' },
  descriptions: {
    eway: 'पक्ष द्वारा दिए साक्ष्य की मानवीय समीक्षा; सरकारी सत्यापन या बिल जारी करना नहीं।',
    ratings:
      'मॉडरेशन से केवल सार्वजनिक दृश्यता बदलती है; हर निर्णय का कारण सहित संशोधन सुरक्षित रहता है।',
  },
  loading: 'वर्तमान रिकॉर्ड लोड हो रहा है…',
  unavailable: 'वर्तमान रिकॉर्ड उपलब्ध नहीं है। फिर से लोड करके प्रयास करें।',
  reload: 'वर्तमान रिकॉर्ड फिर से लाएँ',
  shipment: 'खेप का कार्यक्षेत्र खोलें',
  expired: 'निजी पूर्वावलोकन की समय सीमा समाप्त हो गई। समीक्षा से पहले फिर से लोड करें।',
  history: 'इतिहास',
  recordDecision: 'निर्णय दर्ज करें',
  decision: 'निर्णय',
  reason: 'कारण',
  confirmation: 'मैं इस वर्तमान रिकॉर्ड के लिए इसी सटीक निर्णय की पुष्टि करता/करती हूँ।',
  blocked:
    'निर्णय उपलब्ध नहीं: स्वतंत्र समीक्षक, वर्तमान लागू स्थिति, साक्ष्य पूर्वावलोकन और समाप्ति जाँचें।',
  recovering:
    'परिणाम अज्ञात है। मूल कुंजी से यही कार्रवाई बिना बदले फिर करें; विरोधी संपादन बंद हैं।',
  storageError: 'पुनः प्रयास का संग्रहण उपलब्ध नहीं है। निर्णय से पहले संग्रहण चालू करें।',
  decisionError:
    'निर्णय विफल हुआ। जाँच कोड और वर्तमान साक्ष्य देखें; परिणाम अज्ञात हो तो वही कार्रवाई बिना बदलाव फिर करें।',
  saved:
    'निर्णय दर्ज हुआ। वर्तमान स्थिति फिर से लोड हो रही है; इससे आधिकारिक प्रामाणिकता या व्यावसायिक परिणाम का दावा नहीं होता।',
  saving: 'सहेजा जा रहा है…',
  retry: 'वही सटीक निर्णय फिर करें',
  confirm: 'निर्णय की पुष्टि करें',
  technical: 'तकनीकी फ़ील्ड: {{code}}',
  fields: {
    status: 'स्थिति',
    bill_number: 'बिल संख्या',
    invoice_reference: 'चालान संदर्भ',
    vehicle_number: 'वाहन संख्या',
    valid_until: 'मान्यता की अंतिम तिथि',
    subject_name: 'संबंधित पक्ष का नाम',
    reviewer_name: 'समीक्षक का नाम',
    overall: 'कुल रेटिंग',
    version: 'संस्करण',
    comment: 'टिप्पणी',
    change_reason: 'बदलाव का कारण',
    created_at: 'बनाने का समय',
    decision: 'निर्णय',
    note: 'नोट',
    actor_user_id: 'कार्रवाई करने वाले की ID',
  },
  preview: {
    failed:
      'निजी पूर्वावलोकन उपलब्ध नहीं है। समीक्षा से पहले वर्तमान रिकॉर्ड फिर से लोड करें।',
    loading: 'निजी पूर्वावलोकन लोड हो रहा है…',
    openPdf: 'निजी PDF पूर्वावलोकन नए टैब में खोलें',
    pdfTitle: 'दिए गए दस्तावेज़ की PDF',
    pdfHelp: 'ब्राउज़र में PDF न खुले तो ऊपर निजी पूर्वावलोकन खोलकर पुष्टि से पहले जाँचें।',
    image: 'दिए गए दस्तावेज़ का साक्ष्य',
  },
} as const;
const kn = {
  reviewText: 'ನಿರ್ವಹಣೆಗೆ ಒಳಪಟ್ಟ ವಿಮರ್ಶೆ',
  noComment: 'ಲಿಖಿತ ವಿಮರ್ಶೆ ನೀಡಿಲ್ಲ.',
  ratingRevision: 'ಪರಿಷ್ಕರಣೆ {{version}}',
  hideRating: 'ಸಾರ್ವಜನಿಕ ರೇಟಿಂಗ್ ಮರೆಮಾಡಿ',
  restoreRating: 'ಸಾರ್ವಜನಿಕ ರೇಟಿಂಗ್ ಪ್ರಕಟಿಸಿ / ಮರುಸ್ಥಾಪಿಸಿ',
  hideOutcome:
    'ಮರೆಮಾಡಿದಾಗ ಈ ರೇಟಿಂಗ್ ಸಾರ್ವಜನಿಕವಾಗಿ ಕಾಣುವುದಿಲ್ಲ. ಮೂಲ ವಿಮರ್ಶೆ ಮತ್ತು ಕಾರಣಸಹಿತ ಇತಿಹಾಸ ಉಳಿಯುತ್ತವೆ; ಸರಕು, ಅನುಮೋದನೆ ಮತ್ತು ಪಾವತಿ ಫಲಿತಾಂಶಗಳು ಬದಲಾಗುವುದಿಲ್ಲ.',
  restoreOutcome:
    'ಪ್ರಕಟಿಸಿದಾಗ ಈ ರೇಟಿಂಗ್ ಮತ್ತೆ ಸಾರ್ವಜನಿಕವಾಗಿ ಕಾಣುತ್ತದೆ. ಇದು ವ್ಯಾಪಾರವನ್ನು ಪರಿಶೀಲಿಸುವುದಿಲ್ಲ ಅಥವಾ ಸರಕು, ಅನುಮೋದನೆ, ಪಾವತಿ ಫಲಿತಾಂಶ ಬದಲಿಸುವುದಿಲ್ಲ.',
  ratingContext: '{{subject}} · {{reference}} · ಪರಿಷ್ಕರಣೆ {{version}} ಗಾಗಿ ನಿರ್ಧಾರ.',
  manualBoundary:
    'ನೀವು ಮಾಡಿದ ಪರಿಶೀಲನೆಯನ್ನು ಮಾತ್ರ ದಾಖಲಿಸಿ. ಈ ಕ್ರಿಯೆಯು ಬಿಲ್ ನೀಡುವುದಿಲ್ಲ, ನೀಡಿದವರ ಪ್ರಾಮಾಣಿಕತೆ ದೃಢಪಡಿಸುವುದಿಲ್ಲ ಅಥವಾ ವಾಹನ ಅನುಮೋದಿಸುವುದಿಲ್ಲ.',
  business: 'ಸಲ್ಲಿಸಿದ ವ್ಯಾಪಾರ',
  applicability: 'ಪ್ರಸ್ತುತ ಅನ್ವಯಿಸುವಿಕೆ',
  required: 'ಅಗತ್ಯವಿದೆ',
  notApplicable: 'ಅನ್ವಯಿಸುವುದಿಲ್ಲ',
  notRecorded: 'ದಾಖಲಾಗಿಲ್ಲ',
  decisionVersions: 'ಅನ್ವಯಿಸುವಿಕೆಯ ಆವೃತ್ತಿಗಳು',
  versions: 'ಬಿಲ್ {{bill}} · ಪ್ರಸ್ತುತ {{current}}',
  evidenceHeading: 'ಖಾಸಗಿ ಸಾಕ್ಷ್ಯ',
  noHistory: 'ಪರಿಶೀಲನಾ ಘಟನೆಗಳು ದಾಖಲಾಗಿಲ್ಲ.',
  eventDetails: 'ಘಟನೆಯ ವಿವರಗಳು ಮತ್ತು ಉಲ್ಲೇಖಗಳು',
  ownSubmission: 'ಈ ಸಾಕ್ಷ್ಯವನ್ನು ನೀವೇ ಸಲ್ಲಿಸಿದ್ದೀರಿ. ಬೇರೆ ಅಧಿಕೃತ ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಬೇಕು.',
  notAwaiting: 'ಈ ಬಿಲ್ ಪರಿಶೀಲನೆಗಾಗಿ ಕಾಯುತ್ತಿಲ್ಲ. ಮುಂದಿನ ಕ್ರಮಕ್ಕೂ ಮೊದಲು ದಾಖಲಾದ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ.',
  notRequired:
    'ಪ್ರಸ್ತುತ ಅನ್ವಯಿಸುವಿಕೆಯ ನಿರ್ಧಾರಕ್ಕೆ ಈ ಬಿಲ್ ಅಗತ್ಯವಿಲ್ಲ. ಮರುಲೋಡ್ ಮಾಡಿ ಸರಕಿನ ನಿರ್ಧಾರ ಪರಿಶೀಲಿಸಿ.',
  changedApplicability:
    'ಅನ್ವಯಿಸುವಿಕೆಯ ನಿರ್ಧಾರ ಬದಲಾಗಿದೆ. ಈ ಬಿಲ್ ಹಿಂದಿನ ಆವೃತ್ತಿಗೆ ಸೇರಿದೆ; ಪ್ರಸ್ತುತ ಸರಕಿನ ನಿರ್ಧಾರ ಪರಿಶೀಲಿಸಿ.',
  billExpired:
    'ಬಿಲ್ ಮಾನ್ಯತೆ ಮುಗಿದಿದೆ ಅಥವಾ ಲಭ್ಯವಿಲ್ಲ. ಇದನ್ನು ಪ್ರಸ್ತುತ ಮಾನವ ಪರಿಶೀಲಿತ ಸಾಕ್ಷ್ಯವಾಗಿ ದಾಖಲಿಸಲಾಗದು. ಪ್ರಸ್ತುತ ನಿಯಮಗಳ ಅಡಿಯಲ್ಲಿ ತಿರಸ್ಕಾರ ಲಭ್ಯವಿದೆ.',
  previewRequired:
    'ಸಕಾರಾತ್ಮಕ ಪರಿಶೀಲನೆ ದಾಖಲಿಸುವ ಮೊದಲು ಪ್ರಸ್ತುತ ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆ ಲೋಡ್ ಮಾಡಿ ಪರಿಶೀಲಿಸಿ. ಪ್ರವೇಶ ವಿಫಲವಾದರೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದರೆ ಮರುಲೋಡ್ ಮಾಡಿ.',
  back: 'ಸರದಿಗೆ ಹಿಂತಿರುಗಿ',
  independent: 'ಸ್ವತಂತ್ರ ಸಿಬ್ಬಂದಿ ನಿರ್ಧಾರ',
  titles: { eway: 'ಪಕ್ಷ ಒದಗಿಸಿದ ಇ-ವೇ ಸಾಕ್ಷ್ಯ', ratings: 'ರೇಟಿಂಗ್ ನಿರ್ವಹಣೆ' },
  descriptions: {
    eway: 'ಪಕ್ಷ ಒದಗಿಸಿದ ಸಾಕ್ಷ್ಯದ ಮಾನವ ಪರಿಶೀಲನೆ; ಸರ್ಕಾರಿ ಪರಿಶೀಲನೆ ಅಥವಾ ಬಿಲ್ ನೀಡುವಿಕೆ ಅಲ್ಲ.',
    ratings:
      'ನಿರ್ವಹಣೆಯು ಸಾರ್ವಜನಿಕ ಗೋಚರತೆಯನ್ನು ಮಾತ್ರ ಬದಲಿಸುತ್ತದೆ; ಪ್ರತಿಯೊಂದು ನಿರ್ಧಾರದ ಕಾರಣಸಹಿತ ಪರಿಷ್ಕರಣೆ ಉಳಿಯುತ್ತದೆ.',
  },
  loading: 'ಪ್ರಸ್ತುತ ದಾಖಲೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  unavailable: 'ಪ್ರಸ್ತುತ ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ. ಮರುಲೋಡ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  reload: 'ಪ್ರಸ್ತುತ ದಾಖಲೆ ಮತ್ತೆ ಪಡೆಯಿರಿ',
  shipment: 'ಸರಕು ರವಾನೆ ಕಾರ್ಯಕ್ಷೇತ್ರ ತೆರೆಯಿರಿ',
  expired: 'ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆಯ ಅವಧಿ ಮುಗಿದಿದೆ. ಪರಿಶೀಲನೆಯ ಮೊದಲು ಮರುಲೋಡ್ ಮಾಡಿ.',
  history: 'ಇತಿಹಾಸ',
  recordDecision: 'ನಿರ್ಧಾರ ದಾಖಲಿಸಿ',
  decision: 'ನಿರ್ಧಾರ',
  reason: 'ಕಾರಣ',
  confirmation: 'ಈ ಪ್ರಸ್ತುತ ದಾಖಲೆಗೆ ಇದೇ ನಿಖರ ನಿರ್ಧಾರವನ್ನು ದೃಢೀಕರಿಸುತ್ತೇನೆ.',
  blocked:
    'ನಿರ್ಧಾರ ಲಭ್ಯವಿಲ್ಲ: ಸ್ವತಂತ್ರ ಪರಿಶೀಲಕರು, ಪ್ರಸ್ತುತ ಅನ್ವಯಿಸುವ ಸ್ಥಿತಿ, ಸಾಕ್ಷ್ಯದ ಪೂರ್ವವೀಕ್ಷಣೆ ಮತ್ತು ಅವಧಿ ಪರಿಶೀಲಿಸಿ.',
  recovering:
    'ಫಲಿತಾಂಶ ತಿಳಿದಿಲ್ಲ. ಮೂಲ ಕೀ ಬಳಸಿ ಇದೇ ಕ್ರಿಯೆಯನ್ನು ಬದಲಿಸದೆ ಮತ್ತೆ ಮಾಡಿ; ವಿರೋಧಿ ಸಂಪಾದನೆಗಳನ್ನು ತಡೆಯಲಾಗಿದೆ.',
  storageError: 'ಮರುಪ್ರಯತ್ನದ ಸಂಗ್ರಹಣೆ ಲಭ್ಯವಿಲ್ಲ. ನಿರ್ಧಾರಕ್ಕೂ ಮೊದಲು ಸಂಗ್ರಹಣೆಯನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.',
  decisionError:
    'ನಿರ್ಧಾರ ವಿಫಲವಾಗಿದೆ. ದೋಷ ಕೋಡ್ ಮತ್ತು ಪ್ರಸ್ತುತ ಸಾಕ್ಷ್ಯ ನೋಡಿ; ಫಲಿತಾಂಶ ತಿಳಿಯದಿದ್ದರೆ ಅದೇ ಕ್ರಿಯೆಯನ್ನು ಬದಲಿಸದೆ ಮತ್ತೆ ಮಾಡಿ.',
  saved:
    'ನಿರ್ಧಾರ ದಾಖಲಾಗಿದೆ. ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ ಮರುಲೋಡ್ ಆಗುತ್ತಿದೆ; ಇದರಿಂದ ಅಧಿಕೃತ ಪ್ರಾಮಾಣಿಕತೆ ಅಥವಾ ವಾಣಿಜ್ಯ ಫಲಿತಾಂಶದ ದಾವೆ ಇಲ್ಲ.',
  saving: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
  retry: 'ಅದೇ ನಿಖರ ನಿರ್ಧಾರ ಮತ್ತೆ ಮಾಡಿ',
  confirm: 'ನಿರ್ಧಾರ ದೃಢೀಕರಿಸಿ',
  technical: 'ತಾಂತ್ರಿಕ ಕ್ಷೇತ್ರ: {{code}}',
  fields: {
    status: 'ಸ್ಥಿತಿ',
    bill_number: 'ಬಿಲ್ ಸಂಖ್ಯೆ',
    invoice_reference: 'ಇನ್‌ವಾಯ್ಸ್ ಉಲ್ಲೇಖ',
    vehicle_number: 'ವಾಹನ ಸಂಖ್ಯೆ',
    valid_until: 'ಮಾನ್ಯತೆಯ ಕೊನೆಯ ದಿನ',
    subject_name: 'ಸಂಬಂಧಿತ ಪಕ್ಷದ ಹೆಸರು',
    reviewer_name: 'ಪರಿಶೀಲಕರ ಹೆಸರು',
    overall: 'ಒಟ್ಟಾರೆ ರೇಟಿಂಗ್',
    version: 'ಆವೃತ್ತಿ',
    comment: 'ಅಭಿಪ್ರಾಯ',
    change_reason: 'ಬದಲಾವಣೆಯ ಕಾರಣ',
    created_at: 'ರಚಿಸಿದ ಸಮಯ',
    decision: 'ನಿರ್ಧಾರ',
    note: 'ಟಿಪ್ಪಣಿ',
    actor_user_id: 'ಕ್ರಿಯೆ ಮಾಡಿದವರ ID',
  },
  preview: {
    failed: 'ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆ ಲಭ್ಯವಿಲ್ಲ. ಪರಿಶೀಲನೆಯ ಮೊದಲು ಪ್ರಸ್ತುತ ದಾಖಲೆಯನ್ನು ಮರುಲೋಡ್ ಮಾಡಿ.',
    loading: 'ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
    openPdf: 'ಖಾಸಗಿ PDF ಪೂರ್ವವೀಕ್ಷಣೆಯನ್ನು ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ',
    pdfTitle: 'ಸಲ್ಲಿಸಿದ ದಾಖಲೆಯ PDF',
    pdfHelp:
      'ಬ್ರೌಸರ್‌ನಲ್ಲಿ PDF ತೆರೆಯದಿದ್ದರೆ ಮೇಲಿನ ಖಾಸಗಿ ಪೂರ್ವವೀಕ್ಷಣೆಯನ್ನು ತೆರೆಯಿರಿ ಮತ್ತು ದೃಢೀಕರಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ.',
    image: 'ಸಲ್ಲಿಸಿದ ದಾಖಲೆಯ ಸಾಕ್ಷ್ಯ',
  },
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtAdminReviews: typeof en;
  }
}
export const reviewResources = defineAppMessages('vtAdminReviews', {
  en,
  hi,
  kn,
});
export function isReviewField(key: string): key is keyof typeof en.fields {
  return Object.hasOwn(en.fields, key);
}
