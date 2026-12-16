import { defineAppMessages } from '@vt/i18n';
const en = {
  operationsReadOnly:
    'Read-only work status. Refresh or inspect the affected record; this screen does not retry or requeue work.',
  workSnapshot_one:
    '{{total}} record on this page · Source observation: {{time}}. This is not a total backlog or a health guarantee.',
  workSnapshot_other:
    '{{total}} records on this page · Source observation: {{time}}. This is not a total backlog or a health guarantee.',
  observedUnavailable: 'Time unavailable',
  jobItem: 'Integration job',
  outboxItem: 'Outbox event',
  eventKind: 'Event type',
  metadataUnavailable: 'Metadata unavailable',
  workDetails: 'Technical work references',
  noAffectedLink: 'No supported affected-record link was supplied.',
  deadLetterHelp:
    'Dead-lettering is recorded for this outbox event. This view provides no requeue action and does not confirm delivery.',
  processedHelp:
    'Processing is recorded. This does not by itself confirm external delivery or a customer outcome.',
  pendingWorkHelp:
    'Work is pending, waiting for retry or running. It is not recorded as completed; refresh to inspect the next observation.',
  unavailableWorkHelp:
    'The work reports an unavailable integration. Inspect its diagnostic and related record; no successful delivery is implied.',
  failedWorkHelp:
    'The work reports failure. Inspect the diagnostic and affected record before using an authorized recovery procedure.',
  unknownWorkHelp:
    'The observed state is not recognized. Inspect recorded metadata before acting; completion is not assumed.',
  deskCounts:
    'Queue totals and checked-at times are not available here. Open a queue to load current records; this page does not mean the backlog is empty.',
  deskPrimary: 'Start with identity and vehicle approval',
  entityPurpose:
    'Review Driver KYC and vehicle documents in one workspace, then make a separate final decision on the Driver or vehicle.',
  entityFirst:
    '1. Inspect the current documents and record each document decision.',
  entityFinal:
    '2. Check remaining blockers and explicitly approve or reject the subject.',
  entityBoundary:
    'A document approval alone does not approve the Driver or vehicle.',
  openEntity: 'Open Driver and vehicle queue',
  otherReviews: 'Other review workflows',
  ewayPurpose: 'Party-supplied e-way evidence',
  ewayBoundary:
    'A manual evidence decision does not issue a government bill or grant vehicle approval.',
  ratingPurpose: 'Public rating visibility',
  ratingBoundary:
    'Moderation changes visibility, with a reason and revision history. It does not edit the underlying trade outcome.',
  reviewGuidance: 'Before recording a decision',
  independenceHelp:
    'Do not review evidence you submitted. One independent Admin may review the documents and make the final subject decision.',
  returnHelp:
    'Use Back to queue from a detail to retain its supported filters and page. Changing a queue filter starts at the first page.',
  decisionHelp:
    'Open the current record, inspect its evidence and blockers, then confirm the exact decision. This landing page changes no record.',
  desk: 'Review Desk',
  independent: 'Independent review',
  deskHelp:
    'Driver and vehicle documents and final approval share one workspace. Party e-way evidence and ratings remain separate workflows.',
  driverVehicle: 'Driver KYC and vehicle reviews',
  workspace: 'Admin workspace',
  titles: {
    eway: 'Party e-way review',
    ratings: 'Rating moderation',
    operations: 'Operations work queue',
    records: 'Operational records',
  },
  descriptions: {
    eway: 'Review party-supplied evidence manually. VT does not issue or officially authenticate government bills.',
    ratings: 'Versioned moderation with reasons and private revision history.',
    operations:
      'Bounded job/outbox metadata only. No raw provider payloads, bulk retries or fabricated delivery guarantees.',
    records:
      'Search human references or business names, then follow linked business, order, cargo and trip context.',
  },
  recordType: 'Record type',
  search: 'Reference or business name',
  searchHint: 'At least two characters',
  status: 'Status',
  workType: 'Work type',
  refresh: 'Refresh queue',
  unavailable:
    'Queue unavailable. Refresh and try again. Previous-scope results are hidden.',
  loading: 'Loading current queue…',
  searchEmpty: 'Enter a reference or business name to search.',
  empty: 'No records match these filters.',
  workItem: 'Work item',
  affected: 'Open affected record',
  previous: 'Previous page',
  next: 'Next page',
  yes: 'Yes',
  no: 'No',
  technicalField: 'Technical field: {{code}}',
  unknownStatus: 'Status code: {{code}}',
  types: {
    business: 'business',
    order: 'order',
    consignment: 'consignment',
    trip: 'trip',
    JOBS: 'Integration jobs',
    OUTBOX: 'Outbox events',
  },
  states: {
    NEEDS_REVIEW: 'NEEDS REVIEW',
    REJECTED: 'REJECTED',
    EXPIRED: 'EXPIRED',
    ALL: 'ALL',
    PUBLISHED: 'PUBLISHED',
    HIDDEN: 'HIDDEN',
    FAILED: 'FAILED',
    PENDING: 'PENDING',
    PROCESSED: 'PROCESSED',
    UNAVAILABLE: 'UNAVAILABLE',
    RETRY_WAIT: 'RETRY WAIT',
    RUNNING: 'RUNNING',
    PARTY_SUPPLIED: 'PARTY SUPPLIED',
    MANUALLY_REVIEWED: 'MANUALLY REVIEWED',
    UPLOAD_PENDING: 'UPLOAD PENDING',
    SUPERSEDED: 'SUPERSEDED',
    ACTIVE: 'ACTIVE',
    PLACED: 'PLACED',
    DELIVERED: 'DELIVERED',
    CANCELLED: 'CANCELLED',
  },
  fields: {
    consignment_id: 'Consignment ID',
    consignment_ref: 'Consignment reference',
    business_name: 'Business name',
    bill_number: 'Bill number',
    valid_until: 'Valid until',
    created_at: 'Created at',
    current_decision: 'Current decision',
    overall: 'Overall rating',
    version: 'Version',
    reviewer_name: 'Reviewer name',
    subject_name: 'Subject name',
    related_resource_type: 'Related resource type',
    related_resource_id: 'Related resource ID',
    attempts: 'Attempts',
    last_error_code: 'Last error code',
    updated_at: 'Updated at',
    kind: 'Kind',
    aggregate_id: 'Aggregate ID',
    available_at: 'Available at',
    processed_at: 'Processed at',
    dead_lettered_at: 'Dead lettered at',
    public_ref: 'Public reference',
    label: 'Label',
  },
} as const;
const hi = {
  operationsReadOnly:
    'केवल कार्य स्थिति देखें। फिर लोड करें या संबंधित रिकॉर्ड देखें; इस स्क्रीन से कार्य दोबारा नहीं चलाया या कतार में नहीं डाला जाता।',
  workSnapshot_one:
    'इस पृष्ठ पर {{total}} रिकॉर्ड · स्रोत निरीक्षण: {{time}}। यह पूरी कतार की संख्या या स्वस्थ होने की गारंटी नहीं है।',
  workSnapshot_other:
    'इस पृष्ठ पर {{total}} रिकॉर्ड · स्रोत निरीक्षण: {{time}}। यह पूरी कतार की संख्या या स्वस्थ होने की गारंटी नहीं है।',
  observedUnavailable: 'समय उपलब्ध नहीं है',
  jobItem: 'इंटीग्रेशन कार्य',
  outboxItem: 'आउटबॉक्स घटना',
  eventKind: 'घटना का प्रकार',
  metadataUnavailable: 'मेटाडेटा उपलब्ध नहीं है',
  workDetails: 'कार्य के तकनीकी संदर्भ',
  noAffectedLink: 'संबंधित रिकॉर्ड का समर्थित लिंक नहीं दिया गया।',
  deadLetterHelp:
    'इस आउटबॉक्स घटना का डेड-लेटर दर्ज है। यहाँ से फिर कतार में डालने की कार्रवाई नहीं है और डिलीवरी की पुष्टि नहीं होती।',
  processedHelp:
    'प्रसंस्करण दर्ज है। केवल इससे बाहरी डिलीवरी या ग्राहक के परिणाम की पुष्टि नहीं होती।',
  pendingWorkHelp:
    'कार्य लंबित है, पुनः प्रयास की प्रतीक्षा में है या चल रहा है। इसे पूरा दर्ज नहीं किया गया; अगला निरीक्षण देखने के लिए फिर लोड करें।',
  unavailableWorkHelp:
    'कार्य में इंटीग्रेशन उपलब्ध न होने की स्थिति दर्ज है। जाँच कोड और संबंधित रिकॉर्ड देखें; सफल डिलीवरी नहीं मानी गई है।',
  failedWorkHelp:
    'कार्य विफल दर्ज है। अधिकृत सुधार प्रक्रिया से पहले जाँच कोड और संबंधित रिकॉर्ड देखें।',
  unknownWorkHelp:
    'दर्ज स्थिति पहचानी नहीं गई है। कार्रवाई से पहले मेटाडेटा देखें; काम पूरा नहीं माना गया है।',
  deskCounts:
    'यहाँ सूची की कुल संख्या और जाँच का समय उपलब्ध नहीं है। मौजूदा रिकॉर्ड के लिए सूची खोलें; इस पेज का अर्थ खाली लंबित सूची नहीं है।',
  deskPrimary: 'पहचान और वाहन स्वीकृति से शुरू करें',
  entityPurpose:
    'एक कार्यक्षेत्र में Driver KYC और वाहन दस्तावेज़ जाँचें, फिर Driver या वाहन पर अलग अंतिम निर्णय लें।',
  entityFirst: '1. मौजूदा दस्तावेज़ जाँचें और हर दस्तावेज़ का निर्णय दर्ज करें।',
  entityFinal:
    '2. बाकी बाधाएँ जाँचें और व्यक्ति या वाहन को स्पष्ट रूप से स्वीकृत या अस्वीकृत करें।',
  entityBoundary: 'केवल दस्तावेज़ की स्वीकृति से Driver या वाहन स्वीकृत नहीं होता।',
  openEntity: 'Driver और वाहन की सूची खोलें',
  otherReviews: 'अन्य समीक्षा प्रक्रियाएँ',
  ewayPurpose: 'पक्ष द्वारा दिया गया इ-वे साक्ष्य',
  ewayBoundary:
    'मैन्युअल साक्ष्य निर्णय से सरकारी बिल जारी नहीं होता या वाहन स्वीकृत नहीं होता।',
  ratingPurpose: 'सार्वजनिक रेटिंग की दृश्यता',
  ratingBoundary:
    'मॉडरेशन कारण और संशोधन इतिहास के साथ दृश्यता बदलता है। मूल व्यापार परिणाम नहीं बदलता।',
  reviewGuidance: 'निर्णय दर्ज करने से पहले',
  independenceHelp:
    'अपने जमा किए साक्ष्य की समीक्षा न करें। एक स्वतंत्र Admin दस्तावेज़ जाँचकर अंतिम व्यक्ति या वाहन निर्णय ले सकता है।',
  returnHelp:
    'समर्थित फ़िल्टर और पेज बनाए रखने के लिए विवरण से सूची पर वापस जाएँ। फ़िल्टर बदलने से पहला पेज खुलता है।',
  decisionHelp:
    'मौजूदा रिकॉर्ड खोलें, साक्ष्य और बाधाएँ जाँचें, फिर ठीक उसी निर्णय की पुष्टि करें। यह मुख्य पेज कोई रिकॉर्ड नहीं बदलता।',
  desk: 'समीक्षा केंद्र',
  independent: 'स्वतंत्र समीक्षा',
  deskHelp:
    'ड्राइवर और वाहन के दस्तावेज़ तथा अंतिम स्वीकृति एक ही कार्यक्षेत्र में हैं। पक्ष द्वारा दिए गए ई-वे साक्ष्य और रेटिंग की प्रक्रियाएँ अलग हैं।',
  driverVehicle: 'ड्राइवर KYC और वाहन समीक्षा',
  workspace: 'एडमिन कार्यक्षेत्र',
  titles: {
    eway: 'पक्ष के ई-वे साक्ष्य की समीक्षा',
    ratings: 'रेटिंग मॉडरेशन',
    operations: 'संचालन कार्य सूची',
    records: 'संचालन रिकॉर्ड',
  },
  descriptions: {
    eway: 'पक्ष द्वारा दिए गए साक्ष्य की मैनुअल समीक्षा करें। VT सरकारी बिल जारी नहीं करता और न ही उनका आधिकारिक सत्यापन करता है।',
    ratings: 'कारणों और निजी संशोधन इतिहास के साथ संस्करण-आधारित मॉडरेशन।',
    operations:
      'केवल सीमित जॉब/आउटबॉक्स मेटाडेटा। मूल प्रदाता पेलोड, सामूहिक पुनः प्रयास या काल्पनिक डिलीवरी गारंटी उपलब्ध नहीं हैं।',
    records: 'संदर्भ या व्यवसाय का नाम खोजें, फिर जुड़े व्यवसाय, ऑर्डर, माल और यात्रा देखें।',
  },
  recordType: 'रिकॉर्ड का प्रकार',
  search: 'संदर्भ या व्यवसाय का नाम',
  searchHint: 'कम से कम दो अक्षर',
  status: 'स्थिति',
  workType: 'कार्य का प्रकार',
  refresh: 'सूची फिर से लोड करें',
  unavailable:
    'सूची उपलब्ध नहीं है। फिर से लोड करके कोशिश करें। पिछले दायरे के परिणाम छिपाए गए हैं।',
  loading: 'मौजूदा सूची लोड हो रही है…',
  searchEmpty: 'खोजने के लिए संदर्भ या व्यवसाय का नाम दर्ज करें।',
  empty: 'इन फ़िल्टर से कोई रिकॉर्ड नहीं मिला।',
  workItem: 'कार्य',
  affected: 'संबंधित रिकॉर्ड खोलें',
  previous: 'पिछला पेज',
  next: 'अगला पेज',
  yes: 'हाँ',
  no: 'नहीं',
  technicalField: 'तकनीकी फ़ील्ड: {{code}}',
  unknownStatus: 'स्थिति कोड: {{code}}',
  types: {
    business: 'व्यवसाय',
    order: 'ऑर्डर',
    consignment: 'खेप',
    trip: 'यात्रा',
    JOBS: 'इंटीग्रेशन कार्य',
    OUTBOX: 'आउटबॉक्स घटनाएँ',
  },
  states: {
    NEEDS_REVIEW: 'समीक्षा आवश्यक',
    REJECTED: 'अस्वीकृत',
    EXPIRED: 'समय सीमा समाप्त',
    ALL: 'सभी',
    PUBLISHED: 'प्रकाशित',
    HIDDEN: 'छिपा हुआ',
    FAILED: 'विफल',
    PENDING: 'लंबित',
    PROCESSED: 'संसाधित',
    UNAVAILABLE: 'उपलब्ध नहीं',
    RETRY_WAIT: 'पुनः प्रयास की प्रतीक्षा',
    RUNNING: 'चल रहा है',
    PARTY_SUPPLIED: 'पक्ष द्वारा दिया गया',
    MANUALLY_REVIEWED: 'मैनुअल समीक्षा की गई',
    UPLOAD_PENDING: 'अपलोड लंबित',
    SUPERSEDED: 'नए संस्करण से बदला गया',
    ACTIVE: 'सक्रिय',
    PLACED: 'ऑर्डर दर्ज',
    DELIVERED: 'डिलीवरी हुई',
    CANCELLED: 'रद्द',
  },
  fields: {
    consignment_id: 'खेप ID',
    consignment_ref: 'खेप संदर्भ',
    business_name: 'व्यवसाय का नाम',
    bill_number: 'बिल नंबर',
    valid_until: 'वैधता की अंतिम तिथि',
    created_at: 'बनाने का समय',
    current_decision: 'वर्तमान निर्णय',
    overall: 'समग्र रेटिंग',
    version: 'संस्करण',
    reviewer_name: 'समीक्षक का नाम',
    subject_name: 'संबंधित पक्ष का नाम',
    related_resource_type: 'संबंधित संसाधन का प्रकार',
    related_resource_id: 'संबंधित संसाधन ID',
    attempts: 'प्रयास',
    last_error_code: 'पिछला त्रुटि कोड',
    updated_at: 'अपडेट का समय',
    kind: 'प्रकार',
    aggregate_id: 'एग्रीगेट ID',
    available_at: 'उपलब्ध होने का समय',
    processed_at: 'संसाधित होने का समय',
    dead_lettered_at: 'अंतिम विफलता का समय',
    public_ref: 'सार्वजनिक संदर्भ',
    label: 'लेबल',
  },
} as const;
const kn = {
  operationsReadOnly:
    'ಕೆಲಸದ ಸ್ಥಿತಿ ವೀಕ್ಷಣೆ ಮಾತ್ರ. ಮರುಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಸಂಬಂಧಿತ ದಾಖಲೆ ನೋಡಿ; ಈ ಪರದೆ ಕೆಲಸವನ್ನು ಮರುಪ್ರಯತ್ನಿಸುವುದಿಲ್ಲ ಅಥವಾ ಸರದಿಗೆ ಮತ್ತೆ ಸೇರಿಸುವುದಿಲ್ಲ.',
  workSnapshot_one:
    'ಈ ಪುಟದಲ್ಲಿ {{total}} ದಾಖಲೆ · ಮೂಲ ಅವಲೋಕನ: {{time}}. ಇದು ಸಂಪೂರ್ಣ ಬಾಕಿ ಕೆಲಸದ ಸಂಖ್ಯೆ ಅಥವಾ ಆರೋಗ್ಯದ ಭರವಸೆ ಅಲ್ಲ.',
  workSnapshot_other:
    'ಈ ಪುಟದಲ್ಲಿ {{total}} ದಾಖಲೆಗಳು · ಮೂಲ ಅವಲೋಕನ: {{time}}. ಇದು ಸಂಪೂರ್ಣ ಬಾಕಿ ಕೆಲಸದ ಸಂಖ್ಯೆ ಅಥವಾ ಆರೋಗ್ಯದ ಭರವಸೆ ಅಲ್ಲ.',
  observedUnavailable: 'ಸಮಯ ಲಭ್ಯವಿಲ್ಲ',
  jobItem: 'ಸಂಯೋಜನಾ ಕೆಲಸ',
  outboxItem: 'ಔಟ್‌ಬಾಕ್ಸ್ ಘಟನೆ',
  eventKind: 'ಘಟನೆಯ ಪ್ರಕಾರ',
  metadataUnavailable: 'ಮೆಟಾಡೇಟಾ ಲಭ್ಯವಿಲ್ಲ',
  workDetails: 'ಕೆಲಸದ ತಾಂತ್ರಿಕ ಉಲ್ಲೇಖಗಳು',
  noAffectedLink: 'ಬೆಂಬಲಿತ ಸಂಬಂಧಿತ ದಾಖಲೆ ಲಿಂಕ್ ಒದಗಿಸಿಲ್ಲ.',
  deadLetterHelp:
    'ಈ ಔಟ್‌ಬಾಕ್ಸ್ ಘಟನೆಯ ಡೆಡ್-ಲೆಟರ್ ಸ್ಥಿತಿ ದಾಖಲಾಗಿದೆ. ಇಲ್ಲಿ ಮರುಸರದಿ ಕ್ರಿಯೆಯಿಲ್ಲ ಮತ್ತು ವಿತರಣೆಯನ್ನು ದೃಢಪಡಿಸುವುದಿಲ್ಲ.',
  processedHelp:
    'ಪ್ರಕ್ರಿಯೆ ದಾಖಲಾಗಿದೆ. ಇದೊಂದರಿಂದ ಹೊರಗಿನ ವಿತರಣೆ ಅಥವಾ ಗ್ರಾಹಕ ಫಲಿತಾಂಶ ದೃಢವಾಗುವುದಿಲ್ಲ.',
  pendingWorkHelp:
    'ಕೆಲಸ ಬಾಕಿಯಿದೆ, ಮರುಪ್ರಯತ್ನಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ ಅಥವಾ ನಡೆಯುತ್ತಿದೆ. ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ದಾಖಲಾಗಿಲ್ಲ; ಮುಂದಿನ ಅವಲೋಕನಕ್ಕಾಗಿ ಮರುಲೋಡ್ ಮಾಡಿ.',
  unavailableWorkHelp:
    'ಕೆಲಸವು ಲಭ್ಯವಿಲ್ಲದ ಸಂಯೋಜನೆಯನ್ನು ವರದಿ ಮಾಡಿದೆ. ದೋಷ ಸೂಚನೆ ಮತ್ತು ಸಂಬಂಧಿತ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ; ಯಶಸ್ವಿ ವಿತರಣೆ ಎಂದು ಊಹಿಸಿಲ್ಲ.',
  failedWorkHelp:
    'ಕೆಲಸದ ವಿಫಲತೆ ದಾಖಲಾಗಿದೆ. ಅಧಿಕೃತ ಚೇತರಿಕೆ ಕ್ರಮಕ್ಕೂ ಮೊದಲು ದೋಷ ಸೂಚನೆ ಮತ್ತು ಸಂಬಂಧಿತ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ.',
  unknownWorkHelp:
    'ದಾಖಲಾದ ಸ್ಥಿತಿ ಗುರುತಿಸಲ್ಪಟ್ಟಿಲ್ಲ. ಕ್ರಮಕ್ಕೂ ಮೊದಲು ಮೆಟಾಡೇಟಾ ಪರಿಶೀಲಿಸಿ; ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂದು ಊಹಿಸಿಲ್ಲ.',
  deskCounts:
    'ಇಲ್ಲಿ ಪಟ್ಟಿಯ ಒಟ್ಟು ಎಣಿಕೆ ಮತ್ತು ಪರಿಶೀಲಿಸಿದ ಸಮಯ ಲಭ್ಯವಿಲ್ಲ. ಪ್ರಸ್ತುತ ದಾಖಲೆಗಳಿಗೆ ಪಟ್ಟಿ ತೆರೆಯಿರಿ; ಈ ಪುಟ ಬಾಕಿ ಕೆಲಸವಿಲ್ಲ ಎಂದು ಹೇಳುವುದಿಲ್ಲ.',
  deskPrimary: 'ಗುರುತು ಮತ್ತು ವಾಹನ ಅನುಮೋದನೆಯಿಂದ ಪ್ರಾರಂಭಿಸಿ',
  entityPurpose:
    'ಒಂದೇ ಕಾರ್ಯಕ್ಷೇತ್ರದಲ್ಲಿ ಚಾಲಕ KYC ಮತ್ತು ವಾಹನ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ, ನಂತರ ಚಾಲಕ ಅಥವಾ ವಾಹನದ ಬಗ್ಗೆ ಪ್ರತ್ಯೇಕ ಅಂತಿಮ ನಿರ್ಧಾರ ಮಾಡಿ.',
  entityFirst: '1. ಪ್ರಸ್ತುತ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಪ್ರತಿ ದಾಖಲೆಯ ನಿರ್ಧಾರ ದಾಖಲಿಸಿ.',
  entityFinal:
    '2. ಉಳಿದ ಅಡ್ಡಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಚಾಲಕ ಅಥವಾ ವಾಹನವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಅನುಮೋದಿಸಿ ಅಥವಾ ತಿರಸ್ಕರಿಸಿ.',
  entityBoundary: 'ದಾಖಲೆಯ ಅನುಮೋದನೆ ಮಾತ್ರ ಚಾಲಕ ಅಥವಾ ವಾಹನವನ್ನು ಅನುಮೋದಿಸುವುದಿಲ್ಲ.',
  openEntity: 'ಚಾಲಕ ಮತ್ತು ವಾಹನ ಪಟ್ಟಿ ತೆರೆಯಿರಿ',
  otherReviews: 'ಇತರ ಪರಿಶೀಲನಾ ಪ್ರಕ್ರಿಯೆಗಳು',
  ewayPurpose: 'ಪಕ್ಷ ಒದಗಿಸಿದ ಇ-ವೇ ಸಾಕ್ಷ್ಯ',
  ewayBoundary:
    'ಹಸ್ತಚಾಲಿತ ಸಾಕ್ಷ್ಯ ನಿರ್ಧಾರ ಸರ್ಕಾರಿ ಬಿಲ್ ನೀಡುವುದಿಲ್ಲ ಅಥವಾ ವಾಹನವನ್ನು ಅನುಮೋದಿಸುವುದಿಲ್ಲ.',
  ratingPurpose: 'ಸಾರ್ವಜನಿಕ ರೇಟಿಂಗ್ ಗೋಚರತೆ',
  ratingBoundary:
    'ನಿರ್ವಹಣೆ ಕಾರಣ ಮತ್ತು ಪರಿಷ್ಕರಣೆ ಇತಿಹಾಸದೊಂದಿಗೆ ಗೋಚರತೆ ಬದಲಿಸುತ್ತದೆ. ಮೂಲ ವ್ಯವಹಾರ ಫಲಿತಾಂಶ ಬದಲಾಗುವುದಿಲ್ಲ.',
  reviewGuidance: 'ನಿರ್ಧಾರ ದಾಖಲಿಸುವ ಮೊದಲು',
  independenceHelp:
    'ನೀವು ಸಲ್ಲಿಸಿದ ಸಾಕ್ಷ್ಯವನ್ನು ಪರಿಶೀಲಿಸಬೇಡಿ. ಒಬ್ಬ ಸ್ವತಂತ್ರ ನಿರ್ವಾಹಕ ದಾಖಲೆ ಪರಿಶೀಲಿಸಿ ಅಂತಿಮ ಚಾಲಕ ಅಥವಾ ವಾಹನ ನಿರ್ಧಾರ ಮಾಡಬಹುದು.',
  returnHelp:
    'ಬೆಂಬಲಿತ ಫಿಲ್ಟರ್ ಮತ್ತು ಪುಟ ಉಳಿಸಲು ವಿವರದಿಂದ ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿ. ಫಿಲ್ಟರ್ ಬದಲಿಸಿದರೆ ಮೊದಲ ಪುಟ ತೆರೆಯುತ್ತದೆ.',
  decisionHelp:
    'ಪ್ರಸ್ತುತ ದಾಖಲೆ ತೆರೆಯಿರಿ, ಸಾಕ್ಷ್ಯ ಮತ್ತು ಅಡ್ಡಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ, ನಿಖರ ನಿರ್ಧಾರ ದೃಢೀಕರಿಸಿ. ಈ ಮುಖ್ಯ ಪುಟ ಯಾವುದೇ ದಾಖಲೆ ಬದಲಿಸುವುದಿಲ್ಲ.',
  desk: 'ಪರಿಶೀಲನಾ ಕೇಂದ್ರ',
  independent: 'ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆ',
  deskHelp:
    'ಚಾಲಕ ಮತ್ತು ವಾಹನದ ದಾಖಲೆಗಳು ಹಾಗೂ ಅಂತಿಮ ಅನುಮೋದನೆ ಒಂದೇ ಕಾರ್ಯಕ್ಷೇತ್ರದಲ್ಲಿವೆ. ಪಕ್ಷ ನೀಡಿದ ಇ-ವೇ ಸಾಕ್ಷ್ಯ ಮತ್ತು ರೇಟಿಂಗ್ ಪ್ರಕ್ರಿಯೆಗಳು ಪ್ರತ್ಯೇಕವಾಗಿವೆ.',
  driverVehicle: 'ಚಾಲಕರ KYC ಮತ್ತು ವಾಹನ ಪರಿಶೀಲನೆಗಳು',
  workspace: 'ನಿರ್ವಾಹಕ ಕಾರ್ಯಕ್ಷೇತ್ರ',
  titles: {
    eway: 'ಪಕ್ಷದ ಇ-ವೇ ಸಾಕ್ಷ್ಯ ಪರಿಶೀಲನೆ',
    ratings: 'ರೇಟಿಂಗ್ ನಿರ್ವಹಣೆ',
    operations: 'ಕಾರ್ಯಾಚರಣೆಯ ಕೆಲಸದ ಪಟ್ಟಿ',
    records: 'ಕಾರ್ಯಾಚರಣೆಯ ದಾಖಲೆಗಳು',
  },
  descriptions: {
    eway: 'ಪಕ್ಷ ನೀಡಿದ ಸಾಕ್ಷ್ಯವನ್ನು ಕೈಯಾರೆ ಪರಿಶೀಲಿಸಿ. VT ಸರ್ಕಾರಿ ಬಿಲ್‌ಗಳನ್ನು ನೀಡುವುದಿಲ್ಲ ಅಥವಾ ಅಧಿಕೃತವಾಗಿ ದೃಢೀಕರಿಸುವುದಿಲ್ಲ.',
    ratings: 'ಕಾರಣಗಳು ಮತ್ತು ಖಾಸಗಿ ಪರಿಷ್ಕರಣೆ ಇತಿಹಾಸದೊಂದಿಗೆ ಆವೃತ್ತಿ ಆಧಾರಿತ ನಿರ್ವಹಣೆ.',
    operations:
      'ಸೀಮಿತ ಜಾಬ್/ಔಟ್‌ಬಾಕ್ಸ್ ಮೆಟಾಡೇಟಾ ಮಾತ್ರ. ಮೂಲ ಪೂರೈಕೆದಾರ ಪೇಲೋಡ್‌ಗಳು, ಒಟ್ಟಾರೆ ಮರುಪ್ರಯತ್ನಗಳು ಅಥವಾ ಕಲ್ಪಿತ ವಿತರಣಾ ಖಾತರಿಗಳಿಲ್ಲ.',
    records:
      'ಉಲ್ಲೇಖ ಅಥವಾ ವ್ಯವಹಾರದ ಹೆಸರು ಹುಡುಕಿ, ನಂತರ ಸಂಬಂಧಿತ ವ್ಯವಹಾರ, ಆರ್ಡರ್, ಸರಕು ಮತ್ತು ಪ್ರಯಾಣವನ್ನು ನೋಡಿ.',
  },
  recordType: 'ದಾಖಲೆಯ ಪ್ರಕಾರ',
  search: 'ಉಲ್ಲೇಖ ಅಥವಾ ವ್ಯವಹಾರದ ಹೆಸರು',
  searchHint: 'ಕನಿಷ್ಠ ಎರಡು ಅಕ್ಷರಗಳು',
  status: 'ಸ್ಥಿತಿ',
  workType: 'ಕೆಲಸದ ಪ್ರಕಾರ',
  refresh: 'ಪಟ್ಟಿಯನ್ನು ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ',
  unavailable:
    'ಪಟ್ಟಿ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಲೋಡ್ ಮಾಡಿ ಪ್ರಯತ್ನಿಸಿ. ಹಿಂದಿನ ವ್ಯಾಪ್ತಿಯ ಫಲಿತಾಂಶಗಳನ್ನು ಮರೆಮಾಡಲಾಗಿದೆ.',
  loading: 'ಪ್ರಸ್ತುತ ಪಟ್ಟಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  searchEmpty: 'ಹುಡುಕಲು ಉಲ್ಲೇಖ ಅಥವಾ ವ್ಯವಹಾರದ ಹೆಸರು ನಮೂದಿಸಿ.',
  empty: 'ಈ ಫಿಲ್ಟರ್‌ಗಳಿಗೆ ಹೊಂದುವ ದಾಖಲೆಗಳಿಲ್ಲ.',
  workItem: 'ಕೆಲಸ',
  affected: 'ಸಂಬಂಧಿತ ದಾಖಲೆಯನ್ನು ತೆರೆಯಿರಿ',
  previous: 'ಹಿಂದಿನ ಪುಟ',
  next: 'ಮುಂದಿನ ಪುಟ',
  yes: 'ಹೌದು',
  no: 'ಇಲ್ಲ',
  technicalField: 'ತಾಂತ್ರಿಕ ಕ್ಷೇತ್ರ: {{code}}',
  unknownStatus: 'ಸ್ಥಿತಿ ಕೋಡ್: {{code}}',
  types: {
    business: 'ವ್ಯವಹಾರ',
    order: 'ಆರ್ಡರ್',
    consignment: 'ಸರಕು ರವಾನೆ',
    trip: 'ಪ್ರಯಾಣ',
    JOBS: 'ಸಂಯೋಜನಾ ಕೆಲಸಗಳು',
    OUTBOX: 'ಔಟ್‌ಬಾಕ್ಸ್ ಘಟನೆಗಳು',
  },
  states: {
    NEEDS_REVIEW: 'ಪರಿಶೀಲನೆ ಅಗತ್ಯ',
    REJECTED: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
    EXPIRED: 'ಅವಧಿ ಮುಗಿದಿದೆ',
    ALL: 'ಎಲ್ಲಾ',
    PUBLISHED: 'ಪ್ರಕಟಿಸಲಾಗಿದೆ',
    HIDDEN: 'ಮರೆಮಾಡಲಾಗಿದೆ',
    FAILED: 'ವಿಫಲವಾಗಿದೆ',
    PENDING: 'ಬಾಕಿಯಿದೆ',
    PROCESSED: 'ಪ್ರಕ್ರಿಯೆಗೊಂಡಿದೆ',
    UNAVAILABLE: 'ಲಭ್ಯವಿಲ್ಲ',
    RETRY_WAIT: 'ಮರುಪ್ರಯತ್ನದ ನಿರೀಕ್ಷೆ',
    RUNNING: 'ಚಾಲನೆಯಲ್ಲಿದೆ',
    PARTY_SUPPLIED: 'ಪಕ್ಷ ನೀಡಿದೆ',
    MANUALLY_REVIEWED: 'ಕೈಯಾರೆ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
    UPLOAD_PENDING: 'ಅಪ್‌ಲೋಡ್ ಬಾಕಿಯಿದೆ',
    SUPERSEDED: 'ಹೊಸ ಆವೃತ್ತಿಯಿಂದ ಬದಲಿಸಲಾಗಿದೆ',
    ACTIVE: 'ಸಕ್ರಿಯ',
    PLACED: 'ಆರ್ಡರ್ ದಾಖಲಿಸಲಾಗಿದೆ',
    DELIVERED: 'ವಿತರಿಸಲಾಗಿದೆ',
    CANCELLED: 'ರದ್ದುಮಾಡಲಾಗಿದೆ',
  },
  fields: {
    consignment_id: 'ಸರಕು ರವಾನೆ ID',
    consignment_ref: 'ಸರಕು ರವಾನೆ ಉಲ್ಲೇಖ',
    business_name: 'ವ್ಯವಹಾರದ ಹೆಸರು',
    bill_number: 'ಬಿಲ್ ಸಂಖ್ಯೆ',
    valid_until: 'ಮಾನ್ಯತೆಯ ಕೊನೆಯ ದಿನ',
    created_at: 'ರಚಿಸಿದ ಸಮಯ',
    current_decision: 'ಪ್ರಸ್ತುತ ನಿರ್ಧಾರ',
    overall: 'ಒಟ್ಟಾರೆ ರೇಟಿಂಗ್',
    version: 'ಆವೃತ್ತಿ',
    reviewer_name: 'ಪರಿಶೀಲಕರ ಹೆಸರು',
    subject_name: 'ಸಂಬಂಧಿತ ಪಕ್ಷದ ಹೆಸರು',
    related_resource_type: 'ಸಂಬಂಧಿತ ಸಂಪನ್ಮೂಲದ ಪ್ರಕಾರ',
    related_resource_id: 'ಸಂಬಂಧಿತ ಸಂಪನ್ಮೂಲ ID',
    attempts: 'ಪ್ರಯತ್ನಗಳು',
    last_error_code: 'ಕೊನೆಯ ದೋಷ ಕೋಡ್',
    updated_at: 'ನವೀಕರಿಸಿದ ಸಮಯ',
    kind: 'ಪ್ರಕಾರ',
    aggregate_id: 'ಅಗ್ರಿಗೇಟ್ ID',
    available_at: 'ಲಭ್ಯವಾಗುವ ಸಮಯ',
    processed_at: 'ಪ್ರಕ್ರಿಯೆಗೊಂಡ ಸಮಯ',
    dead_lettered_at: 'ಅಂತಿಮ ವೈಫಲ್ಯದ ಸಮಯ',
    public_ref: 'ಸಾರ್ವಜನಿಕ ಉಲ್ಲೇಖ',
    label: 'ಲೇಬಲ್',
  },
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtAdminQueues: typeof en;
  }
}
export const queueResources = defineAppMessages('vtAdminQueues', {
  en,
  hi,
  kn,
});
export function isQueueField(key: string): key is keyof typeof en.fields {
  return Object.hasOwn(en.fields, key);
}
export function isQueueState(code: string): code is keyof typeof en.states {
  return Object.hasOwn(en.states, code);
}
