// Explicit shared system templates only. Original/custom records stay verbatim.
// Hindi/Kannada are draft; fluent safety-copy review remains required.
const templates = {
  POOL_MATCH_INVITED: {
    title: 'A road-checked pickup matches your truck',
    body: 'Review the suggested truck and load. Capacity is not reserved; obtain a fresh preview and confirm physical fit before assigning.',
  },
  SPLIT_DELIVERY_PLAN_REMOVED: {
    title: 'Split delivery plan removed',
    body: 'The Buyer restored the original single gate before the advance. Recalculate and approve freight before payment.',
  },
  SPLIT_DELIVERY_PLAN_APPROVED: {
    title: 'Split delivery plan approved',
    body: 'The Buyer approved all delivery allocations before the advance. Refresh the full route and freight before payment.',
  },
  ORDER_PLACED: {
    title: 'Order placed',
    body: 'A new order needs your attention.',
  },
  POOL_ROUTE_UPDATED: {
    title: 'New pickup added to your route',
    body: 'Fleet added a compatible load. Refresh the route before your next cargo action.',
  },
  CONSIGNMENT_DELIVERY_SUBMITTED: {
    title: 'Your delivery is ready for its receipt PIN',
    body: 'Inspect the goods and saved proof. Share this delivery’s PIN only after receipt; successful Driver verification completes it.',
  },
  TRANSPORT_REQUEST_CREATED: {
    title: 'New transport request',
    body: 'A confirmed consignment needs advance dispatch planning.',
  },
  TRANSPORT_REQUEST_AVAILABLE: {
    title: 'New open transport request',
    body: 'A confirmed consignment matches your fleet corridor and is available to claim.',
  },
  CONSIGNMENT_READY_FOR_PICKUP: {
    title: 'Cargo ready for pickup',
    body: 'The seller confirmed cargo packaging at the loading bay.',
  },
  CONSIGNMENT_DELIVERED: {
    title: 'Consignment delivered',
    body: 'This consignment was completed by verified Buyer PIN receipt.',
  },
  SELLER_SELF_DISPATCHED: {
    title: 'Seller dispatched consignment',
    body: 'The seller declared a vehicle and driver for this consignment.',
  },
  SELLER_DELIVERY_SUBMITTED: {
    title: 'Seller submitted delivery',
    body: "Review the seller's delivery proof and confirm receipt.",
  },
  SELLER_CONSIGNMENT_DELIVERED: {
    title: 'Seller consignment delivered',
    body: 'The buyer confirmed this seller-dispatched consignment.',
  },
  TRANSPORT_REQUEST_ACCEPTED: {
    title: 'Transport request accepted',
    body: 'A fleet operator reserved the consignment for advance trip planning.',
  },
  TRANSPORT_REQUEST_CLAIMED: {
    title: 'Transport request planned',
    body: 'A fleet operator added the consignment to a trip.',
  },
  OFFER_MESSAGE_SENT: {
    title: 'New offer message',
    body: 'A business sent a message in an offer conversation.',
  },
  ORDER_CANCELLED: {
    title: 'Order cancelled',
    body: 'An order was cancelled before loading.',
  },
  DRIVER_KYC_SUBMITTED: {
    title: 'Driver documents submitted',
    body: 'A driver submitted demo KYC documents for review.',
  },
  DRIVER_KYC_DEMO_APPROVED: {
    title: 'Driver demo KYC self-approved',
    body: 'A driver completed simulated KYC without official verification.',
  },
  CONSIGNMENT_CANCELLED: {
    title: 'Consignment cancelled',
    body: 'A consignment was cancelled before loading.',
  },
  ASSIGNMENT_CREATED: {
    title: 'Trip assigned',
    body: 'A new driver assignment is ready.',
  },
  TRIP_DELIVERED: {
    title: 'Trip delivered',
    body: 'A trip was confirmed delivered.',
  },
  DELIVERY_SUBMITTED: {
    title: 'Delivery submitted',
    body: 'Delivery evidence is ready for review.',
  },
  LOAD_VARIANCE_RESOLVED: {
    title: 'Load variance resolved',
    body: 'A load variance was resolved.',
  },
  TRIP_EXCEPTION_REPORTED: {
    title: 'Trip exception reported',
    body: 'A driver reported an in-progress trip issue.',
  },
  TRIP_EXCEPTION_RESOLVED: {
    title: 'Trip exception resolved',
    body: 'The fleet resolved a reported trip issue.',
  },
  PREDEPARTURE_ROUTE_RESET: {
    title: 'Predeparture route reset',
    body: 'The Fleet archived the old route. Fresh freight acceptance and road planning are required before dispatch.',
  },
  DESTINATION_CHANGE_REQUESTED: {
    title: 'Delivery gate change needs review',
    body: 'Review the proposed gate. All affected businesses must approve before the booking changes.',
  },
  DESTINATION_CHANGE_UPDATED: {
    title: 'Delivery gate review updated',
    body: 'Refresh the approval record. An applied change requires fresh freight acceptance and route planning.',
  },
  TRIP_CHANGE_REAPPROVAL_REQUIRED: {
    title: 'Trip change needs approval',
    body: 'A driver or truck was changed during this trip. Review the replacement before delivery.',
  },
  TRIP_CHANGE_APPROVED: {
    title: 'Trip change approved',
    body: 'Affected businesses approved the replacement assignment.',
  },
  TRIP_CHANGE_REJECTED: {
    title: 'Trip change rejected',
    body: 'An affected business rejected the replacement. Arrange another assignment before delivery.',
  },
};
const variants = {
  REMOVE: {
    title: 'Pickup released from your route',
    body: 'Fleet released an unpicked load. Refresh the route; do not collect released cargo.',
  },
  REPLAN: {
    title: 'Remaining route updated',
    body: 'Fleet recalculated your remaining route. Refresh before your next cargo action.',
  },
};
const translations = {
  hi: {
    'A road-checked pickup matches your truck':
      'सड़क मार्ग की जाँच के बाद एक पिकअप आपके ट्रक से मेल खाता है',
    'Review the suggested truck and load. Capacity is not reserved; obtain a fresh preview and confirm physical fit before assigning.':
      'सुझाए गए ट्रक और माल की समीक्षा करें। क्षमता आरक्षित नहीं है; आवंटन से पहले नया पूर्वावलोकन लें और माल के भौतिक रूप से फिट होने की पुष्टि करें।',
    'Split delivery plan removed': 'विभाजित डिलीवरी योजना हटाई गई',
    'The Buyer restored the original single gate before the advance. Recalculate and approve freight before payment.':
      'खरीदार ने अग्रिम से पहले मूल एकल गेट बहाल किया। भुगतान से पहले मालभाड़ा दोबारा निकालें और स्वीकृत करें।',
    'Split delivery plan approved': 'विभाजित डिलीवरी योजना स्वीकृत',
    'The Buyer approved all delivery allocations before the advance. Refresh the full route and freight before payment.':
      'खरीदार ने अग्रिम से पहले सभी डिलीवरी आवंटन स्वीकृत किए। भुगतान से पहले पूरा मार्ग और मालभाड़ा रीफ़्रेश करें।',
    'Order placed': 'ऑर्डर दिया गया',
    'A new order needs your attention.': 'नए ऑर्डर पर आपका ध्यान चाहिए।',
    'New pickup added to your route': 'आपके मार्ग में नया पिकअप जोड़ा गया',
    'Fleet added a compatible load. Refresh the route before your next cargo action.':
      'फ़्लीट ने उपयुक्त माल जोड़ा है। माल की अगली कार्रवाई से पहले मार्ग रीफ़्रेश करें।',
    'Your delivery is ready for its receipt PIN':
      'आपकी डिलीवरी प्राप्ति पिन के लिए तैयार है',
    'Inspect the goods and saved proof. Share this delivery’s PIN only after receipt; successful Driver verification completes it.':
      'माल और सहेजे गए सबूत की जाँच करें। माल प्राप्त होने के बाद ही इस डिलीवरी का पिन साझा करें; ड्राइवर का सफल सत्यापन इसे पूरा करता है।',
    'New transport request': 'नया परिवहन अनुरोध',
    'A confirmed consignment needs advance dispatch planning.':
      'पुष्ट खेप के लिए पहले से डिस्पैच योजना चाहिए।',
    'New open transport request': 'नया खुला परिवहन अनुरोध',
    'A confirmed consignment matches your fleet corridor and is available to claim.':
      'पुष्ट खेप आपकी फ़्लीट के कॉरिडोर से मिलती है और लेने के लिए उपलब्ध है।',
    'Cargo ready for pickup': 'माल पिकअप के लिए तैयार',
    'The seller confirmed cargo packaging at the loading bay.':
      'विक्रेता ने लोडिंग जगह पर माल की पैकिंग पुष्ट की।',
    'Consignment delivered': 'खेप की डिलीवरी पूरी',
    'This consignment was completed by verified Buyer PIN receipt.':
      'खरीदार के पिन से प्राप्ति सत्यापित होने पर यह खेप पूरी हुई।',
    'Seller dispatched consignment': 'विक्रेता ने खेप भेजी',
    'The seller declared a vehicle and driver for this consignment.':
      'विक्रेता ने इस खेप के लिए वाहन और ड्राइवर घोषित किया।',
    'Seller submitted delivery': 'विक्रेता ने डिलीवरी जमा की',
    "Review the seller's delivery proof and confirm receipt.":
      'विक्रेता का डिलीवरी सबूत देखकर प्राप्ति की पुष्टि करें।',
    'Seller consignment delivered': 'विक्रेता की खेप की डिलीवरी पूरी',
    'The buyer confirmed this seller-dispatched consignment.':
      'खरीदार ने विक्रेता द्वारा भेजी इस खेप की पुष्टि की।',
    'Transport request accepted': 'परिवहन अनुरोध स्वीकार हुआ',
    'A fleet operator reserved the consignment for advance trip planning.':
      'फ़्लीट संचालक ने आगे की यात्रा योजना के लिए खेप आरक्षित की।',
    'Transport request planned': 'परिवहन अनुरोध की योजना बनी',
    'A fleet operator added the consignment to a trip.':
      'फ़्लीट संचालक ने खेप को यात्रा में जोड़ा।',
    'New offer message': 'प्रस्ताव में नया संदेश',
    'A business sent a message in an offer conversation.':
      'व्यवसाय ने प्रस्ताव की बातचीत में संदेश भेजा।',
    'Order cancelled': 'ऑर्डर रद्द हुआ',
    'An order was cancelled before loading.': 'लोडिंग से पहले ऑर्डर रद्द किया गया।',
    'Driver documents submitted': 'ड्राइवर दस्तावेज़ जमा हुए',
    'A driver submitted demo KYC documents for review.':
      'ड्राइवर ने परीक्षण KYC दस्तावेज़ समीक्षा के लिए जमा किए।',
    'Driver demo KYC self-approved': 'ड्राइवर का परीक्षण KYC स्वयं स्वीकृत',
    'A driver completed simulated KYC without official verification.':
      'ड्राइवर ने बिना आधिकारिक सत्यापन के सिम्युलेटेड KYC पूरा किया।',
    'Consignment cancelled': 'खेप रद्द हुई',
    'A consignment was cancelled before loading.': 'लोडिंग से पहले खेप रद्द की गई।',
    'Trip assigned': 'यात्रा सौंपी गई',
    'A new driver assignment is ready.': 'ड्राइवर का नया सौंपा काम तैयार है।',
    'Trip delivered': 'यात्रा की डिलीवरी पूरी',
    'A trip was confirmed delivered.': 'यात्रा की डिलीवरी पूरी होने की पुष्टि हुई।',
    'Delivery submitted': 'डिलीवरी जमा हुई',
    'Delivery evidence is ready for review.':
      'डिलीवरी सबूत समीक्षा के लिए तैयार हैं।',
    'Load variance resolved': 'लोड के अंतर का समाधान हुआ',
    'A load variance was resolved.': 'लोड के वज़न में अंतर का समाधान हुआ।',
    'Trip exception reported': 'यात्रा की समस्या दर्ज हुई',
    'A driver reported an in-progress trip issue.':
      'ड्राइवर ने जारी यात्रा की समस्या दर्ज की।',
    'Trip exception resolved': 'यात्रा की समस्या हल हुई',
    'The fleet resolved a reported trip issue.':
      'फ़्लीट ने दर्ज यात्रा समस्या हल की।',
    'Predeparture route reset': 'रवानगी से पहले मार्ग रीसेट',
    'The Fleet archived the old route. Fresh freight acceptance and road planning are required before dispatch.':
      'फ़्लीट ने पुराना मार्ग संग्रहित किया। डिस्पैच से पहले नई भाड़ा स्वीकृति और सड़क मार्ग योजना ज़रूरी है।',
    'Delivery gate change needs review': 'डिलीवरी गेट बदलने की समीक्षा चाहिए',
    'Review the proposed gate. All affected businesses must approve before the booking changes.':
      'प्रस्तावित गेट जाँचें। बुकिंग बदलने से पहले सभी प्रभावित व्यवसायों की स्वीकृति चाहिए।',
    'Delivery gate review updated': 'डिलीवरी गेट समीक्षा बदली',
    'Refresh the approval record. An applied change requires fresh freight acceptance and route planning.':
      'स्वीकृति रिकॉर्ड रीफ़्रेश करें। लागू बदलाव के बाद नई भाड़ा स्वीकृति और मार्ग योजना चाहिए।',
    'Trip change needs approval': 'यात्रा बदलाव की स्वीकृति चाहिए',
    'A driver or truck was changed during this trip. Review the replacement before delivery.':
      'इस यात्रा में ड्राइवर या ट्रक बदला गया। डिलीवरी से पहले बदली व्यवस्था की समीक्षा करें।',
    'Trip change approved': 'यात्रा बदलाव स्वीकृत',
    'Affected businesses approved the replacement assignment.':
      'प्रभावित व्यवसायों ने बदली व्यवस्था स्वीकार की।',
    'Trip change rejected': 'यात्रा बदलाव अस्वीकृत',
    'An affected business rejected the replacement. Arrange another assignment before delivery.':
      'प्रभावित व्यवसाय ने बदली व्यवस्था अस्वीकार की। डिलीवरी से पहले दूसरी व्यवस्था करें।',
    'Pickup released from your route': 'आपके मार्ग से अनलदा पिकअप हटाया गया',
    'Fleet released an unpicked load. Refresh the route; do not collect released cargo.':
      'फ़्लीट ने अनलदा माल मार्ग से हटाया है। मार्ग रीफ़्रेश करें; हटाया गया माल न उठाएं।',
    'Remaining route updated': 'बाकी मार्ग अपडेट किया गया',
    'Fleet recalculated your remaining route. Refresh before your next cargo action.':
      'फ़्लीट ने आपका बाकी मार्ग फिर से गणना किया है। अगली माल कार्रवाई से पहले रीफ़्रेश करें।',
    'Operational notification': 'संचालन सूचना',
    'Recorded event: {value0}': 'दर्ज घटना: {value0}',
  },
  kn: {
    'A road-checked pickup matches your truck':
      'ರಸ್ತೆ ಪರಿಶೀಲಿಸಿದ ಪಿಕಪ್ ನಿಮ್ಮ ಟ್ರಕ್‌ಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ',
    'Review the suggested truck and load. Capacity is not reserved; obtain a fresh preview and confirm physical fit before assigning.':
      'ಸೂಚಿಸಿದ ಟ್ರಕ್ ಮತ್ತು ಲೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ. ಸಾಮರ್ಥ್ಯವನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿಲ್ಲ; ಹೊಸ ಪೂರ್ವವೀಕ್ಷಣೆಯನ್ನು ಪಡೆದುಕೊಳ್ಳಿ ಮತ್ತು ನಿಯೋಜಿಸುವ ಮೊದಲು ದೈಹಿಕ ಫಿಟ್ ಅನ್ನು ದೃಢೀಕರಿಸಿ.',
    'Split delivery plan removed': 'ವಿಭಜಿತ ವಿತರಣಾ ಯೋಜನೆಯನ್ನು ತೆಗೆದುಹಾಕಲಾಗಿದೆ',
    'The Buyer restored the original single gate before the advance. Recalculate and approve freight before payment.':
      'ಖರೀದಿದಾರನು ಮುಂಗಡಕ್ಕೆ ಮುಂಚಿತವಾಗಿ ಮೂಲ ಸಿಂಗಲ್ ಗೇಟ್ ಅನ್ನು ಪುನಃಸ್ಥಾಪಿಸಿದನು. ಪಾವತಿಯ ಮೊದಲು ಸರಕು ಸಾಗಣೆಯನ್ನು ಮರು ಲೆಕ್ಕಾಚಾರ ಮಾಡಿ ಮತ್ತು ಅನುಮೋದಿಸಿ.',
    'Split delivery plan approved': 'ವಿಭಜಿತ ವಿತರಣಾ ಯೋಜನೆಯನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ',
    'The Buyer approved all delivery allocations before the advance. Refresh the full route and freight before payment.':
      'ಖರೀದಿದಾರರು ಮುಂಚಿತವಾಗಿ ಎಲ್ಲಾ ವಿತರಣಾ ಹಂಚಿಕೆಗಳನ್ನು ಅನುಮೋದಿಸಿದ್ದಾರೆ. ಪಾವತಿ ಮಾಡುವ ಮೊದಲು ಸಂಪೂರ್ಣ ಮಾರ್ಗ ಮತ್ತು ಸರಕು ಸಾಗಣೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
    'Order placed': 'ಆರ್ಡರ್ ಮಾಡಲಾಗಿದೆ',
    'A new order needs your attention.': 'ಹೊಸ ಆದೇಶಕ್ಕೆ ನಿಮ್ಮ ಗಮನ ಬೇಕು.',
    'New pickup added to your route': 'ನಿಮ್ಮ ಮಾರ್ಗಕ್ಕೆ ಹೊಸ ಪಿಕಪ್ ಸೇರಿಸಲಾಗಿದೆ',
    'Fleet added a compatible load. Refresh the route before your next cargo action.':
      'ಫ್ಲೀಟ್ ಹೊಂದಾಣಿಕೆಯ ಲೋಡ್ ಅನ್ನು ಸೇರಿಸಿದೆ. ನಿಮ್ಮ ಮುಂದಿನ ಸರಕು ಕ್ರಮದ ಮೊದಲು ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
    'Your delivery is ready for its receipt PIN':
      'ನಿಮ್ಮ ವಿತರಣೆಯು ಅದರ ರಶೀದಿ ಪಿನ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ',
    'Inspect the goods and saved proof. Share this delivery’s PIN only after receipt; successful Driver verification completes it.':
      'ಸರಕು ಮತ್ತು ಉಳಿಸಿದ ಪುರಾವೆಗಳನ್ನು ಪರೀಕ್ಷಿಸಿ. ರಶೀದಿಯ ನಂತರ ಮಾತ್ರ ಈ ವಿತರಣೆಯ ಪಿನ್ ಅನ್ನು ಹಂಚಿಕೊಳ್ಳಿ; ಯಶಸ್ವಿ ಚಾಲಕ ಪರಿಶೀಲನೆಯು ಅದನ್ನು ಪೂರ್ಣಗೊಳಿಸುತ್ತದೆ.',
    'New transport request': 'ಹೊಸ ಸಾರಿಗೆ ವಿನಂತಿ',
    'A confirmed consignment needs advance dispatch planning.':
      'ದೃಢೀಕರಿಸಿದ ರವಾನೆಗೆ ಮುಂಚಿತವಾಗಿ ರವಾನೆ ಯೋಜನೆ ಅಗತ್ಯವಿದೆ.',
    'New open transport request': 'ಹೊಸ ಮುಕ್ತ ಸಾರಿಗೆ ವಿನಂತಿ',
    'A confirmed consignment matches your fleet corridor and is available to claim.':
      'ದೃಢೀಕೃತ ರವಾನೆಯು ನಿಮ್ಮ ಫ್ಲೀಟ್ ಕಾರಿಡಾರ್‌ಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ ಮತ್ತು ಕ್ಲೈಮ್ ಮಾಡಲು ಲಭ್ಯವಿದೆ.',
    'Cargo ready for pickup': 'ಸರಕು ಪಿಕಪ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ',
    'The seller confirmed cargo packaging at the loading bay.':
      'ಲೋಡಿಂಗ್ ಕೊಲ್ಲಿಯಲ್ಲಿ ಸರಕು ಪ್ಯಾಕೇಜಿಂಗ್ ಅನ್ನು ಮಾರಾಟಗಾರ ದೃಢಪಡಿಸಿದರು.',
    'Consignment delivered': 'ರವಾನೆಯನ್ನು ತಲುಪಿಸಲಾಗಿದೆ',
    'This consignment was completed by verified Buyer PIN receipt.':
      'ಪರಿಶೀಲಿಸಿದ ಖರೀದಿದಾರರ ಪಿನ್ ರಸೀದಿಯಿಂದ ಈ ರವಾನೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲಾಗಿದೆ.',
    'Seller dispatched consignment': 'ಮಾರಾಟಗಾರ ರವಾನೆಯನ್ನು ರವಾನಿಸಿದ್ದಾರೆ',
    'The seller declared a vehicle and driver for this consignment.':
      'ಮಾರಾಟಗಾರನು ಈ ರವಾನೆಗೆ ವಾಹನ ಮತ್ತು ಚಾಲಕನನ್ನು ಘೋಷಿಸಿದನು.',
    'Seller submitted delivery': 'ಮಾರಾಟಗಾರರು ವಿತರಣೆಯನ್ನು ಸಲ್ಲಿಸಿದ್ದಾರೆ',
    "Review the seller's delivery proof and confirm receipt.":
      'ಮಾರಾಟಗಾರರ ವಿತರಣಾ ಪುರಾವೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ರಶೀದಿಯನ್ನು ದೃಢೀಕರಿಸಿ.',
    'Seller consignment delivered': 'ಮಾರಾಟಗಾರ ರವಾನೆಯನ್ನು ವಿತರಿಸಲಾಗಿದೆ',
    'The buyer confirmed this seller-dispatched consignment.':
      'ಖರೀದಿದಾರರು ಈ ಮಾರಾಟಗಾರ-ರವಾನೆ ಮಾಡಿದ ರವಾನೆಯನ್ನು ದೃಢಪಡಿಸಿದರು.',
    'Transport request accepted': 'ಸಾರಿಗೆ ವಿನಂತಿಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
    'A fleet operator reserved the consignment for advance trip planning.':
      'ನೌಕಾಪಡೆಯ ನಿರ್ವಾಹಕರು ಮುಂಗಡ ಪ್ರವಾಸದ ಯೋಜನೆಗಾಗಿ ರವಾನೆಯನ್ನು ಕಾಯ್ದಿರಿಸಿದ್ದಾರೆ.',
    'Transport request planned': 'ಸಾರಿಗೆ ವಿನಂತಿಯನ್ನು ಯೋಜಿಸಲಾಗಿದೆ',
    'A fleet operator added the consignment to a trip.':
      'ಒಂದು ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ರವಾನೆಯನ್ನು ಪ್ರವಾಸಕ್ಕೆ ಸೇರಿಸಿದ್ದಾರೆ.',
    'New offer message': 'ಹೊಸ ಕೊಡುಗೆ ಸಂದೇಶ',
    'A business sent a message in an offer conversation.':
      'ಆಫರ್ ಸಂಭಾಷಣೆಯಲ್ಲಿ ವ್ಯಾಪಾರವೊಂದು ಸಂದೇಶವನ್ನು ಕಳುಹಿಸಿದೆ.',
    'Order cancelled': 'ಆರ್ಡರ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
    'An order was cancelled before loading.':
      'ಲೋಡ್ ಮಾಡುವ ಮೊದಲು ಆದೇಶವನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
    'Driver documents submitted': 'ಚಾಲಕ ದಾಖಲೆಗಳನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ',
    'A driver submitted demo KYC documents for review.':
      'ಚಾಲಕರೊಬ್ಬರು ಡೆಮೊ KYC ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲನೆಗಾಗಿ ಸಲ್ಲಿಸಿದ್ದಾರೆ.',
    'Driver demo KYC self-approved': 'ಚಾಲಕ ಡೆಮೊ KYC ಸ್ವಯಂ ಅನುಮೋದಿತ',
    'A driver completed simulated KYC without official verification.':
      'ಅಧಿಕೃತ ಪರಿಶೀಲನೆಯಿಲ್ಲದೆ ಚಾಲಕನು ಸಿಮ್ಯುಲೇಟೆಡ್ KYC ಅನ್ನು ಪೂರ್ಣಗೊಳಿಸಿದ್ದಾನೆ.',
    'Consignment cancelled': 'ರವಾನೆ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
    'A consignment was cancelled before loading.':
      'ಲೋಡ್ ಮಾಡುವ ಮೊದಲು ರವಾನೆಯನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
    'Trip assigned': 'ಪ್ರವಾಸವನ್ನು ನಿಯೋಜಿಸಲಾಗಿದೆ',
    'A new driver assignment is ready.': 'ಹೊಸ ಚಾಲಕ ನಿಯೋಜನೆ ಸಿದ್ಧವಾಗಿದೆ.',
    'Trip delivered': 'ಟ್ರಿಪ್ ವಿತರಿಸಲಾಗಿದೆ',
    'A trip was confirmed delivered.': 'ಪ್ರವಾಸವನ್ನು ತಲುಪಿಸಲಾಗಿದೆ ಎಂದು ಖಚಿತಪಡಿಸಲಾಗಿದೆ.',
    'Delivery submitted': 'ವಿತರಣೆಯನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ',
    'Delivery evidence is ready for review.': 'ವಿತರಣಾ ಸಾಕ್ಷ್ಯವು ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾಗಿದೆ.',
    'Load variance resolved': 'ಲೋಡ್ ವ್ಯತ್ಯಾಸವನ್ನು ಪರಿಹರಿಸಲಾಗಿದೆ',
    'A load variance was resolved.': 'ಲೋಡ್ ವ್ಯತ್ಯಾಸವನ್ನು ಪರಿಹರಿಸಲಾಗಿದೆ.',
    'Trip exception reported': 'ಟ್ರಿಪ್ ವಿನಾಯಿತಿ ವರದಿಯಾಗಿದೆ',
    'A driver reported an in-progress trip issue.':
      'ಚಾಲಕರೊಬ್ಬರು ಪ್ರಗತಿಯಲ್ಲಿರುವ ಟ್ರಿಪ್ ಸಮಸ್ಯೆಯನ್ನು ವರದಿ ಮಾಡಿದ್ದಾರೆ.',
    'Trip exception resolved': 'ಪ್ರವಾಸದ ವಿನಾಯಿತಿಯನ್ನು ಪರಿಹರಿಸಲಾಗಿದೆ',
    'The fleet resolved a reported trip issue.':
      'ವರದಿಯಾದ ಟ್ರಿಪ್ ಸಮಸ್ಯೆಯನ್ನು ಫ್ಲೀಟ್ ಪರಿಹರಿಸಿದೆ.',
    'Predeparture route reset': 'ಪೂರ್ವ ನಿರ್ಗಮನ ಮಾರ್ಗವನ್ನು ಮರುಹೊಂದಿಸಲಾಗಿದೆ',
    'The Fleet archived the old route. Fresh freight acceptance and road planning are required before dispatch.':
      'ಫ್ಲೀಟ್ ಹಳೆಯ ಮಾರ್ಗವನ್ನು ಆರ್ಕೈವ್ ಮಾಡಿದೆ. ರವಾನೆಗೆ ಮೊದಲು ತಾಜಾ ಸರಕು ಸ್ವೀಕಾರ ಮತ್ತು ರಸ್ತೆ ಯೋಜನೆ ಅಗತ್ಯವಿದೆ.',
    'Delivery gate change needs review': 'ವಿತರಣಾ ಗೇಟ್ ಬದಲಾವಣೆಯನ್ನು ಪರಿಶೀಲಿಸುವ ಅಗತ್ಯವಿದೆ',
    'Review the proposed gate. All affected businesses must approve before the booking changes.':
      'ಪ್ರಸ್ತಾವಿತ ಗೇಟ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ. ಬುಕಿಂಗ್ ಬದಲಾವಣೆಗಳ ಮೊದಲು ಎಲ್ಲಾ ಬಾಧಿತ ವ್ಯಾಪಾರಗಳು ಅನುಮೋದಿಸಬೇಕು.',
    'Delivery gate review updated': 'ಡೆಲಿವರಿ ಗೇಟ್ ವಿಮರ್ಶೆಯನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ',
    'Refresh the approval record. An applied change requires fresh freight acceptance and route planning.':
      'ಅನುಮೋದನೆ ದಾಖಲೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ. ಅನ್ವಯಿಕ ಬದಲಾವಣೆಗೆ ತಾಜಾ ಸರಕು ಸ್ವೀಕಾರ ಮತ್ತು ಮಾರ್ಗ ಯೋಜನೆ ಅಗತ್ಯವಿರುತ್ತದೆ.',
    'Trip change needs approval': 'ಪ್ರಯಾಣ ಬದಲಾವಣೆಗೆ ಅನುಮೋದನೆಯ ಅಗತ್ಯವಿದೆ',
    'A driver or truck was changed during this trip. Review the replacement before delivery.':
      'ಈ ಪ್ರವಾಸದ ಸಮಯದಲ್ಲಿ ಚಾಲಕ ಅಥವಾ ಟ್ರಕ್ ಅನ್ನು ಬದಲಾಯಿಸಲಾಗಿದೆ. ವಿತರಣೆಯ ಮೊದಲು ಬದಲಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
    'Trip change approved': 'ಪ್ರಯಾಣ ಬದಲಾವಣೆಯನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ',
    'Affected businesses approved the replacement assignment.':
      'ಬಾಧಿತ ವ್ಯಾಪಾರಗಳು ಬದಲಿ ನಿಯೋಜನೆಯನ್ನು ಅನುಮೋದಿಸಿವೆ.',
    'Trip change rejected': 'ಪ್ರಯಾಣ ಬದಲಾವಣೆಯನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
    'An affected business rejected the replacement. Arrange another assignment before delivery.':
      'ಪೀಡಿತ ವ್ಯಾಪಾರವು ಬದಲಿಯನ್ನು ತಿರಸ್ಕರಿಸಿದೆ. ವಿತರಣೆಯ ಮೊದಲು ಮತ್ತೊಂದು ನಿಯೋಜನೆಯನ್ನು ವ್ಯವಸ್ಥೆ ಮಾಡಿ.',
    'Pickup released from your route': 'ನಿಮ್ಮ ಮಾರ್ಗದಿಂದ ಪಿಕಪ್ ಬಿಡುಗಡೆಯಾಗಿದೆ',
    'Fleet released an unpicked load. Refresh the route; do not collect released cargo.':
      'ಫ್ಲೀಟ್ ಆಯ್ಕೆ ಮಾಡದ ಲೋಡ್ ಅನ್ನು ಬಿಡುಗಡೆ ಮಾಡಿದೆ. ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ; ಬಿಡುಗಡೆಯಾದ ಸರಕುಗಳನ್ನು ಸಂಗ್ರಹಿಸಬೇಡಿ.',
    'Remaining route updated': 'ಉಳಿದ ಮಾರ್ಗವನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ',
    'Fleet recalculated your remaining route. Refresh before your next cargo action.':
      'ಫ್ಲೀಟ್ ನಿಮ್ಮ ಉಳಿದ ಮಾರ್ಗವನ್ನು ಮರು ಲೆಕ್ಕಾಚಾರ ಮಾಡಿದೆ. ನಿಮ್ಮ ಮುಂದಿನ ಸರಕು ಕ್ರಮದ ಮೊದಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
    'Operational notification': 'ಕಾರ್ಯಾಚರಣೆಯ ಅಧಿಸೂಚನೆ',
    'Recorded event: {value0}': 'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಈವೆಂಟ್: {value0}',
  },
};

/** Translate only a known event's exact app-owned fields, never arbitrary text. */
export function localizeSystemNotification(input, language) {
  const locale = language === 'hi' || language === 'kn' ? language : 'en';
  const sourceTitle = typeof input.title === 'string' ? input.title : '';
  const sourceBody = typeof input.body === 'string' ? input.body : '';
  const kind =
    typeof input.kind === 'string' && /^[A-Z][A-Z0-9_]{0,80}$/i.test(input.kind)
      ? input.kind.toUpperCase()
      : undefined;
  const variant =
    kind === 'POOL_ROUTE_UPDATED'
      ? Object.values(variants).find(
          (value) => value.title === sourceTitle && value.body === sourceBody,
        )
      : undefined;
  const content =
    variant ??
    (kind && Object.prototype.hasOwnProperty.call(templates, kind)
      ? templates[kind]
      : undefined);
  const titleKnown = !!content && sourceTitle === content.title;
  const bodyKnown = !!content && sourceBody === content.body;
  const derivedTitle =
    !!kind && sourceTitle.toUpperCase() === kind.replaceAll('_', ' ');
  const genericBody =
    !!kind &&
    (sourceBody === `System alert for event ${kind}` ||
      sourceBody === `System alert for event ${kind.toLowerCase()}` ||
      sourceBody === `Update on ${kind.toLowerCase().replaceAll('_', ' ')}`);
  const translate = (source) =>
    locale === 'en' ? source : (translations[locale][source] ?? source);
  return {
    title: titleKnown
      ? translate(content.title)
      : derivedTitle
        ? translate(content ? content.title : 'Operational notification')
        : sourceTitle,
    body: bodyKnown
      ? translate(content.body)
      : genericBody
        ? translate('Recorded event: {value0}').replace('{value0}', kind)
        : sourceBody,
    original: (!titleKnown && !derivedTitle) || (!bodyKnown && !genericBody),
  };
}
export function pushNotificationFallback(language, brand) {
  if (language === 'hi')
    return { title: `${brand} अपडेट`, body: `विवरण के लिए ${brand} खोलें।` };
  if (language === 'kn')
    return { title: `${brand} ನವೀಕರಣ`, body: `ವಿವರಗಳಿಗಾಗಿ ${brand} ತೆರೆಯಿರಿ.` };
  return { title: `${brand} update`, body: `Open ${brand} for details.` };
}
