import { createTextI18n, defineAppMessages, indianLocales } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';
const en = {
  addTitle: 'Add vehicle',
  editTitle: 'Edit vehicle',
  registerAction: 'Register vehicle',
  saveAction: 'Save changes',
  cancelAction: 'Cancel',

  identityTitle: 'Vehicle identity and body',
  identityHelp:
    'Confirm the registration and actual body. Optional model details are reference information only.',
  measuredTitle: 'Measured cargo capacity',
  measuredHelp:
    'Enter this vehicle’s actual usable limits. Reference models never fill these measurements.',
  referenceHelp:
    'Optional reference model — not a capacity declaration or approval.',
  availabilityTitle: 'Operational availability',
  idleMode: 'Idle vehicle · specification editing available',
  lockedMode: 'Assigned vehicle · specifications locked',
  lockedHelp:
    'Normal Save is unavailable during an assignment. Only an eligible missing length can be completed below; existing measurements cannot be replaced.',
  tonnesKg: '{{tonnes}} tonnes = {{kg}} kg',
  completionSaved:
    'Measured length saved. The server accepted the assignment fit recheck. This does not approve documents or authorize dispatch.',
  draftHelp:
    'Review the measurements before saving. A recoverable error keeps your entries here.',
  saveBlocked:
    'Registration is unavailable until an active subscription is confirmed.',
  optionalLength:
    'Existing length is optional here. Enter a measurement only if it is known; leaving this blank does not erase a recorded value.',

  assignmentLimit:
    'Assignment checks reached the existing100-record limit. Unmatched availability is unknown; open the vehicle for its current server checks.',
  back: 'Back to vehicles',
  specs: 'Vehicle specifications',
  compliance: 'Compliance documents',
  upload: 'Upload',
  uploadDocument: 'Upload document',
  unavailable: 'Mark unavailable',
  available: 'Mark available',
  maintenanceAction: 'Set maintenance',
  assignmentLock:
    'An active assignment must be reviewed before changing availability.',
  scope:
    'Vehicles returned for the selected Fleet business. Availability and recorded approval do not establish current document validity or dispatch eligibility.',
  search: 'Search registration, model or driver',
  clear: 'Clear search',
  newest:
    'Newest registered first; records without a recorded date appear last.',
  approval: 'Recorded approval',
  availability: 'Operational availability',
  assignment: 'Active assignment',
  assignmentUnknown:
    'Assignment checks unavailable. Refresh before changing availability.',
  noAssignment: 'No active assignment returned',
  checking: 'Checking assignments…',
  retry: 'Retry',
  refresh: 'Refresh vehicles',
  payload: 'Payload',
  volume: 'Usable cargo volume',
  length: 'Usable cargo length',
  unknown: 'Not recorded',
  capacityNote:
    'Weight, volume and length are separate limits. Cargo fit and dispatch approval still require their own checks.',
  completeLength: 'Complete missing length',
  reviewVehicle: 'Review vehicle',
  needsAction: 'Documents and missing details',
  actionHelp:
    'Review current submissions, expiry and missing specifications before dispatch. Uploading is not approval.',
  missing: 'Missing document',
  expiry: 'Expiry',
  expired: 'Expired',
  documentUnknown:
    'Documents could not be checked. Missing or passing status is unknown.',
  preview: 'Preview file',
  previewLoading: 'Opening private document…',
  previewFailed:
    'Document could not be opened. Retry; no approval or upload state was changed.',
  closePreview: 'Close preview',
  download: 'Download checked file',
  previewNotice:
    'Original private file. Previewing does not verify authenticity or approve this vehicle.',
  blockedEdit:
    'Specifications are locked or their edit state is unconfirmed. Review the assignment first.',
  returned: 'Returned vehicles: {{total}}',
  statusUnknown: 'Availability unknown',
  maintenance: 'Maintenance',
  page: 'Page {{page}} of {{pages}}',
} as const;
const hi = {
  addTitle: 'वाहन जोड़ें',
  editTitle: 'वाहन संपादित करें',
  registerAction: 'वाहन पंजीकृत करें',
  saveAction: 'बदलाव सहेजें',
  cancelAction: 'रद्द करें',

  identityTitle: 'वाहन की पहचान और बॉडी',
  identityHelp:
    'पंजीकरण और वास्तविक बॉडी की पुष्टि करें। वैकल्पिक मॉडल विवरण केवल संदर्भ हैं।',
  measuredTitle: 'मापी गई माल क्षमता',
  measuredHelp:
    'इस वाहन की वास्तविक उपयोग योग्य सीमाएँ दर्ज करें। संदर्भ मॉडल ये माप नहीं भरते।',
  referenceHelp: 'वैकल्पिक संदर्भ मॉडल — क्षमता की घोषणा या अनुमोदन नहीं।',
  availabilityTitle: 'परिचालन उपलब्धता',
  idleMode: 'खाली वाहन · विवरण संपादन उपलब्ध',
  lockedMode: 'आवंटित वाहन · विवरण लॉक हैं',
  lockedHelp:
    'आवंटन के दौरान सामान्य सहेजना उपलब्ध नहीं है। नीचे केवल पात्र अनुपस्थित लंबाई पूरी की जा सकती है; मौजूदा माप बदले नहीं जा सकते।',
  tonnesKg: '{{tonnes}} टन = {{kg}} किग्रा',
  completionSaved:
    'मापी गई लंबाई सहेजी गई। सर्वर ने आवंटित माल की फिट जाँच स्वीकार की। इससे दस्तावेज़ अनुमोदित नहीं होते और रवानगी की अनुमति नहीं मिलती।',
  draftHelp:
    'सहेजने से पहले माप जाँचें। सुधार योग्य त्रुटि आने पर आपकी प्रविष्टियाँ यहीं रहेंगी।',
  saveBlocked: 'सक्रिय सदस्यता की पुष्टि होने तक पंजीकरण उपलब्ध नहीं है।',
  optionalLength:
    'यहाँ मौजूदा लंबाई वैकल्पिक है। ज्ञात होने पर ही माप दर्ज करें; खाली छोड़ने से दर्ज माप नहीं मिटता।',

  assignmentLimit:
    'आवंटन जाँच में100रिकॉर्ड की मौजूदा सीमा आ गई है। मेल न मिले तो उपलब्धता अज्ञात है; वर्तमान सर्वर जाँच के लिए वाहन खोलें।',
  back: 'वाहनों पर वापस जाएँ',
  specs: 'वाहन के विनिर्देश',
  compliance: 'अनुपालन दस्तावेज़',
  upload: 'अपलोड करें',
  uploadDocument: 'दस्तावेज़ अपलोड करें',
  unavailable: 'अनुपलब्ध करें',
  available: 'उपलब्ध करें',
  maintenanceAction: 'रखरखाव में डालें',
  assignmentLock: 'उपलब्धता बदलने से पहले सक्रिय आवंटन की समीक्षा करें।',
  scope:
    'चुने फ़्लीट व्यवसाय के वाहन। उपलब्धता और दर्ज मंज़ूरी से दस्तावेज़ों की वर्तमान वैधता या डिस्पैच की पात्रता प्रमाणित नहीं होती।',
  search: 'पंजीकरण, मॉडल या ड्राइवर खोजें',
  clear: 'खोज साफ़ करें',
  newest: 'नए पंजीकृत वाहन पहले; अज्ञात तारीख वाले अंत में।',
  approval: 'दर्ज मंज़ूरी',
  availability: 'परिचालन उपलब्धता',
  assignment: 'सक्रिय आवंटन',
  assignmentUnknown: 'आवंटन की जाँच उपलब्ध नहीं। उपलब्धता बदलने से पहले ताज़ा करें।',
  noAssignment: 'कोई सक्रिय आवंटन नहीं मिला',
  checking: 'आवंटन जाँच रहे हैं…',
  retry: 'फिर प्रयास करें',
  refresh: 'वाहन ताज़ा करें',
  payload: 'वहन क्षमता',
  volume: 'प्रयोग योग्य कार्गो आयतन',
  length: 'प्रयोग योग्य कार्गो लंबाई',
  unknown: 'दर्ज नहीं है',
  capacityNote:
    'वज़न, आयतन और लंबाई की अलग सीमाएँ हैं। कार्गो फिट और डिस्पैच की अलग जाँच आवश्यक है।',
  completeLength: 'अनुपलब्ध लंबाई दर्ज करें',
  reviewVehicle: 'वाहन की समीक्षा करें',
  needsAction: 'दस्तावेज़ और अनुपलब्ध विवरण',
  actionHelp:
    'डिस्पैच से पहले वर्तमान दस्तावेज़, समाप्ति और विवरण जाँचें। अपलोड मंज़ूरी नहीं है।',
  missing: 'दस्तावेज़ अनुपलब्ध',
  expiry: 'समाप्ति',
  expired: 'अवधि समाप्त',
  documentUnknown: 'दस्तावेज़ों की जाँच नहीं हुई। अनुपलब्ध या उत्तीर्ण स्थिति अज्ञात है।',
  preview: 'फ़ाइल देखें',
  previewLoading: 'निजी दस्तावेज़ खोल रहे हैं…',
  previewFailed:
    'दस्तावेज़ नहीं खुला। फिर प्रयास करें; मंज़ूरी या अपलोड स्थिति नहीं बदली है।',
  closePreview: 'पूर्वावलोकन बंद करें',
  download: 'जाँची फ़ाइल डाउनलोड करें',
  previewNotice:
    'मूल निजी फ़ाइल। देखने से प्रामाणिकता या वाहन की मंज़ूरी प्रमाणित नहीं होती।',
  blockedEdit: 'विनिर्देश लॉक हैं या संपादन स्थिति अज्ञात है। पहले आवंटन की समीक्षा करें।',
  returned: 'प्राप्त वाहन: {{total}}',
  statusUnknown: 'उपलब्धता अज्ञात',
  maintenance: 'रखरखाव',
  page: 'पृष्ठ {{page}}, कुल {{pages}}',
};
const kn = {
  addTitle: 'ವಾಹನ ಸೇರಿಸಿ',
  editTitle: 'ವಾಹನ ಸಂಪಾದಿಸಿ',
  registerAction: 'ವಾಹನ ನೋಂದಾಯಿಸಿ',
  saveAction: 'ಬದಲಾವಣೆ ಉಳಿಸಿ',
  cancelAction: 'ರದ್ದುಮಾಡಿ',

  identityTitle: 'ವಾಹನದ ಗುರುತು ಮತ್ತು ಬಾಡಿ',
  identityHelp: 'ನೋಂದಣಿ ಮತ್ತು ನಿಜವಾದ ಬಾಡಿ ದೃಢಪಡಿಸಿ. ಐಚ್ಛಿಕ ಮಾದರಿ ವಿವರಗಳು ಉಲ್ಲೇಖ ಮಾತ್ರ.',
  measuredTitle: 'ಅಳತೆ ಮಾಡಿದ ಸರಕು ಸಾಮರ್ಥ್ಯ',
  measuredHelp:
    'ಈ ವಾಹನದ ನಿಜವಾದ ಬಳಕೆಯ ಮಿತಿಗಳನ್ನು ನಮೂದಿಸಿ. ಉಲ್ಲೇಖ ಮಾದರಿಗಳು ಈ ಅಳತೆಗಳನ್ನು ತುಂಬುವುದಿಲ್ಲ.',
  referenceHelp: 'ಐಚ್ಛಿಕ ಉಲ್ಲೇಖ ಮಾದರಿ — ಸಾಮರ್ಥ್ಯ ಘೋಷಣೆ ಅಥವಾ ಅನುಮೋದನೆ ಅಲ್ಲ.',
  availabilityTitle: 'ಕಾರ್ಯಾಚರಣೆಯ ಲಭ್ಯತೆ',
  idleMode: 'ಖಾಲಿ ವಾಹನ · ವಿವರ ಸಂಪಾದನೆ ಲಭ್ಯ',
  lockedMode: 'ನಿಯೋಜಿತ ವಾಹನ · ವಿವರಗಳು ಲಾಕ್ ಆಗಿವೆ',
  lockedHelp:
    'ನಿಯೋಜನೆಯ ಸಮಯದಲ್ಲಿ ಸಾಮಾನ್ಯವಾಗಿ ಉಳಿಸುವುದು ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗೆ ಅರ್ಹವಾದ ಕಾಣದ ಉದ್ದ ಮಾತ್ರ ಪೂರ್ಣಗೊಳಿಸಬಹುದು; ಈಗಿರುವ ಅಳತೆ ಬದಲಿಸಲಾಗುವುದಿಲ್ಲ.',
  tonnesKg: '{{tonnes}} ಟನ್ = {{kg}} ಕೆಜಿ',
  completionSaved:
    'ಅಳತೆ ಮಾಡಿದ ಉದ್ದ ಉಳಿಸಲಾಗಿದೆ. ಸರ್ವರ್ ನಿಯೋಜಿತ ಸರಕು ಹೊಂದಾಣಿಕೆ ಮರುಪರಿಶೀಲನೆಯನ್ನು ಒಪ್ಪಿದೆ. ಇದು ದಾಖಲೆ ಅನುಮೋದನೆ ಅಥವಾ ರವಾನೆ ಅನುಮತಿ ಅಲ್ಲ.',
  draftHelp:
    'ಉಳಿಸುವ ಮೊದಲು ಅಳತೆ ಪರಿಶೀಲಿಸಿ. ಸರಿಪಡಿಸಬಹುದಾದ ದೋಷದಲ್ಲಿ ನಿಮ್ಮ ನಮೂದುಗಳು ಇಲ್ಲಿಯೇ ಉಳಿಯುತ್ತವೆ.',
  saveBlocked: 'ಸಕ್ರಿಯ ಚಂದಾದಾರಿಕೆ ದೃಢವಾಗುವವರೆಗೆ ನೋಂದಣಿ ಲಭ್ಯವಿಲ್ಲ.',
  optionalLength:
    'ಇಲ್ಲಿ ಈಗಿರುವ ಉದ್ದ ಐಚ್ಛಿಕ. ತಿಳಿದಿದ್ದರೆ ಮಾತ್ರ ಅಳತೆ ನಮೂದಿಸಿ; ಖಾಲಿ ಬಿಟ್ಟರೆ ದಾಖಲಾಗಿರುವ ಮೌಲ್ಯ ಅಳಿಯುವುದಿಲ್ಲ.',

  assignmentLimit:
    'ನಿಯೋಜನೆ ಪರಿಶೀಲನೆ ಈಗಿರುವ100ದಾಖಲೆ ಮಿತಿಗೆ ತಲುಪಿದೆ. ಹೊಂದಾಣಿಕೆ ಇಲ್ಲದ ಲಭ್ಯತೆ ತಿಳಿದಿಲ್ಲ; ಪ್ರಸ್ತುತ ಸರ್ವರ್ ಪರಿಶೀಲನೆಗೆ ವಾಹನ ತೆರೆಯಿರಿ.',
  back: 'ವಾಹನಗಳಿಗೆ ಹಿಂತಿರುಗಿ',
  specs: 'ವಾಹನ ವಿವರಗಳು',
  compliance: 'ಅನುಪಾಲನೆ ದಾಖಲೆಗಳು',
  upload: 'ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
  uploadDocument: 'ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
  unavailable: 'ಲಭ್ಯವಿಲ್ಲ ಎಂದು ಗುರುತಿಸಿ',
  available: 'ಲಭ್ಯ ಎಂದು ಗುರುತಿಸಿ',
  maintenanceAction: 'ನಿರ್ವಹಣೆಗೆ ಹೊಂದಿಸಿ',
  assignmentLock: 'ಲಭ್ಯತೆ ಬದಲಿಸುವ ಮೊದಲು ಸಕ್ರಿಯ ನಿಯೋಜನೆ ಪರಿಶೀಲಿಸಿ.',
  scope:
    'ಆಯ್ದ ಫ್ಲೀಟ್ ವ್ಯವಹಾರದ ವಾಹನಗಳು. ಲಭ್ಯತೆ ಮತ್ತು ದಾಖಲಾದ ಅನುಮೋದನೆ ಪ್ರಸ್ತುತ ದಾಖಲೆಯ ಮಾನ್ಯತೆ ಅಥವಾ ರವಾನೆಯ ಅರ್ಹತೆ ಸಾಬೀತುಪಡಿಸುವುದಿಲ್ಲ.',
  search: 'ನೋಂದಣಿ, ಮಾದರಿ ಅಥವಾ ಚಾಲಕ ಹುಡುಕಿ',
  clear: 'ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ',
  newest: 'ಹೊಸ ನೋಂದಣಿಗಳು ಮೊದಲು; ದಾಖಲಾಗದ ದಿನಾಂಕಗಳು ಕೊನೆಯಲ್ಲಿ.',
  approval: 'ದಾಖಲಾದ ಅನುಮೋದನೆ',
  availability: 'ಕಾರ್ಯಾಚರಣೆ ಲಭ್ಯತೆ',
  assignment: 'ಸಕ್ರಿಯ ನಿಯೋಜನೆ',
  assignmentUnknown: 'ನಿಯೋಜನೆ ಪರಿಶೀಲನೆ ಲಭ್ಯವಿಲ್ಲ. ಲಭ್ಯತೆ ಬದಲಿಸುವ ಮೊದಲು ನವೀಕರಿಸಿ.',
  noAssignment: 'ಸಕ್ರಿಯ ನಿಯೋಜನೆ ಬಂದಿಲ್ಲ',
  checking: 'ನಿಯೋಜನೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  refresh: 'ವಾಹನಗಳನ್ನು ನವೀಕರಿಸಿ',
  payload: 'ಹೊರೆ ಸಾಮರ್ಥ್ಯ',
  volume: 'ಬಳಕೆಯ ಸರಕು ಘನಫಲ',
  length: 'ಬಳಕೆಯ ಸರಕು ಉದ್ದ',
  unknown: 'ದಾಖಲಾಗಿಲ್ಲ',
  capacityNote:
    'ತೂಕ, ಘನಫಲ ಮತ್ತು ಉದ್ದ ಪ್ರತ್ಯೇಕ ಮಿತಿಗಳು. ಸರಕು ಹೊಂದಾಣಿಕೆ ಮತ್ತು ರವಾನೆ ಅನುಮೋದನೆಗೆ ಪ್ರತ್ಯೇಕ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.',
  completeLength: 'ಕಾಣದ ಉದ್ದ ಪೂರ್ಣಗೊಳಿಸಿ',
  reviewVehicle: 'ವಾಹನ ಪರಿಶೀಲಿಸಿ',
  needsAction: 'ದಾಖಲೆಗಳು ಮತ್ತು ಕಾಣದ ವಿವರಗಳು',
  actionHelp:
    'ರವಾನೆಗೆ ಮೊದಲು ಪ್ರಸ್ತುತ ಸಲ್ಲಿಕೆಗಳು, ಅವಧಿ ಮತ್ತು ಕಾಣದ ವಿವರ ಪರಿಶೀಲಿಸಿ. ಅಪ್‌ಲೋಡ್ ಅನುಮೋದನೆ ಅಲ್ಲ.',
  missing: 'ದಾಖಲೆ ಕಾಣೆಯಾಗಿದೆ',
  expiry: 'ಅವಧಿ',
  expired: 'ಅವಧಿ ಮುಗಿದಿದೆ',
  documentUnknown: 'ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ಆಗಲಿಲ್ಲ. ಕಾಣೆಯಾದ ಅಥವಾ ಉತ್ತೀರ್ಣ ಸ್ಥಿತಿ ತಿಳಿದಿಲ್ಲ.',
  preview: 'ಫೈಲ್ ನೋಡಿ',
  previewLoading: 'ಖಾಸಗಿ ದಾಖಲೆ ತೆರೆಯುತ್ತಿದೆ…',
  previewFailed: 'ದಾಖಲೆ ತೆರೆಯಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ; ಅನುಮೋದನೆ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಸ್ಥಿತಿ ಬದಲಾಗಿಲ್ಲ.',
  closePreview: 'ಮುನ್ನೋಟ ಮುಚ್ಚಿ',
  download: 'ಪರಿಶೀಲಿಸಿದ ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
  previewNotice:
    'ಮೂಲ ಖಾಸಗಿ ಫೈಲ್. ಮುನ್ನೋಟವು ಪ್ರಾಮಾಣಿಕತೆ ಅಥವಾ ವಾಹನ ಅನುಮೋದನೆ ಸಾಬೀತುಪಡಿಸುವುದಿಲ್ಲ.',
  blockedEdit: 'ವಿವರಗಳು ಲಾಕ್ ಆಗಿವೆ ಅಥವಾ ಸಂಪಾದನೆ ಸ್ಥಿತಿ ತಿಳಿದಿಲ್ಲ. ಮೊದಲು ನಿಯೋಜನೆ ಪರಿಶೀಲಿಸಿ.',
  returned: 'ಬಂದ ವಾಹನಗಳು: {{total}}',
  statusUnknown: 'ಲಭ್ಯತೆ ತಿಳಿದಿಲ್ಲ',
  maintenance: 'ನಿರ್ವಹಣೆ',
  page: 'ಪುಟ {{page}}, ಒಟ್ಟು {{pages}}',
};
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetVehicles: typeof en;
  }
}
export const fleetVehicleResources = defineAppMessages('vtFleetVehicles', {
  en,
  hi,
  kn,
});
const engine = createTextI18n('en', fleetVehicleResources);
const translators = {
  en: engine.getFixedT('en', 'vtFleetVehicles'),
  hi: engine.getFixedT('hi', 'vtFleetVehicles'),
  kn: engine.getFixedT('kn', 'vtFleetVehicles'),
};
export function useVehicleMessages() {
  const { language } = useOptionalVtLanguage();
  return { t: translators[language], locale: indianLocales[language] };
}
