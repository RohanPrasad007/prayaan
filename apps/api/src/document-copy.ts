import {
  requestPresentationLanguage,
  resolvePresentationLanguage,
} from './presentation-language.js';
// Bundled draft labels. Fluent review required; original snapshots stay unchanged.
const en = {
  proofTitle: '{{brand}} delivery proof · version {{version}}',
  applicationRecord: 'Application record — not a government-issued document',
  consignment: 'Consignment: {{ref}}',
  order: 'Order: {{ref}}',
  trip: 'Trip: {{ref}}',
  buyerConfirmed: 'Buyer confirmed at: {{value}}',
  handoffVerified: 'Handoff verified at: {{value}}',
  deliveryEvidence: 'Delivery evidence: {{value}}',
  unloadedWeight: 'Unloaded net weight: {{value}} kg',
  unloadedPackages: 'Unloaded packages: {{value}}',
  recordedQuantities: 'Recorded order-line quantities',
  gateReceipts: 'Individual delivery gate receipts',
  drop: 'Drop {{number}}: {{address}}',
  actualUnload: 'Actual unload: {{weight}} kg; {{packages}} packages',
  receiverReceipt: 'Receiver receipt: {{id}}; verified {{at}}',
  unloadingEvidence:
    'Unloading evidence: {{unloading}}; delivery proof: {{delivery}}',
  lineQuantity: 'Line {{id}}: {{quantity}}',
  shortage:
    'Explicit Fleet-accounted shortage (not physically unloaded): {{weight}} kg; {{packages}} packages',
  reasonRecorded: 'Reason: {{reason}}; recorded {{at}}',
  proofSnapshotNotice:
    '{{brand}} record of verified handoff and buyer confirmation; not a government-issued document.',
  invoiceTitle: '{{kind}} invoice draft (version {{version}})',
  unverifiedDraft: 'UNVERIFIED DRAFT',
  seller: 'Seller: {{name}}',
  buyer: 'Buyer: {{name}}',
  notSupplied: 'not supplied',
  gstin: 'Seller GSTIN: {{seller}}   Buyer GSTIN: {{buyer}}',
  goodsTax: 'Goods {{goods}} | Illustrative tax {{tax}}',
  goodsSubtotal: 'Goods subtotal: {{value}}',
  illustrativeTax: 'Illustrative tax: {{value}}',
  illustrativeTotal: 'Illustrative total: {{value}}',
  invoiceNotice:
    'Draft only. Seller-supplied HSN, state and tax rates are not verified. Not an issued GST tax invoice or payment demand.',
  packetTitle: '{{brand}} trip document packet',
  revision: 'Revision: {{version}}',
  privateRecord:
    'Private application record. An invoice draft is not an issued tax invoice.',
  ewayNotice:
    'Party-supplied e-way evidence is not government verified; simulated records are invalid for inspection.',
  roadData: 'Saved road data: {{status}}; trip version {{version}}',
  noDistance: 'No authoritative journey distance is available.',
  directedDistance: 'Directed distance: {{distance}} km',
  roadLeg:
    'Leg {{number}}: {{distance}} m; {{provider}}/{{profile}}; observed {{at}}; route version {{version}}',
  roadLegUnavailable:
    'Leg {{number}}: {{source}}; authoritative distance unavailable',
  bookedPickup: 'Booked pickup: {{address}}',
  bookedDelivery: 'Booked delivery: {{address}}',
  entry: '{{kind}}: {{status}} — {{notice}}',
  goodsHeader: 'Goods (paise)',
  taxHeader: 'Illustrative tax (paise)',
  itemHeader: 'Item',
  quantityHeader: 'Quantity',
  draftOnly: 'Draft only',
  issuedBy: 'Seller-supplied details',
  commercialRestricted:
    'Commercial invoice drafts are visible only to the buyer and seller.',
  sellerDraft: 'Seller-authored draft; not an issued tax invoice.',
  noInvoice: 'Seller has not created an invoice draft.',
  partyPortal:
    'Party-supplied portal record. Manual review is not government verification.',
  simulation: 'Simulation only. Invalid for transport inspection.',
  notRequired:
    'Seller recorded that no e-way bill is required for this consignment.',
  decideEway:
    'Seller must decide applicability and supply a current bill if required.',
  noBilty: 'Carrier has not issued an LR/Bilty.',
  proofPending: 'Delivery is confirmed; e-POD generation is pending.',
  signoffRequired: 'Buyer sign-off and handoff evidence are required.',
  proofAvailable:
    '{{brand}} proof of buyer-confirmed delivery; not a government-issued document.',
  roadSafety:
    'Saved directed car-profile road data; not truck certification. Coverage radius is separate.',
  addressIncomplete: 'Address incomplete',
  legacy: 'legacy',
  unknown: 'unknown',
  missing: 'missing',
  bookedGate:
    '{{address}} | gate {{id}} v{{version}} | {{confirmation}} | {{source}} | pin {{latitude}}, {{longitude}}',
  paise: 'paise',
} as const;
const hi: Record<keyof typeof en, string> = {
  proofTitle: '{{brand}} डिलीवरी प्रमाण · संस्करण {{version}}',
  applicationRecord: 'आवेदन रिकॉर्ड - सरकार द्वारा जारी दस्तावेज़ नहीं',
  consignment: 'खेप: {{ref}}',
  order: 'ऑर्डर: {{ref}}',
  trip: 'यात्रा: {{ref}}',
  buyerConfirmed: 'खरीदार ने यहां पुष्टि की: {{value}}',
  handoffVerified: 'हैंडऑफ़ यहां सत्यापित: {{value}}',
  deliveryEvidence: 'डिलीवरी साक्ष्य: {{value}}',
  unloadedWeight: 'अनलोडेड शुद्ध वजन: {{value}} किग्रा',
  unloadedPackages: 'अनलोड किए गए पैकेज: {{value}}',
  recordedQuantities: 'रिकॉर्ड की गई ऑर्डर-लाइन मात्राएँ',
  gateReceipts: 'व्यक्तिगत डिलीवरी गेट रसीदें',
  drop: 'ड्रॉप {{number}}: {{address}}',
  actualUnload: 'वास्तविक उतराई: {{weight}} किग्रा; {{packages}} पैकेज',
  receiverReceipt: 'रिसीवर रसीद: {{id}}; सत्यापित {{at}}',
  unloadingEvidence: 'साक्ष्य उतारना: {{unloading}}; डिलीवरी प्रमाण: {{delivery}}',
  lineQuantity: 'लाइन {{id}}: {{quantity}}',
  shortage:
    'स्पष्ट बेड़े-खाते की कमी (भौतिक रूप से अनलोड नहीं): {{weight}} किग्रा; {{packages}} पैकेज',
  reasonRecorded: 'कारण: {{reason}}; रिकॉर्ड किया गया {{at}}',
  proofSnapshotNotice:
    '{{brand}} सत्यापित हैंडऑफ़ और खरीदार पुष्टि का रिकॉर्ड; सरकार द्वारा जारी दस्तावेज़ नहीं.',
  invoiceTitle: '{{kind}} चालान ड्राफ्ट (संस्करण {{version}})',
  unverifiedDraft: 'असत्यापित ड्राफ्ट',
  seller: 'विक्रेता: {{name}}',
  buyer: 'क्रेता: {{name}}',
  notSupplied: 'आपूर्ति नहीं की गई',
  gstin: 'विक्रेता जीएसटीआईएन: {{seller}} क्रेता जीएसटीआईएन: {{buyer}}',
  goodsTax: 'माल {{goods}} | उदाहरणात्मक कर {{tax}}',
  goodsSubtotal: 'माल का उप योग: {{value}}',
  illustrativeTax: 'उदाहरणात्मक कर: {{value}}',
  illustrativeTotal: 'उदाहरणात्मक कुल: {{value}}',
  invoiceNotice:
    'केवल ड्राफ्ट. विक्रेता द्वारा प्रदत्त एचएसएन, राज्य और कर दरें सत्यापित नहीं हैं। जारी किया गया जीएसटी कर चालान या भुगतान मांग नहीं।',
  packetTitle: '{{brand}} यात्रा दस्तावेज़ पैकेट',
  revision: 'संशोधन: {{version}}',
  privateRecord: 'निजी आवेदन रिकॉर्ड. चालान ड्राफ्ट जारी किया गया कर चालान नहीं है।',
  ewayNotice:
    'पार्टी द्वारा प्रदत्त ई-वे साक्ष्य सरकार द्वारा सत्यापित नहीं है; नकली रिकॉर्ड निरीक्षण के लिए अमान्य हैं।',
  roadData: 'सहेजा गया सड़क डेटा: {{status}}; यात्रा संस्करण {{version}}',
  noDistance: 'कोई आधिकारिक यात्रा दूरी उपलब्ध नहीं है.',
  directedDistance: 'निर्देशित दूरी: {{distance}} किमी',
  roadLeg:
    'पैर {{number}}: {{distance}} मी; {{provider}}/{{profile}}; अवलोकन किया गया {{at}}; मार्ग संस्करण {{version}}',
  roadLegUnavailable: 'पैर {{number}}: {{source}}; आधिकारिक दूरी अनुपलब्ध',
  bookedPickup: 'बुक किया गया पिकअप: {{address}}',
  bookedDelivery: 'बुक की गई डिलीवरी: {{address}}',
  entry: '{{kind}}: {{status}} — {{notice}}',
  goodsHeader: 'माल (पैसा)',
  taxHeader: 'उदाहरणात्मक कर (पैसा)',
  itemHeader: 'वस्तु',
  quantityHeader: 'मात्रा',
  draftOnly: 'केवल ड्राफ्ट',
  issuedBy: 'विक्रेता द्वारा प्रदत्त विवरण',
  commercialRestricted:
    'वाणिज्यिक चालान ड्राफ्ट केवल खरीदार और विक्रेता को दिखाई देते हैं।',
  sellerDraft: 'विक्रेता द्वारा लिखित ड्राफ्ट; जारी किया गया कर चालान नहीं.',
  noInvoice: 'विक्रेता ने चालान ड्राफ्ट नहीं बनाया है.',
  partyPortal:
    'पार्टी द्वारा प्रदत्त पोर्टल रिकॉर्ड. मैन्युअल समीक्षा सरकारी सत्यापन नहीं है.',
  simulation: 'केवल अनुकरण. परिवहन निरीक्षण के लिए अमान्य.',
  notRequired:
    'विक्रेता ने दर्ज किया कि इस खेप के लिए किसी ई-वे बिल की आवश्यकता नहीं है।',
  decideEway:
    'विक्रेता को प्रयोज्यता तय करनी होगी और यदि आवश्यक हो तो वर्तमान बिल प्रदान करना होगा।',
  noBilty: 'वाहक ने एलआर/बिल्टी जारी नहीं की है।',
  proofPending: 'डिलीवरी की पुष्टि हो गई है; ई-पीओडी उत्पादन लंबित है।',
  signoffRequired: 'क्रेता साइन-ऑफ़ और हैंडऑफ़ साक्ष्य की आवश्यकता है।',
  proofAvailable:
    '{{brand}} खरीदार द्वारा पुष्टि की गई डिलीवरी का प्रमाण; सरकार द्वारा जारी दस्तावेज़ नहीं.',
  roadSafety:
    'निर्देशित कार-प्रोफ़ाइल सड़क डेटा सहेजा गया; ट्रक प्रमाणीकरण नहीं. कवरेज त्रिज्या अलग है.',
  addressIncomplete: 'पता अधूरा',
  legacy: 'विरासत',
  unknown: 'अज्ञात',
  missing: 'लापता',
  bookedGate:
    '{{address}} | गेट {{id}} v{{version}} | {{confirmation}} | {{source}} | पिन {{latitude}}, {{longitude}}',
  paise: 'पैसे',
};
const kn: Record<keyof typeof en, string> = {
  proofTitle: '{{brand}} ವಿತರಣಾ ಪುರಾವೆ · ಆವೃತ್ತಿ {{version}}',
  applicationRecord: 'ಅರ್ಜಿ ದಾಖಲೆ — ಸರ್ಕಾರ ನೀಡಿದ ದಾಖಲೆ ಅಲ್ಲ',
  consignment: 'ರವಾನೆ: {{ref}}',
  order: 'ಆದೇಶ: {{ref}}',
  trip: 'ಪ್ರವಾಸ: {{ref}}',
  buyerConfirmed: 'ಖರೀದಿದಾರರು ಇಲ್ಲಿ ದೃಢೀಕರಿಸಿದ್ದಾರೆ: {{value}}',
  handoffVerified: 'ಹಸ್ತಾಂತರವನ್ನು ಇಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ: {{value}}',
  deliveryEvidence: 'ವಿತರಣಾ ಪುರಾವೆ: {{value}}',
  unloadedWeight: 'ಅನ್‌ಲೋಡ್ ಮಾಡಲಾದ ನಿವ್ವಳ ತೂಕ: {{value}} kg',
  unloadedPackages: 'ಅನ್‌ಲೋಡ್ ಮಾಡಲಾದ ಪ್ಯಾಕೇಜುಗಳು: {{value}}',
  recordedQuantities: 'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಆರ್ಡರ್-ಲೈನ್ ಪ್ರಮಾಣಗಳು',
  gateReceipts: 'ವೈಯಕ್ತಿಕ ವಿತರಣಾ ಗೇಟ್ ರಸೀದಿಗಳು',
  drop: 'ಡ್ರಾಪ್ {{number}}: {{address}}',
  actualUnload: 'ನಿಜವಾದ ಅನ್‌ಲೋಡ್: {{weight}} kg; {{packages}} ಪ್ಯಾಕೇಜುಗಳು',
  receiverReceipt: 'ಸ್ವೀಕರಿಸುವವರ ರಸೀದಿ: {{id}}; ಪರಿಶೀಲಿಸಲಾಗಿದೆ {{at}}',
  unloadingEvidence:
    'ಪುರಾವೆಗಳನ್ನು ಇಳಿಸಲಾಗುತ್ತಿದೆ: {{unloading}}; ವಿತರಣಾ ಪುರಾವೆ: {{delivery}}',
  lineQuantity: 'ಸಾಲು {{id}}: {{quantity}}',
  shortage:
    'ಸ್ಪಷ್ಟ ಫ್ಲೀಟ್-ಖಾತೆಯ ಕೊರತೆ (ಭೌತಿಕವಾಗಿ ಇಳಿಸಲಾಗಿಲ್ಲ): {{weight}} kg; {{packages}} ಪ್ಯಾಕೇಜುಗಳು',
  reasonRecorded: 'ಕಾರಣ: {{reason}}; ರೆಕಾರ್ಡ್ ಮಾಡಲಾಗಿದೆ {{at}}',
  proofSnapshotNotice:
    '{{brand}} ಪರಿಶೀಲಿಸಿದ ಹ್ಯಾಂಡ್‌ಆಫ್ ಮತ್ತು ಖರೀದಿದಾರರ ದೃಢೀಕರಣದ ದಾಖಲೆ; ಸರ್ಕಾರ ನೀಡಿದ ದಾಖಲೆಯಲ್ಲ.',
  invoiceTitle: '{{kind}} ಸರಕುಪಟ್ಟಿ ಡ್ರಾಫ್ಟ್ (ಆವೃತ್ತಿ {{version}})',
  unverifiedDraft: 'ಪರಿಶೀಲಿಸದ ಕರಡು',
  seller: 'ಮಾರಾಟಗಾರ: {{name}}',
  buyer: 'ಖರೀದಿದಾರ: {{name}}',
  notSupplied: 'ಸರಬರಾಜು ಮಾಡಿಲ್ಲ',
  gstin: 'ಮಾರಾಟಗಾರ GSTIN: {{seller}} ಖರೀದಿದಾರ GSTIN: {{buyer}}',
  goodsTax: 'ಸರಕುಗಳು {{goods}} | ವಿವರಣಾತ್ಮಕ ತೆರಿಗೆ {{tax}}',
  goodsSubtotal: 'ಸರಕುಗಳ ಉಪಮೊತ್ತ: {{value}}',
  illustrativeTax: 'ವಿವರಣಾತ್ಮಕ ತೆರಿಗೆ: {{value}}',
  illustrativeTotal: 'ವಿವರಣಾತ್ಮಕ ಒಟ್ಟು: {{value}}',
  invoiceNotice:
    'ಡ್ರಾಫ್ಟ್ ಮಾತ್ರ. ಮಾರಾಟಗಾರ-ಸರಬರಾಜು ಮಾಡಿದ HSN, ರಾಜ್ಯ ಮತ್ತು ತೆರಿಗೆ ದರಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿಲ್ಲ. ನೀಡಲಾದ GST ತೆರಿಗೆ ಸರಕುಪಟ್ಟಿ ಅಥವಾ ಪಾವತಿ ಬೇಡಿಕೆಯಲ್ಲ.',
  packetTitle: '{{brand}} ಟ್ರಿಪ್ ಡಾಕ್ಯುಮೆಂಟ್ ಪ್ಯಾಕೆಟ್',
  revision: 'ಪರಿಷ್ಕರಣೆ: {{version}}',
  privateRecord: 'ಖಾಸಗಿ ಅರ್ಜಿ ದಾಖಲೆ. ಸರಕುಪಟ್ಟಿ ಡ್ರಾಫ್ಟ್ ನೀಡಲಾದ ತೆರಿಗೆ ಸರಕುಪಟ್ಟಿ ಅಲ್ಲ.',
  ewayNotice:
    'ಪಕ್ಷ ಒದಗಿಸಿದ ಇ-ವೇ ಪುರಾವೆಗಳು ಸರ್ಕಾರದಿಂದ ಪರಿಶೀಲಿಸಲ್ಪಟ್ಟಿಲ್ಲ; ಸಿಮ್ಯುಲೇಟೆಡ್ ದಾಖಲೆಗಳು ತಪಾಸಣೆಗೆ ಅಮಾನ್ಯವಾಗಿದೆ.',
  roadData: 'ಉಳಿಸಿದ ರಸ್ತೆ ಡೇಟಾ: {{status}}; ಪ್ರವಾಸದ ಆವೃತ್ತಿ {{version}}',
  noDistance: 'ಯಾವುದೇ ಅಧಿಕೃತ ಪ್ರಯಾಣದ ದೂರ ಲಭ್ಯವಿಲ್ಲ.',
  directedDistance: 'ನಿರ್ದೇಶಿಸಿದ ದೂರ: {{distance}} ಕಿಮೀ',
  roadLeg:
    'ಲೆಗ್ {{number}}: {{distance}} m; {{provider}}/{{profile}}; ವೀಕ್ಷಿಸಲಾಗಿದೆ {{at}}; ಮಾರ್ಗ ಆವೃತ್ತಿ {{version}}',
  roadLegUnavailable: 'ಲೆಗ್ {{number}}: {{source}}; ಅಧಿಕೃತ ದೂರ ಲಭ್ಯವಿಲ್ಲ',
  bookedPickup: 'ಬುಕ್ ಮಾಡಿದ ಪಿಕಪ್: {{address}}',
  bookedDelivery: 'ಬುಕ್ ಮಾಡಿದ ವಿತರಣೆ: {{address}}',
  entry: '{{kind}}: {{status}} — {{notice}}',
  goodsHeader: 'ಸರಕು (ಪೈಸೆ)',
  taxHeader: 'ವಿವರಣಾತ್ಮಕ ತೆರಿಗೆ (ಪೈಸೆ)',
  itemHeader: 'ಐಟಂ',
  quantityHeader: 'ಪ್ರಮಾಣ',
  draftOnly: 'ಡ್ರಾಫ್ಟ್ ಮಾತ್ರ',
  issuedBy: 'ಮಾರಾಟಗಾರ ಒದಗಿಸಿದ ವಿವರಗಳು',
  commercialRestricted:
    'ವಾಣಿಜ್ಯ ಸರಕುಪಟ್ಟಿ ಡ್ರಾಫ್ಟ್‌ಗಳು ಖರೀದಿದಾರ ಮತ್ತು ಮಾರಾಟಗಾರರಿಗೆ ಮಾತ್ರ ಗೋಚರಿಸುತ್ತವೆ.',
  sellerDraft: 'ಮಾರಾಟಗಾರ-ಲೇಖಕ ಕರಡು; ನೀಡಲಾದ ತೆರಿಗೆ ಸರಕುಪಟ್ಟಿ ಅಲ್ಲ.',
  noInvoice: 'ಮಾರಾಟಗಾರನು ಸರಕುಪಟ್ಟಿ ಡ್ರಾಫ್ಟ್ ಅನ್ನು ರಚಿಸಿಲ್ಲ.',
  partyPortal: 'ಪಾರ್ಟಿ-ಸರಬರಾಜು ಪೋರ್ಟಲ್ ದಾಖಲೆ. ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆಯು ಸರ್ಕಾರದ ಪರಿಶೀಲನೆಯಲ್ಲ.',
  simulation: 'ಸಿಮ್ಯುಲೇಶನ್ ಮಾತ್ರ. ಸಾರಿಗೆ ತಪಾಸಣೆಗೆ ಅಮಾನ್ಯವಾಗಿದೆ.',
  notRequired: 'ಈ ರವಾನೆಗೆ ಯಾವುದೇ ಇ-ವೇ ಬಿಲ್ ಅಗತ್ಯವಿಲ್ಲ ಎಂದು ಮಾರಾಟಗಾರರು ದಾಖಲಿಸಿದ್ದಾರೆ.',
  decideEway:
    'ಮಾರಾಟಗಾರನು ಅನ್ವಯಿಸುವಿಕೆಯನ್ನು ನಿರ್ಧರಿಸಬೇಕು ಮತ್ತು ಅಗತ್ಯವಿದ್ದರೆ ಕರೆಂಟ್ ಬಿಲ್ ಅನ್ನು ಪೂರೈಸಬೇಕು.',
  noBilty: 'ವಾಹಕವು LR/Bilty ಅನ್ನು ನೀಡಿಲ್ಲ.',
  proofPending: 'ವಿತರಣೆಯನ್ನು ದೃಢೀಕರಿಸಲಾಗಿದೆ; ಇ-ಪಿಒಡಿ ಉತ್ಪಾದನೆ ಬಾಕಿ ಇದೆ.',
  signoffRequired: 'ಖರೀದಿದಾರರ ಸೈನ್-ಆಫ್ ಮತ್ತು ಹ್ಯಾಂಡ್ಆಫ್ ಸಾಕ್ಷ್ಯದ ಅಗತ್ಯವಿದೆ.',
  proofAvailable: '{{brand}} ಖರೀದಿದಾರ-ದೃಢೀಕೃತ ವಿತರಣೆಯ ಪುರಾವೆ; ಸರ್ಕಾರ ನೀಡಿದ ದಾಖಲೆಯಲ್ಲ.',
  roadSafety:
    'ನಿರ್ದೇಶಿತ ಕಾರ್-ಪ್ರೊಫೈಲ್ ರಸ್ತೆ ಡೇಟಾವನ್ನು ಉಳಿಸಲಾಗಿದೆ; ಟ್ರಕ್ ಪ್ರಮಾಣೀಕರಣವಲ್ಲ. ಕವರೇಜ್ ತ್ರಿಜ್ಯವು ಪ್ರತ್ಯೇಕವಾಗಿದೆ.',
  addressIncomplete: 'ವಿಳಾಸ ಅಪೂರ್ಣ',
  legacy: 'ಪರಂಪರೆ',
  unknown: 'ಅಜ್ಞಾತ',
  missing: 'ಕಾಣೆಯಾಗಿದೆ',
  bookedGate:
    '{{address}} | ಗೇಟ್ {{id}} v{{version}} | {{confirmation}} | {{source}} | ಪಿನ್ {{latitude}}, {{longitude}}',
  paise: 'ಪೈಸೆ',
};
export const documentResources = { en, hi, kn };

/** Only known application disclosures. Unknown/human source statements stay original. */
export function translateDocumentNotice(
  value: unknown,
  language?: unknown,
  brand?: string,
) {
  const text = String(value ?? '');
  const t = createDocumentTranslator(language);
  const keys = [
    'commercialRestricted',
    'sellerDraft',
    'noInvoice',
    'partyPortal',
    'simulation',
    'notRequired',
    'decideEway',
    'noBilty',
    'proofPending',
    'signoffRequired',
    'invoiceNotice',
  ] as const;
  for (const key of keys) if (text === en[key]) return t(key);
  if (
    brand &&
    text ===
      `${brand} proof of buyer-confirmed delivery; not a government-issued document.`
  )
    return t('proofAvailable', { brand });
  return text;
}
type Key = keyof typeof en;
type Names<S extends string> =
  S extends `${string}{{${infer Name}}}${infer Rest}`
    ? Name | Names<Rest>
    : never;
type Values<K extends Key> = [Names<(typeof en)[K]>] extends [never]
  ? []
  : [values: Record<Names<(typeof en)[K]>, unknown>];
export function createDocumentTranslator(
  value: unknown = requestPresentationLanguage.getStore(),
) {
  const language = resolvePresentationLanguage(value);
  return <K extends Key>(key: K, ...parameters: Values<K>) => {
    const values = parameters[0] as Record<string, unknown> | undefined;
    return documentResources[language][key].replace(
      /\{\{(\w+)\}\}/g,
      (_, name: string) => String(values?.[name] ?? '—'),
    );
  };
}
