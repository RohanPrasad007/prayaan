import type { DriverCopyKey } from './catalog';

// Bundled draft Kannada for the explicit app-copy catalogue. Preparation used
// Google Translate on app-owned source text only; terminology overrides are local.
// No runtime translation service or business/customer records are involved.
// Fluent review and physical-device acceptance remain required.
export const kannadaCopy = {
  'GPS update not confirmed. Refresh the stored position before retrying.':
    'GPS ನವೀಕರಣ ದೃಢಪಟ್ಟಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಉಳಿಸಿದ ಸ್ಥಳವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'GPS update is stored locally. Connectivity or server acceptance is still pending.':
    'GPS ನವೀಕರಣ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ಸಂಪರ್ಕ ಅಥವಾ ಸರ್ವರ್ ಸ್ವೀಕೃತಿ ಇನ್ನೂ ಬಾಕಿ ಇದೆ.',
  'Stored locally. Fleet cannot use this fix until the server accepts it.':
    'ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ಸರ್ವರ್ ಸ್ವೀಕರಿಸುವವರೆಗೆ ಫ್ಲೀಟ್ ಈ ಸ್ಥಳವನ್ನು ಬಳಸಲು ಸಾಧ್ಯವಿಲ್ಲ.',
  'Fleet GPS readback is unavailable. Refresh to check the stored position; the trip remains available.':
    'ಫ್ಲೀಟ್‌ನಲ್ಲಿ ಉಳಿಸಿದ GPS ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ. ಪರಿಶೀಲಿಸಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ; ಪ್ರಯಾಣ ಇನ್ನೂ ಲಭ್ಯವಿದೆ.',
  'GPS and connectivity status': 'GPS ಮತ್ತು ಸಂಪರ್ಕದ ಸ್ಥಿತಿ',
  'Upload status not checked': 'ಅಪ್‌ಲೋಡ್ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿಲ್ಲ',
  'Checking location permission': 'ಸ್ಥಳ ಅನುಮತಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ',
  'Waiting for a fresh device fix': 'ಸಾಧನದ ಹೊಸ GPS ಸ್ಥಳಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ',
  'GPS fix captured · uploading': 'GPS ಸ್ಥಳ ಸಿಕ್ಕಿದೆ · ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ',
  'Saved on device · upload pending': 'ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ · ಅಪ್‌ಲೋಡ್ ಬಾಕಿ ಇದೆ',
  'GPS update not confirmed': 'GPS ನವೀಕರಣ ದೃಢಪಟ್ಟಿಲ್ಲ',
  'Location permission granted · a fresh fix is still required':
    'ಸ್ಥಳ ಅನುಮತಿ ಇದೆ · ಹೊಸ GPS ಸ್ಥಳ ಇನ್ನೂ ಅಗತ್ಯವಿದೆ',
  'Location permission not checked': 'ಸ್ಥಳ ಅನುಮತಿಯನ್ನು ಪರಿಶೀಲಿಸಿಲ್ಲ',
  'Location permission not granted': 'ಸ್ಥಳ ಅನುಮತಿ ನೀಡಲಾಗಿಲ್ಲ',
  'Fix captured: {value0}': 'ಸ್ಥಳ ಸಿಕ್ಕ ಸಮಯ: {value0}',
  'Fix age: {value0} seconds': 'ಸ್ಥಳದ ವಯಸ್ಸು: {value0} ಸೆಕೆಂಡುಗಳು',
  'Reported accuracy: ±{value0} m': 'ಸಾಧನ ತಿಳಿಸಿದ ನಿಖರತೆ: ±{value0} ಮೀ',
  'Accuracy unavailable': 'ನಿಖರತೆ ಲಭ್ಯವಿಲ್ಲ',
  'This observation is stale. Capture a new GPS fix before sharing your current position.':
    'ಈ ಸ್ಥಳ ಹಳೆಯದಾಗಿದೆ. ನಿಮ್ಮ ಈಗಿನ ಸ್ಥಾನ ಹಂಚುವ ಮೊದಲು ಹೊಸ GPS ಸ್ಥಳ ಪಡೆಯಿರಿ.',
  'Device reports a simulated location. This is not a verified physical position.':
    'ಸಾಧನವು ಅನುಕರಿಸಿದ ಸ್ಥಳವನ್ನು ತಿಳಿಸಿದೆ. ಇದು ಪರಿಶೀಲಿಸಿದ ನೈಜ ಸ್ಥಾನವಲ್ಲ.',
  'No valid GPS observation is available. Booked gates are not device GPS.':
    'ಮಾನ್ಯ GPS ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ. ಬುಕ್ ಮಾಡಿದ ಗೇಟ್‌ಗಳು ಸಾಧನದ GPS ಸ್ಥಳವಲ್ಲ.',
  'Permission, GPS capture and map tiles do not confirm upload. Only a successful server response confirms this update.':
    'ಅನುಮತಿ, GPS ಸ್ಥಳ ಮತ್ತು ನಕ್ಷೆ ಕಾಣುವುದು ಅಪ್‌ಲೋಡ್ ದೃಢೀಕರಣವಲ್ಲ. ಸರ್ವರ್‌ನ ಯಶಸ್ವಿ ಪ್ರತಿಕ್ರಿಯೆ ಮಾತ್ರ ಈ ನವೀಕರಣವನ್ನು ದೃಢಪಡಿಸುತ್ತದೆ.',
  'Keep this screen open for up to 20 seconds. If no new fix arrives, enable device location and try again.':
    'ಈ ಪರದೆಯನ್ನು 20 ಸೆಕೆಂಡುಗಳವರೆಗೆ ತೆರೆದಿಡಿ. ಹೊಸ ಸ್ಥಳ ಸಿಗದಿದ್ದರೆ ಸಾಧನದ ಸ್ಥಳ ಸೇವೆ ಸಕ್ರಿಯಗೊಳಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Open device settings': 'ಸಾಧನದ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ',
  'Device settings could not be opened. Open location settings manually.':
    'ಸಾಧನದ ಸೆಟ್ಟಿಂಗ್‌ಗಳು ತೆರೆಯಲಿಲ್ಲ. ಸ್ಥಳ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ನೀವೇ ತೆರೆಯಿರಿ.',
  'Review GPS in Sync Queue': 'ಸಿಂಕ್ ಸರದಿಯಲ್ಲಿ GPS ಪರಿಶೀಲಿಸಿ',
  'GPS and Fleet upload': 'GPS ಮತ್ತು ಫ್ಲೀಟ್‌ಗೆ ಅಪ್‌ಲೋಡ್',
  'Open trip GPS controls': 'ಪ್ರಯಾಣದ GPS ನಿಯಂತ್ರಣಗಳನ್ನು ತೆರೆಯಿರಿ',
  'Map loading and GPS upload are separate. A tile error does not change the GPS record above.':
    'ನಕ್ಷೆ ಲೋಡ್ ಮತ್ತು GPS ಅಪ್‌ಲೋಡ್ ಪ್ರತ್ಯೇಕವಾಗಿವೆ. ನಕ್ಷೆಯ ದೋಷವು ಮೇಲಿನ GPS ದಾಖಲೆಯನ್ನು ಬದಲಿಸುವುದಿಲ್ಲ.',
  'Sign in to review this device’s sync queue.':
    'ಈ ಸಾಧನದ ಸಿಂಕ್ ಸರದಿ ಪರಿಶೀಲಿಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  'Fresh GPS will be included in the alert.':
    'ಎಚ್ಚರಿಕೆಯಲ್ಲಿ ತಾಜಾ GPS ಸ್ಥಳ ಸೇರಿಸಲಾಗುತ್ತದೆ.',
  'No fresh GPS. The alert can still be sent without a current position.':
    'ತಾಜಾ GPS ಇಲ್ಲ. ಪ್ರಸ್ತುತ ಸ್ಥಳವಿಲ್ಲದೆಯೂ ಎಚ್ಚರಿಕೆ ಕಳುಹಿಸಬಹುದು.',
  'GPS age: {value0} seconds': 'GPS ವಯಸ್ಸು: {value0} ಸೆಕೆಂಡುಗಳು',
  'Trip location details': 'ಯಾತ್ರೆಯ ಸ್ಥಳದ ವಿವರಗಳು',
  'Incident description': 'ಘಟನೆಯ ವಿವರಣೆ',
  'Remove photo {value0}': 'ಫೋಟೋ {value0} ತೆಗೆದುಹಾಕಿ',
  'Photos attached: {value0}/5 · Uploaded: {value1}':
    'ಲಗತ್ತಿಸಿದ ಫೋಟೋಗಳು: {value0}/5 · ಅಪ್‌ಲೋಡ್ ಆಗಿವೆ: {value1}',
  'Attached photos must finish uploading before this report can be sent.':
    'ಈ ವರದಿಯನ್ನು ಕಳುಹಿಸುವ ಮೊದಲು ಲಗತ್ತಿಸಿದ ಫೋಟೋಗಳ ಅಪ್‌ಲೋಡ್ ಪೂರ್ಣಗೊಳ್ಳಬೇಕು.',
  'Photo upload is not confirmed.': 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ದೃಢಪಟ್ಟಿಲ್ಲ.',
  'Incident reference ends {value0}': 'ಘಟನೆಯ ಉಲ್ಲೇಖದ ಕೊನೆಯ ಅಂಕಿಗಳು {value0}',
  'Server confirmation pending': 'ಸರ್ವರ್ ದೃಢೀಕರಣ ಬಾಕಿಯಿದೆ',
  'This device has not confirmed receipt. Check Sync Queue before retrying.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಸ್ವೀಕೃತಿ ದೃಢಪಟ್ಟಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಸಿಂಕ್ ಸರತಿ ಪರಿಶೀಲಿಸಿ.',

  'Trip records. Refresh for the latest status; pending local milestones are labelled separately.':
    'ಯಾತ್ರೆಯ ದಾಖಲೆಗಳು. ಇತ್ತೀಚಿನ ಸ್ಥಿತಿಗಾಗಿ ನವೀಕರಿಸಿ; ಬಾಕಿ ಇರುವ ಸ್ಥಳೀಯ ಹಂತಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ.',
  'Loading trip records…': 'ಯಾತ್ರೆಯ ದಾಖಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…',
  'Loading alerts…': 'ಎಚ್ಚರಿಕೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…',
  Unread: 'ಓದಿಲ್ಲ',
  'No documents for this trip.': 'ಈ ಯಾತ್ರೆಗೆ ಯಾವುದೇ ದಾಖಲೆಗಳಿಲ್ಲ.',
  'No documents for this consignment.': 'ಈ ಸರಕಿಗೆ ಯಾವುದೇ ದಾಖಲೆಗಳಿಲ್ಲ.',
  'Document details': 'ದಾಖಲೆಯ ವಿವರಗಳು',
  'This document has expired. Refresh documents to check for an updated file.':
    'ಈ ದಾಖಲೆಯ ಅವಧಿ ಮುಗಿದಿದೆ. ನವೀಕರಿಸಿದ ಫೈಲ್ ಪರಿಶೀಲಿಸಲು ದಾಖಲೆಗಳನ್ನು ನವೀಕರಿಸಿ.',
  'No downloadable file is available. Refresh documents or contact Fleet.':
    'ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದಾದ ಫೈಲ್ ಲಭ್ಯವಿಲ್ಲ. ದಾಖಲೆಗಳನ್ನು ನವೀಕರಿಸಿ ಅಥವಾ ಫ್ಲೀಟ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',

  'Buyer delivery PIN': 'ಖರೀದಿದಾರರ ವಿತರಣಾ PIN',
  'Enter this Buyer’s delivery PIN': 'ಈ ಖರೀದಿದಾರರ ವಿತರಣಾ PIN ನಮೂದಿಸಿ',
  'Check delivery status': 'ವಿತರಣೆಯ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ',
  'Check this delivery’s saved proof before retrying the PIN.':
    'PIN ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಈ ವಿತರಣೆಯ ಉಳಿಸಿದ ಪುರಾವೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Ask this Buyer for the current PIN for this exact delivery. Check all six digits.':
    'ಈ ನಿಖರ ವಿತರಣೆಗಾಗಿ ಈ ಖರೀದಿದಾರರಿಂದ ಪ್ರಸ್ತುತ PIN ಕೇಳಿ. ಎಲ್ಲಾ ಆರು ಅಂಕಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'The outcome may be unconfirmed. Refresh this delivery’s status before retrying.':
    'ಫಲಿತಾಂಶ ದೃಢಪಟ್ಟಿಲ್ಲದಿರಬಹುದು. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಈ ವಿತರಣೆಯ ಸ್ಥಿತಿ ನವೀಕರಿಸಿ.',

  'Prepare this Buyer delivery': 'ಈ ಖರೀದಿದಾರರ ವಿತರಣೆಯನ್ನು ಸಿದ್ಧಪಡಿಸಿ',
  'Quantities → Photos and signed proof → This Buyer’s PIN':
    'ಪ್ರಮಾಣಗಳು → ಫೋಟೋಗಳು ಮತ್ತು ಸಹಿ ಮಾಡಿದ ಪುರಾವೆ → ಈ ಖರೀದಿದಾರರ PIN',
  'Required checks: {value0}/{value1}': 'ಅಗತ್ಯ ಪರಿಶೀಲನೆಗಳು: {value0}/{value1}',
  'Required photos attached: {value0}/2 · Server confirmed: {value1}/2':
    'ಅಗತ್ಯ ಫೋಟೋಗಳು ಲಗತ್ತಿಸಲಾಗಿದೆ: {value0}/2 · ಸರ್ವರ್ ದೃಢೀಕರಿಸಿದೆ: {value1}/2',
  'Quantities saved. Continue with the remaining delivery checks; do not record them again.':
    'ಪ್ರಮಾಣಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಉಳಿದ ವಿತರಣಾ ಪರಿಶೀಲನೆಗಳನ್ನು ಮುಂದುವರಿಸಿ; ಅವನ್ನು ಮತ್ತೆ ದಾಖಲಿಸಬೇಡಿ.',
  '1. Delivery quantities': '1. ವಿತರಣೆಯ ಪ್ರಮಾಣಗಳು',
  '2. Photos and signed proof': '2. ಫೋಟೋಗಳು ಮತ್ತು ಸಹಿ ಮಾಡಿದ ಪುರಾವೆ',

  'Edit saved measurement': 'ಉಳಿಸಿದ ಮಾಪನವನ್ನು ಸರಿಪಡಿಸಿ',
  'Previously saved → Your correction': 'ಹಿಂದೆ ಉಳಿಸಿದ್ದು → ನಿಮ್ಮ ತಿದ್ದುಪಡಿ',
  'Not entered': 'ನಮೂದಿಸಿಲ್ಲ',
  '{value0}: {value1} → {value2}': '{value0}: {value1} → {value2}',
  'Cargo weight (kg)': 'ಸರಕಿನ ತೂಕ (ಕೆಜಿ)',
  'Outer packages': 'ಹೊರ ಪ್ಯಾಕೇಜುಗಳು',
  'The previous measurement remains in history. Save this correction before continuing.':
    'ಹಿಂದಿನ ಮಾಪನ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಮುಂದುವರಿಯುವ ಮೊದಲು ಈ ತಿದ್ದುಪಡಿಯನ್ನು ಉಳಿಸಿ.',

  'Optional scale details': 'ಐಚ್ಛಿಕ ತೂಕದ ವಿವರಗಳು',
  '1. Actual scale weight': '1. ನಿಜವಾದ ತೂಕದ ಮಾಪನ',
  '2. Purchased item quantities': '2. ಖರೀದಿಸಿದ ವಸ್ತುಗಳ ಪ್ರಮಾಣ',
  '3. Outer packages': '3. ಹೊರ ಪ್ಯಾಕೇಜುಗಳು',
  'Use the purchased unit shown for each item. This is separate from outer packages and scale weight.':
    'ಪ್ರತಿ ವಸ್ತುವಿಗೆ ತೋರಿಸಿದ ಖರೀದಿಯ ಘಟಕದಲ್ಲಿ ಪ್ರಮಾಣ ನಮೂದಿಸಿ. ಇದು ಹೊರ ಪ್ಯಾಕೇಜುಗಳು ಮತ್ತು ತೂಕದ ಮಾಪನದಿಂದ ಪ್ರತ್ಯೇಕವಾಗಿದೆ.',
  'Count the bags, cartons or other outer packs loaded. Do not enter kilograms here.':
    'ಲೋಡ್ ಮಾಡಿದ ಚೀಲಗಳು, ಪೆಟ್ಟಿಗೆಗಳು ಅಥವಾ ಇತರ ಹೊರ ಪ್ಯಾಕೇಜುಗಳನ್ನು ಎಣಿಸಿ. ಇಲ್ಲಿ ಕಿಲೋಗ್ರಾಂ ನಮೂದಿಸಬೇಡಿ.',
  'Actual outer package count': 'ನಿಜವಾದ ಹೊರ ಪ್ಯಾಕೇಜುಗಳ ಸಂಖ್ಯೆ',
  'Expected: {value0} outer packages': 'ನಿರೀಕ್ಷಿತ: {value0} ಹೊರ ಪ್ಯಾಕೇಜುಗಳು',
  '{value0} outer packages': '{value0} ಹೊರ ಪ್ಯಾಕೇಜುಗಳು',
  'Your inputs are retained. Retry recording when connected.':
    'ನೀವು ನಮೂದಿಸಿದ ಮಾಹಿತಿ ಉಳಿದಿದೆ. ಸಂಪರ್ಕ ಬಂದಾಗ ಮತ್ತೆ ದಾಖಲಿಸಿ.',
  'Attached on this device. Recording uploads photos; server confirmation is still required.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಲಗತ್ತಿಸಲಾಗಿದೆ. ದಾಖಲಿಸುವಾಗ ಫೋಟೋಗಳು ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತವೆ; ಸರ್ವರ್ ದೃಢೀಕರಣ ಇನ್ನೂ ಅಗತ್ಯವಿದೆ.',
  'Check before saving': 'ಉಳಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ',
  'Differences shown above may require review. Check typing and units.':
    'ಮೇಲೆ ತೋರಿಸಿದ ವ್ಯತ್ಯಾಸಗಳಿಗೆ ಪರಿಶೀಲನೆ ಬೇಕಾಗಬಹುದು. ನಮೂದಿಸಿದ ಪ್ರಮಾಣ ಮತ್ತು ಘಟಕಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Item and package counts match their references. The server checks the remaining requirements.':
    'ವಸ್ತು ಮತ್ತು ಪ್ಯಾಕೇಜುಗಳ ಪ್ರಮಾಣಗಳು ಉಲ್ಲೇಖಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗುತ್ತವೆ. ಉಳಿದ ಅವಶ್ಯಕತೆಗಳನ್ನು ಸರ್ವರ್ ಪರಿಶೀಲಿಸುತ್ತದೆ.',

  'Inspection saved':
    '\u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0ca8\u0cc6 \u0c89\u0cb3\u0cbf\u0cb8\u0cb2\u0cbe\u0c97\u0cbf\u0ca6\u0cc6',
  'Inspection saved. Seller PIN and loading authorization remain separate.':
    '\u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0ca8\u0cc6 \u0c89\u0cb3\u0cbf\u0cb8\u0cb2\u0cbe\u0c97\u0cbf\u0ca6\u0cc6. \u0cae\u0cbe\u0cb0\u0cbe\u0c9f\u0c97\u0cbe\u0cb0\u0cb0 PIN \u0cae\u0ca4\u0ccd\u0ca4\u0cc1 \u0cb2\u0ccb\u0ca1\u0cbf\u0c82\u0c97\u0ccd \u0c85\u0ca8\u0cc1\u0cae\u0ca4\u0cbf \u0caa\u0ccd\u0cb0\u0ca4\u0ccd\u0caf\u0cc7\u0c95\u0cb5\u0cbe\u0c97\u0cbf\u0cb5\u0cc6.',
  'Inspection saved; loading pending':
    '\u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0ca8\u0cc6 \u0c89\u0cb3\u0cbf\u0cb8\u0cb2\u0cbe\u0c97\u0cbf\u0ca6\u0cc6; \u0cb2\u0ccb\u0ca1\u0cbf\u0c82\u0c97\u0ccd \u0cac\u0cbe\u0c95\u0cbf',
  'You have {value0} advisory check(s) unchecked. Save this inspection anyway?':
    '{value0} \u0cb8\u0cb2\u0cb9\u0cbe \u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0ca8\u0cc6\u0c97\u0cb3\u0cc1 \u0c89\u0cb3\u0cbf\u0ca6\u0cbf\u0cb5\u0cc6. \u0c86\u0ca6\u0cb0\u0cc2 \u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0ca8\u0cc6 \u0c89\u0cb3\u0cbf\u0cb8\u0cac\u0cc7\u0c95\u0cc7?',
  'Save inspection \u2192':
    '\u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0ca8\u0cc6 \u0c89\u0cb3\u0cbf\u0cb8\u0cbf \u2192',
  'Check loading authorization \u2192':
    '\u0cb2\u0ccb\u0ca1\u0cbf\u0c82\u0c97\u0ccd \u0c85\u0ca8\u0cc1\u0cae\u0ca4\u0cbf \u0caa\u0cb0\u0cbf\u0cb6\u0cc0\u0cb2\u0cbf\u0cb8\u0cbf \u2192',
  '\u2713 All mandatory safety items verified. Loading needs separate authorization.':
    '\u2713 \u0c85\u0c97\u0ca4\u0ccd\u0caf \u0ca4\u0caa\u0cbe\u0cb8\u0ca3\u0cc6\u0c97\u0cb3\u0cc1 \u0caa\u0cc2\u0cb0\u0ccd\u0ca3\u0cb5\u0cbe\u0c97\u0cbf\u0cb5\u0cc6. \u0cb2\u0ccb\u0ca1\u0cbf\u0c82\u0c97\u0ccd\u200c\u0c97\u0cc6 \u0caa\u0ccd\u0cb0\u0ca4\u0ccd\u0caf\u0cc7\u0c95 \u0c85\u0ca8\u0cc1\u0cae\u0ca4\u0cbf \u0cac\u0cc7\u0c95\u0cc1.',
  'Arrival and inspection are available before the Seller PIN. Loading requires verified handover and current pickup checks.':
    'ಮಾರಾಟಗಾರರ PIN ಮೊದಲು ಆಗಮನ ಮತ್ತು ಪರಿಶೀಲನೆ ಲಭ್ಯವಿದೆ. ಲೋಡಿಂಗ್‌ಗೆ ಪರಿಶೀಲಿತ ಹಸ್ತಾಂತರ ಮತ್ತು ಪ್ರಸ್ತುತ ಪಿಕಪ್ ತಪಾಸಣೆ ಅಗತ್ಯವಿದೆ.',
  'Completed stops': 'ಪೂರ್ಣಗೊಂಡ ನಿಲುಗಡೆಗಳು',
  'Seller PIN pending': 'ಮಾರಾಟಗಾರರ PIN ಬಾಕಿಯಿದೆ',
  'Load evidence pending': 'ಲೋಡ್ ಪುರಾವೆ ಬಾಕಿಯಿದೆ',
  'Route version': 'ಮಾರ್ಗದ ಆವೃತ್ತಿ',
  'Trip overview': 'ಪ್ರಯಾಣದ ವಿವರ',
  'Your next step': 'ನಿಮ್ಮ ಮುಂದಿನ ಹಂತ',
  'Continue pooled stop': 'ಹಂಚಿಕೆಯ ನಿಲುಗಡೆ ಮುಂದುವರಿಸಿ',
  'Prepare this delivery': 'ಈ ವಿತರಣೆಯನ್ನು ಸಿದ್ಧಪಡಿಸಿ',
  'Choose this trip’s consignment from your work list.':
    'ಕೆಲಸದ ಪಟ್ಟಿಯಿಂದ ಈ ಪ್ರಯಾಣದ ಸರಕನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Trip stage from server': 'ಸರ್ವರ್‌ನಲ್ಲಿರುವ ಪ್ರಯಾಣದ ಸ್ಥಿತಿ',
  'Saved on device · server confirmation pending':
    'ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ · ಸರ್ವರ್ ದೃಢೀಕರಣ ಬಾಕಿ',
  'Trip stage is saved locally. Refresh to check server confirmation before continuing.':
    'ಪ್ರಯಾಣದ ಹಂತ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ಮುಂದುವರಿಯುವ ಮೊದಲು ಸರ್ವರ್ ದೃಢೀಕರಣ ಪರಿಶೀಲಿಸಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Loading the selected trip…': 'ಆಯ್ಕೆಮಾಡಿದ ಪ್ರಯಾಣ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  'Selected trip is unavailable.': 'ಆಯ್ಕೆಮಾಡಿದ ಪ್ರಯಾಣ ಲಭ್ಯವಿಲ್ಲ.',
  'Trip does not match the selected record.': 'ಪ್ರಯಾಣ ಆಯ್ಕೆಮಾಡಿದ ದಾಖಲೆಗೆ ಹೊಂದುವುದಿಲ್ಲ.',
  'Current pooled route is unavailable or changed. Refresh the trip.':
    'ಪ್ರಸ್ತುತ ಹಂಚಿಕೆಯ ಮಾರ್ಗ ಲಭ್ಯವಿಲ್ಲ ಅಥವಾ ಬದಲಾಗಿದೆ. ಪ್ರಯಾಣ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Trip location': 'ಪ್ರಯಾಣದ ಸ್ಥಳ',
  'Capture & share GPS': 'GPS ಪಡೆದು ಹಂಚಿಕೊಳ್ಳಿ',
  'Position freshness is not upload confirmation.':
    'ಸ್ಥಳದ ತಾಜಾತನವು ಅಪ್‌ಲೋಡ್ ದೃಢೀಕರಣವಲ್ಲ.',
  'No position is available in this view. Capture and share your current GPS with Fleet.':
    'ಈ ಪರದೆಯಲ್ಲಿ ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ. ಪ್ರಸ್ತುತ GPS ಪಡೆದು ಫ್ಲೀಟ್ ಜೊತೆ ಹಂಚಿಕೊಳ್ಳಿ.',
  'GPS permission status is unavailable. Capture GPS to check permission and retry.':
    'GPS ಅನುಮತಿಯ ಸ್ಥಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲು GPS ಪಡೆಯಿರಿ.',
  'GPS saved offline · waiting to upload':
    'GPS ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ · ಅಪ್‌ಲೋಡ್ ಬಾಕಿ',
  'GPS uploaded to Fleet': 'GPS ಫ್ಲೀಟ್‌ಗೆ ಅಪ್‌ಲೋಡ್ ಆಗಿದೆ',
  'Documents & trip details': 'ದಾಖಲೆಗಳು ಮತ್ತು ಪ್ರಯಾಣದ ವಿವರಗಳು',
  'Trip history & incidents': 'ಪ್ರಯಾಣ ಇತಿಹಾಸ ಮತ್ತು ಘಟನೆಗಳು',
  'Trip history is unavailable. Refresh to try again.':
    'ಪ್ರಯಾಣದ ಇತಿಹಾಸ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Other available steps': 'ಇತರ ಲಭ್ಯ ಹಂತಗಳು',
  'No further pickup or delivery steps are needed.':
    'ಮುಂದಿನ ಪಿಕಪ್ ಅಥವಾ ವಿತರಣೆಯ ಹಂತಗಳ ಅಗತ್ಯವಿಲ್ಲ.',
  'Navigate to current stop': 'ಪ್ರಸ್ತುತ ನಿಲುಗಡೆಗೆ ಮಾರ್ಗ ನೋಡಿ',
  'Open delivery summary': 'ವಿತರಣೆಯ ಸಾರಾಂಶ ತೆರೆಯಿರಿ',
  'Verify Buyer delivery PIN': 'ಖರೀದಿದಾರರ ವಿತರಣೆಯ PIN ಪರಿಶೀಲಿಸಿ',
  'Location captured': 'ಸ್ಥಳ ಪಡೆಯಲಾಗಿದೆ',
  'This trip belongs to a different Driver. Work actions are unavailable.':
    'ಈ ಪ್ರಯಾಣ ಬೇರೆ ಚಾಲಕರಿಗೆ ಸೇರಿದೆ. ಕೆಲಸದ ಕ್ರಮಗಳು ಲಭ್ಯವಿಲ್ಲ.',
  'Trip action failed. Refresh the trip before trying again.':
    'ಪ್ರಯಾಣದ ಕ್ರಮ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಪ್ರಯಾಣ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Assignment ended': 'ನಿಯೋಜನೆ ಮುಗಿದಿದೆ',
  'Packages: {value0}': 'ಪ್ಯಾಕೇಜುಗಳು: {value0}',
  'Consignment ID': 'ಸರಕು ID',
  'Assignment status': 'ನಿಯೋಜನೆಯ ಸ್ಥಿತಿ',
  Order: 'ಆರ್ಡರ್',
  'Assignment ended. Refresh work or contact Fleet before continuing.':
    'ನಿಯೋಜನೆ ಮುಗಿದಿದೆ. ಮುಂದುವರಿಯುವ ಮೊದಲು ಕೆಲಸ ರಿಫ್ರೆಶ್ ಮಾಡಿ ಅಥವಾ ಫ್ಲೀಟ್ ಸಂಪರ್ಕಿಸಿ.',
  'Packing allowance': 'ಪ್ಯಾಕಿಂಗ್ ಮೀಸಲು',
  'Saved cargo totals': 'ಉಳಿಸಿದ ಸರಕು ಒಟ್ಟು',
  'Schedule & record details': 'ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ದಾಖಲೆ ವಿವರಗಳು',
  'Assignment is not pickup confirmation.': 'ನಿಯೋಜನೆಯು ಪಿಕಪ್ ದೃಢೀಕರಣವಲ್ಲ.',
  'Assigned vehicle': 'ನಿಯೋಜಿತ ವಾಹನ',
  'Cargo details': 'ಸರಕು ವಿವರಗಳು',
  'No item details were supplied.': 'ವಸ್ತುವಿನ ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ.',
  Quantity: 'ಪ್ರಮಾಣ',
  'Unit unavailable': 'ಘಟಕ ಲಭ್ಯವಿಲ್ಲ',
  'Weight reference': 'ತೂಕದ ಉಲ್ಲೇಖ',
  'Package reference': 'ಪ್ಯಾಕೇಜ್ ಉಲ್ಲೇಖ',
  'No current vehicle details match this assignment.':
    'ಈ ನಿಯೋಜನೆಗೆ ಹೊಂದುವ ಪ್ರಸ್ತುತ ವಾಹನದ ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ.',
  'Could not load this consignment': 'ಈ ಸರಕನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  'Consignment does not match the selected record.':
    'ಸರಕು ಆಯ್ಕೆಮಾಡಿದ ದಾಖಲೆಗೆ ಹೊಂದುವುದಿಲ್ಲ.',
  'This consignment is no longer assigned to this Driver. Refresh work.':
    'ಈ ಸರಕು ಈಗ ಈ ಚಾಲಕರಿಗೆ ನಿಯೋಜಿತವಾಗಿಲ್ಲ. ಕೆಲಸ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Sign in to view your assigned work.': 'ನಿಯೋಜಿತ ಕೆಲಸ ನೋಡಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  'Current work count unavailable': 'ಪ್ರಸ್ತುತ ಕೆಲಸದ ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ',
  'Checking your assignments…': 'ನಿಮ್ಮ ನಿಯೋಜನೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  'Work list refreshed': 'ಕೆಲಸದ ಪಟ್ಟಿ ರಿಫ್ರೆಶ್ ಆಗಿದೆ',
  'Refresh to check the current assignment before continuing.':
    'ಮುಂದುವರಿಯುವ ಮೊದಲು ಪ್ರಸ್ತುತ ನಿಯೋಜನೆ ಪರಿಶೀಲಿಸಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Seller / pickup': 'ಮಾರಾಟಗಾರ / ಪಿಕಪ್',
  'Buyer / delivery': 'ಖರೀದಿದಾರ / ವಿತರಣೆ',
  'Open the route and follow the next stop’s pickup or delivery steps.':
    'ಮಾರ್ಗ ತೆರೆಯಿರಿ ಮತ್ತು ಮುಂದಿನ ನಿಲುಗಡೆಯ ಪಿಕಪ್ ಅಥವಾ ವಿತರಣೆಯ ಹಂತಗಳನ್ನು ಅನುಸರಿಸಿ.',
  'Refresh work': 'ಕೆಲಸ ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'Resume trip': 'ಪ್ರಯಾಣ ಮುಂದುವರಿಸಿ',
  'Review pooled route': 'ಹಂಚಿಕೆಯ ಪ್ರಯಾಣ ಮಾರ್ಗ ಪರಿಶೀಲಿಸಿ',
  'Loading your work…': 'ನಿಮ್ಮ ಕೆಲಸ ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  'Could not load your work': 'ನಿಮ್ಮ ಕೆಲಸ ಲೋಡ್ ಆಗಲಿಲ್ಲ',
  'Work could not be refreshed. Actions are paused until a successful refresh.':
    'ಕೆಲಸ ರಿಫ್ರೆಶ್ ಆಗಲಿಲ್ಲ. ಯಶಸ್ವಿಯಾಗಿ ರಿಫ್ರೆಶ್ ಆಗುವವರೆಗೆ ಕ್ರಮಗಳನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ.',
  'Showing the last successful work check.':
    'ಕೊನೆಯ ಯಶಸ್ವಿ ಕೆಲಸ ಪರಿಶೀಲನೆಯನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ.',
  'Next stop': 'ಮುಂದಿನ ನಿಲುಗಡೆ',
  'Next stop unavailable. Open the route to check current stops.':
    'ಮುಂದಿನ ನಿಲುಗಡೆ ಲಭ್ಯವಿಲ್ಲ. ಪ್ರಸ್ತುತ ನಿಲುಗಡೆಗಳನ್ನು ನೋಡಲು ಮಾರ್ಗ ತೆರೆಯಿರಿ.',
  'No pending route stops': 'ಮಾರ್ಗದಲ್ಲಿ ಬಾಕಿ ನಿಲುಗಡೆಗಳಿಲ್ಲ',
  'Alerts unavailable': 'ಎಚ್ಚರಿಕೆಗಳು ಲಭ್ಯವಿಲ್ಲ',
  'Alerts · {value0} unread': 'ಎಚ್ಚರಿಕೆಗಳು · {value0} ಓದಿಲ್ಲ',
  'Driver profile does not match this account. Refresh or sign in again.':
    'ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಈ ಖಾತೆಗೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ. ರಿಫ್ರೆಶ್ ಮಾಡಿ ಅಥವಾ ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  'Assignment ownership is unavailable. Refresh your work list.':
    'ನಿಯೋಜನೆಯ ಚಾಲಕ ಖಚಿತವಾಗಿಲ್ಲ. ನಿಮ್ಮ ಕೆಲಸದ ಪಟ್ಟಿ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Current trip does not match this Driver.':
    'ಪ್ರಸ್ತುತ ಪ್ರಯಾಣ ಈ ಚಾಲಕನಿಗೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.',
  'Work is assigned. Choose a consignment in your work queue.':
    'ಕೆಲಸ ನಿಯೋಜಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಕೆಲಸದ ಪಟ್ಟಿಯಲ್ಲಿ ಸರಿಯಾದ ಸರಕನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.',
  'Refresh work to check for new assignments.':
    'ಹೊಸ ನಿಯೋಜನೆಗಳನ್ನು ನೋಡಲು ಕೆಲಸ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Vehicle details unavailable': 'ವಾಹನ ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ',
  'Current assignments: {value0}': 'ಪ್ರಸ್ತುತ ನಿಯೋಜನೆಗಳು: {value0}',
  'Trip ID ends {value0}': 'ಪ್ರಯಾಣ ID ಕೊನೆಯ ಅಕ್ಷರಗಳು {value0}',
  'Current server status': 'ಪ್ರಸ್ತುತ ಸರ್ವರ್ ಸ್ಥಿತಿ',
  'Go on duty': 'ಕರ್ತವ್ಯ ಪ್ರಾರಂಭಿಸಿ',
  'Take a break': 'ವಿರಾಮ ತೆಗೆದುಕೊಳ್ಳಿ',
  'Go off duty': 'ಕರ್ತವ್ಯ ಮುಗಿಸಿ',
  'Close availability': 'ಲಭ್ಯತೆ ಮುಚ್ಚಿ',
  'Off duty is blocked while a trip is active.':
    'ಪ್ರಯಾಣ ಸಕ್ರಿಯವಾಗಿರುವಾಗ ಕರ್ತವ್ಯ ಮುಗಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.',
  'Status saved on server': 'ಸ್ಥಿತಿ ಸರ್ವರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ',
  'Could not confirm the new status. Refresh work before changing availability again.':
    'ಹೊಸ ಸ್ಥಿತಿಯನ್ನು ಖಚಿತಪಡಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಲಭ್ಯತೆ ಮತ್ತೆ ಬದಲಿಸುವ ಮೊದಲು ಕೆಲಸ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Availability changes are unavailable until work is refreshed.':
    'ಕೆಲಸ ರಿಫ್ರೆಶ್ ಆಗುವವರೆಗೆ ಲಭ್ಯತೆ ಬದಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.',
  'Status changes are saved by the server; they do not confirm that Fleet has read a notification.':
    'ಸ್ಥಿತಿ ಬದಲಾವಣೆಗಳು ಸರ್ವರ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ; ಫ್ಲೀಟ್ ಸೂಚನೆಯನ್ನು ಓದಿದೆ ಎಂಬುದನ್ನು ಇದು ಖಚಿತಪಡಿಸುವುದಿಲ್ಲ.',
  'The submission outcome is unconfirmed. Refresh document status before retrying.':
    'ಸಲ್ಲಿಕೆಯ ಫಲಿತಾಂಶ ಖಚಿತವಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ದಾಖಲೆ ಸ್ಥಿತಿ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'The upload outcome is unconfirmed. Refresh document status before retrying.':
    'ಅಪ್‌ಲೋಡ್ ಫಲಿತಾಂಶ ಖಚಿತವಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ದಾಖಲೆ ಸ್ಥಿತಿ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Fleet: {value0}': 'ಫ್ಲೀಟ್: {value0}',
  '1. Email': '1. ಇಮೇಲ್',
  '2. Email code': '2. ಇಮೇಲ್ ಕೋಡ್',
  'Send email code': 'ಇಮೇಲ್ ಕೋಡ್ ಕಳುಹಿಸಿ',
  'Sign in': 'ಸೈನ್ ಇನ್ ಮಾಡಿ',
  'New Driver? Activate with Fleet code': 'ಹೊಸ ಚಾಲಕರೇ? ಫ್ಲೀಟ್ ಕೋಡ್‌ನಿಂದ ಸಕ್ರಿಯಗೊಳಿಸಿ',
  'Use email sign-in': 'ಇಮೇಲ್ ಮೂಲಕ ಸೈನ್ ಇನ್ ಮಾಡಿ',
  'Fleet activation uses 32 letters/numbers. Your email sign-in code has 6 digits.':
    'ಫ್ಲೀಟ್ ಸಕ್ರಿಯಗೊಳಿಸುವ ಕೋಡ್‌ನಲ್ಲಿ 32 ಅಕ್ಷರಗಳು/ಅಂಕಗಳು ಇರುತ್ತವೆ. ಇಮೇಲ್ ಸೈನ್ ಇನ್ ಕೋಡ್‌ನಲ್ಲಿ 6 ಅಂಕಗಳು ಇರುತ್ತವೆ.',
  'Paste your Fleet activation code. Do not enter the 6-digit email code here.':
    'ನಿಮ್ಮ ಫ್ಲೀಟ್ ಸಕ್ರಿಯಗೊಳಿಸುವ ಕೋಡ್ ಅಂಟಿಸಿ. ಇಲ್ಲಿ 6 ಅಂಕಿಯ ಇಮೇಲ್ ಕೋಡ್ ನಮೂದಿಸಬೇಡಿ.',
  'Email sign-in code': 'ಇಮೇಲ್ ಸೈನ್ ಇನ್ ಕೋಡ್',
  'Paste or type all 6 digits from your email.':
    'ನಿಮ್ಮ ಇಮೇಲ್‌ನ ಎಲ್ಲಾ 6 ಅಂಕಿಗಳನ್ನು ಅಂಟಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',
  'Could not sign in': 'ಸೈನ್ ಇನ್ ಆಗಲಿಲ್ಲ',
  'Review & upload documents': 'ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
  'Required uploads: {value0} of {value1}':
    'ಅಗತ್ಯ ಅಪ್‌ಲೋಡ್‌ಗಳು: {value1} ರಲ್ಲಿ {value0}',
  'Upload in progress…': 'ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  'Retry upload': 'ಅಪ್‌ಲೋಡ್ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  'Replace document': 'ದಾಖಲೆ ಬದಲಿಸಿ',
  'Document review reason unavailable. Refresh or contact Fleet.':
    'ದಾಖಲೆ ಪರಿಶೀಲನೆಯ ಕಾರಣ ಲಭ್ಯವಿಲ್ಲ. ರಿಫ್ರೆಶ್ ಮಾಡಿ ಅಥವಾ ಫ್ಲೀಟ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'Review status is unknown. Refresh before changing documents.':
    'ಪರಿಶೀಲನೆಯ ಸ್ಥಿತಿ ತಿಳಿದಿಲ್ಲ. ದಾಖಲೆ ಬದಲಿಸುವ ಮೊದಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Required photos are uploaded. Submit them for review.':
    'ಅಗತ್ಯ ಫೋಟೋಗಳು ಅಪ್‌ಲೋಡ್ ಆಗಿವೆ. ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಿ.',
  'Upload the two required photos, then submit for review.':
    'ಎರಡು ಅಗತ್ಯ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ, ನಂತರ ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಿ.',
  'Refresh document status': 'ದಾಖಲೆ ಸ್ಥಿತಿ ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'Submit documents': 'ದಾಖಲೆಗಳನ್ನು ಸಲ್ಲಿಸಿ',
  'Resubmit documents': 'ದಾಖಲೆಗಳನ್ನು ಮತ್ತೆ ಸಲ್ಲಿಸಿ',
  'Document preview: {value0}': 'ದಾಖಲೆ ಪೂರ್ವವೀಕ್ಷಣೆ: {value0}',
  'Selected image is not saved yet': 'ಆಯ್ಕೆ ಮಾಡಿದ ಚಿತ್ರ ಇನ್ನೂ ಉಳಿಸಲಾಗಿಲ್ಲ',
  'Review details & references': 'ಪರಿಶೀಲನೆ ವಿವರಗಳು ಮತ್ತು ಉಲ್ಲೇಖಗಳು',
  'No preview on this device. The uploaded server record is retained.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಪೂರ್ವವೀಕ್ಷಣೆ ಇಲ್ಲ. ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಸರ್ವರ್ ದಾಖಲೆ ಉಳಿದಿದೆ.',
  'Upload saved. Refresh to check the latest review status.':
    'ಅಪ್‌ಲೋಡ್ ಉಳಿಸಲಾಗಿದೆ. ಇತ್ತೀಚಿನ ಪರಿಶೀಲನೆ ಸ್ಥಿತಿ ನೋಡಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Dial {value0} manually on a phone. No call was placed by this app.':
    'ನಿಮ್ಮ ಫೋನ್‌ನಿಂದ {value0} ಸಂಖ್ಯೆಗೆ ಕೈಯಾರೆ ಕರೆ ಮಾಡಿ. ಈ ಅಪ್ಲಿಕೇಶನ್ ಯಾವುದೇ ಕರೆ ಮಾಡಿಲ್ಲ.',
  'Open or share trip document': 'ಪ್ರಯಾಣದ ದಾಖಲೆಯನ್ನು ತೆರೆಯಿರಿ ಅಥವಾ ಹಂಚಿಕೊಳ್ಳಿ',
  'Open documents in the Android or iOS Driver app. Web preview supports the manifest only.':
    'Android ಅಥವಾ iOS Driver ಅಪ್ಲಿಕೇಶನ್‌ನಲ್ಲಿ ದಾಖಲೆಗಳನ್ನು ತೆರೆಯಿರಿ. ವೆಬ್ ಪೂರ್ವವೀಕ್ಷಣೆಯಲ್ಲಿ ದಾಖಲೆಗಳ ಪಟ್ಟಿ ಮಾತ್ರ ಲಭ್ಯವಿದೆ.',
  'Install the latest Driver development build to save offline documents.':
    'ಆಫ್‌ಲೈನ್ ದಾಖಲೆಗಳನ್ನು ಉಳಿಸಲು ಇತ್ತೀಚಿನ Driver ಅಭಿವೃದ್ಧಿ ಬಿಲ್ಡ್ ಸ್ಥಾಪಿಸಿ.',
  'Install the latest Driver development build to open documents.':
    'ದಾಖಲೆಗಳನ್ನು ತೆರೆಯಲು ಇತ್ತೀಚಿನ Driver ಅಭಿವೃದ್ಧಿ ಬಿಲ್ಡ್ ಸ್ಥಾಪಿಸಿ.',
  'Document opening/sharing is unavailable on this device.':
    'ಈ ಸಾಧನದಲ್ಲಿ ದಾಖಲೆ ತೆರೆಯುವ ಅಥವಾ ಹಂಚಿಕೊಳ್ಳುವ ಸೌಲಭ್ಯ ಲಭ್ಯವಿಲ್ಲ.',
  'App language stays on this device. Save it separately for future account emails and alerts.':
    'ಅಪ್ಲಿಕೇಶನ್ ಭಾಷೆ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಮುಂದಿನ ಖಾತೆ ಇಮೇಲ್‌ಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳಿಗಾಗಿ ಅದನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಉಳಿಸಿ.',
  'Use this language for emails and alerts': 'ಇಮೇಲ್‌ಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಈ ಭಾಷೆ ಬಳಸಿ',
  'Saving email and alert language…': 'ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
  'Email and alert language saved.': 'ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗಿದೆ.',
  'Could not save email and alert language. Retry explicitly.':
    'ಇಮೇಲ್ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಭಾಷೆ ಉಳಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Location is on, but no fresh GPS fix was received. Keep this screen open, update the device location and try again.':
    'ಸ್ಥಳ ಆನ್ ಆಗಿದೆ, ಆದರೆ ಯಾವುದೇ ಹೊಸ GPS ಫಿಕ್ಸ್ ಅನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿಲ್ಲ. ಈ ಪರದೆಯನ್ನು ತೆರೆದಿಡಿ, ಸಾಧನದ ಸ್ಥಳವನ್ನು ನವೀಕರಿಸಿ ಮತ್ತು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Pickup quantities saved': 'ಪಿಕಪ್ ಪ್ರಮಾಣವನ್ನು ಉಳಿಸಲಾಗಿದೆ',
  'No measurement review is required. Request departure after all pickup checks pass.':
    'ಯಾವುದೇ ಮಾಪನ ವಿಮರ್ಶೆ ಅಗತ್ಯವಿಲ್ಲ. ಎಲ್ಲಾ ಪಿಕಪ್ ಚೆಕ್‌ಗಳು ಪಾಸ್ ಆದ ನಂತರ ನಿರ್ಗಮನವನ್ನು ವಿನಂತಿಸಿ.',
  'Pickup quantities are saved. Refresh the recorded load to check its assessment.':
    'ಪಿಕಪ್ ಪ್ರಮಾಣಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಅದರ ಮೌಲ್ಯಮಾಪನವನ್ನು ಪರಿಶೀಲಿಸಲು ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಲೋಡ್ ಅನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  '{value0}\n\nCheck these actual values before saving. The server will validate the measurement.':
    '{value0}\n\nಉಳಿಸುವ ಮೊದಲು ಈ ನಿಜವಾದ ಮೌಲ್ಯಗಳನ್ನು ಪರಿಶೀಲಿಸಿ. ಸರ್ವರ್ ಮಾಪನವನ್ನು ಮೌಲ್ಯೀಕರಿಸುತ್ತದೆ.',
  'PHOTO UPLOADED': 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ',
  'This pickup measurement is saved. You can correct it before completing pickup when Edit saved pickup is available.':
    'ಈ ಪಿಕಪ್ ಮಾಪನವನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಸಂಪಾದಿಸಿ ಉಳಿಸಿದ ಪಿಕಪ್ ಲಭ್ಯವಿದ್ದಾಗ ಪಿಕಪ್ ಪೂರ್ಣಗೊಳಿಸುವ ಮೊದಲು ನೀವು ಅದನ್ನು ಸರಿಪಡಿಸಬಹುದು.',
  'DELIVERY RECEIPT PENDING': 'ಡೆಲಿವರಿ ರಶೀದಿ ಬಾಕಿ ಉಳಿದಿದೆ',
  'DELIVERY PIN REQUIRED': 'ಡೆಲಿವರಿ ಪಿನ್ ಅಗತ್ಯವಿದೆ',
  'VERIFY BUYER DELIVERY PIN': 'ಖರೀದಿದಾರರ ವಿತರಣಾ ಪಿನ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ',
  'Delivery is saved on the server. Verify this Buyer’s delivery PIN to complete receipt. No additional Buyer confirmation is required.':
    'ವಿತರಣೆಯನ್ನು ಸರ್ವರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ರಸೀದಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಈ ಖರೀದಿದಾರರ ವಿತರಣಾ ಪಿನ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ. ಯಾವುದೇ ಹೆಚ್ಚುವರಿ ಖರೀದಿದಾರರ ದೃಢೀಕರಣದ ಅಗತ್ಯವಿಲ್ಲ.',
  'Your delivery is ready for its receipt PIN':
    'ನಿಮ್ಮ ವಿತರಣೆಯು ಅದರ ರಶೀದಿ ಪಿನ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  'Inspect the goods and saved proof. Share this delivery’s PIN only after receipt; successful Driver verification completes it.':
    'ಸರಕು ಮತ್ತು ಉಳಿಸಿದ ಪುರಾವೆಗಳನ್ನು ಪರೀಕ್ಷಿಸಿ. ರಶೀದಿಯ ನಂತರ ಮಾತ್ರ ಈ ವಿತರಣೆಯ ಪಿನ್ ಅನ್ನು ಹಂಚಿಕೊಳ್ಳಿ; ಯಶಸ್ವಿ ಚಾಲಕ ಪರಿಶೀಲನೆಯು ಅದನ್ನು ಪೂರ್ಣಗೊಳಿಸುತ್ತದೆ.',
  'This consignment was completed by verified Buyer PIN receipt.':
    'ಪರಿಶೀಲಿಸಿದ ಖರೀದಿದಾರರ ಪಿನ್ ರಸೀದಿಯಿಂದ ಈ ರವಾನೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲಾಗಿದೆ.',
  'A road-checked pickup matches your truck':
    'ರಸ್ತೆ ಪರಿಶೀಲಿಸಿದ ಪಿಕಪ್ ನಿಮ್ಮ ಟ್ರಕ್‌ಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ',
  'Review the suggested truck and load. Capacity is not reserved; obtain a fresh preview and confirm physical fit before assigning.':
    'ಸೂಚಿಸಿದ ಟ್ರಕ್ ಮತ್ತು ಲೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ. ಸಾಮರ್ಥ್ಯವನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿಲ್ಲ; ಹೊಸ ಪೂರ್ವವೀಕ್ಷಣೆಯನ್ನು ಪಡೆದುಕೊಳ್ಳಿ ಮತ್ತು ನಿಯೋಜಿಸುವ ಮೊದಲು ದೈಹಿಕ ಫಿಟ್ ಅನ್ನು ದೃಢೀಕರಿಸಿ.',
  'Goods received at this gate. Its receipt is complete; no additional Buyer email confirmation is required.':
    'ಈ ದ್ವಾರದಲ್ಲಿ ಸರಕುಗಳನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಅದರ ರಶೀದಿ ಪೂರ್ಣಗೊಂಡಿದೆ; ಯಾವುದೇ ಹೆಚ್ಚುವರಿ ಖರೀದಿದಾರ ಇಮೇಲ್ ದೃಢೀಕರಣದ ಅಗತ್ಯವಿಲ್ಲ.',
  'Delivery complete': 'ವಿತರಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ',
  'Goods received. This delivery is complete; no additional Buyer confirmation is required.':
    'ಸರಕುಗಳನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಈ ವಿತರಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ; ಯಾವುದೇ ಹೆಚ್ಚುವರಿ ಖರೀದಿದಾರರ ದೃಢೀಕರಣದ ಅಗತ್ಯವಿಲ್ಲ.',
  'This Buyer’s PIN was verified earlier, but final receipt needs reviewed reconciliation. Do not request another PIN or upload the saved proof again.':
    'ಈ ಖರೀದಿದಾರರ ಪಿನ್ ಅನ್ನು ಮೊದಲೇ ಪರಿಶೀಲಿಸಲಾಗಿದೆ, ಆದರೆ ಅಂತಿಮ ರಸೀದಿಯನ್ನು ಪರಿಶೀಲಿಸುವ ಸಮನ್ವಯದ ಅಗತ್ಯವಿದೆ. ಮತ್ತೊಂದು ಪಿನ್ ಅನ್ನು ವಿನಂತಿಸಬೇಡಿ ಅಥವಾ ಉಳಿಸಿದ ಪುರಾವೆಯನ್ನು ಮತ್ತೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಬೇಡಿ.',
  'Successful Driver verification of this Buyer’s PIN confirms goods received and completes this exact delivery. Other deliveries and payment remain separate.':
    'ಈ ಖರೀದಿದಾರರ ಪಿನ್‌ನ ಯಶಸ್ವಿ ಚಾಲಕ ಪರಿಶೀಲನೆಯು ಸರಕುಗಳನ್ನು ಸ್ವೀಕರಿಸುವುದನ್ನು ಖಚಿತಪಡಿಸುತ್ತದೆ ಮತ್ತು ಈ ನಿಖರವಾದ ವಿತರಣೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸುತ್ತದೆ. ಇತರ ವಿತರಣೆಗಳು ಮತ್ತು ಪಾವತಿ ಪ್ರತ್ಯೇಕವಾಗಿ ಉಳಿಯುತ್ತದೆ.',
  'PIN VERIFIED · RECEIPT REVIEW REQUIRED':
    'ಪಿನ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ · ರಶೀದಿ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ',
  'All receiver PINs are verified. Any earlier pending receipts need reviewed reconciliation; do not request another PIN.':
    'ಎಲ್ಲಾ ರಿಸೀವರ್ ಪಿನ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ಯಾವುದೇ ಮುಂಚಿನ ಬಾಕಿಯಿರುವ ರಸೀದಿಗಳಿಗೆ ಮರುಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ; ಮತ್ತೊಂದು ಪಿನ್ ಅನ್ನು ವಿನಂತಿಸಬೇಡಿ.',
  'Each gate’s verified Buyer PIN is its final receipt. The parent completes after all required drops and quantity reconciliation. Receipt does not confirm payment or an official document.':
    'ಪ್ರತಿ ಗೇಟ್‌ನ ಪರಿಶೀಲಿಸಿದ ಖರೀದಿದಾರರ ಪಿನ್ ಅದರ ಅಂತಿಮ ರಸೀದಿಯಾಗಿದೆ. ಅಗತ್ಯವಿರುವ ಎಲ್ಲಾ ಹನಿಗಳು ಮತ್ತು ಪ್ರಮಾಣ ಸಮನ್ವಯದ ನಂತರ ಪೋಷಕರು ಪೂರ್ಣಗೊಳಿಸುತ್ತಾರೆ. ರಶೀದಿಯು ಪಾವತಿ ಅಥವಾ ಅಧಿಕೃತ ದಾಖಲೆಯನ್ನು ದೃಢೀಕರಿಸುವುದಿಲ್ಲ.',
  'Refresh this Buyer’s delivery before verifying its PIN.':
    'ಅದರ ಪಿನ್ ಪರಿಶೀಲಿಸುವ ಮೊದಲು ಈ ಖರೀದಿದಾರನ ವಿತರಣೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'This delivery proof changed. Refresh this Buyer before verifying its PIN.':
    'ಈ ವಿತರಣಾ ಪುರಾವೆ ಬದಲಾಗಿದೆ. ಅದರ PIN ಅನ್ನು ಪರಿಶೀಲಿಸುವ ಮೊದಲು ಈ ಖರೀದಿದಾರನನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Select the exact delivery from Current Pooled Stops.':
    'ಪ್ರಸ್ತುತ ಪೂಲ್ಡ್ ಸ್ಟಾಪ್‌ಗಳಿಂದ ನಿಖರವಾದ ವಿತರಣೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Selected delivery is not on this trip. Refresh its booked stops.':
    'ಆಯ್ಕೆಮಾಡಿದ ವಿತರಣೆಯು ಈ ಪ್ರವಾಸದಲ್ಲಿಲ್ಲ. ಅದರ ಕಾಯ್ದಿರಿಸಿದ ನಿಲ್ದಾಣಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Open delivery verification from its assigned trip.':
    'ಅದರ ನಿಯೋಜಿತ ಪ್ರವಾಸದಿಂದ ವಿತರಣಾ ಪರಿಶೀಲನೆಯನ್ನು ತೆರೆಯಿರಿ.',
  'Refresh this delivery before verifying its PIN.':
    'ಇದರ ಪಿನ್ ಅನ್ನು ಪರಿಶೀಲಿಸುವ ಮೊದಲು ಈ ವಿತರಣೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Handover verified': 'ಹಸ್ತಾಂತರವನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'This Buyer’s PIN is verified. Quantities and photos are already saved. Buyer final sign-off remains separate.':
    'ಈ ಖರೀದಿದಾರರ ಪಿನ್ ಅನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ಪ್ರಮಾಣಗಳು ಮತ್ತು ಫೋಟೋಗಳನ್ನು ಈಗಾಗಲೇ ಉಳಿಸಲಾಗಿದೆ. ಖರೀದಿದಾರರ ಅಂತಿಮ ಸೈನ್-ಆಫ್ ಪ್ರತ್ಯೇಕವಾಗಿ ಉಳಿದಿದೆ.',
  'CONTINUE TO POOLED STOPS': 'ಪೂಲ್ಡ್ ಸ್ಟಾಪ್‌ಗಳಿಗೆ ಮುಂದುವರಿಯಿರಿ',
  'Opening this trip’s per-Buyer delivery steps…':
    'ಈ ಪ್ರವಾಸದ ಪ್ರತಿ ಖರೀದಿದಾರರ ವಿತರಣಾ ಹಂತಗಳನ್ನು ತೆರೆಯಲಾಗುತ್ತಿದೆ...',
  'HANDOVER VERIFIED · BUYER SIGN-OFF PENDING':
    'ಹಸ್ತಾಂತರವನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ · ಖರೀದಿದಾರರ ಸೈನ್-ಆಫ್ ಬಾಕಿ ಉಳಿದಿದೆ',
  'Next Buyer delivery · {value0}': 'ಮುಂದಿನ ಖರೀದಿದಾರರ ವಿತರಣೆ · {value0}',
  'Load saved · no measurement review needed':
    'ಲೋಡ್ ಉಳಿಸಲಾಗಿದೆ · ಯಾವುದೇ ಅಳತೆ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿಲ್ಲ',
  'Your pickup measurement is saved. No Fleet measurement review is required. Tap Back to pooled stops, then Complete pickup & continue.':
    'ನಿಮ್ಮ ಪಿಕಪ್ ಅಳತೆಯನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಫ್ಲೀಟ್ ಮಾಪನ ವಿಮರ್ಶೆ ಅಗತ್ಯವಿಲ್ಲ. ಪೂಲ್ ಮಾಡಲಾದ ನಿಲ್ದಾಣಗಳಿಗೆ ಹಿಂತಿರುಗಿ ಟ್ಯಾಪ್ ಮಾಡಿ, ನಂತರ ಪಿಕಪ್ ಪೂರ್ಣಗೊಳಿಸಿ ಮತ್ತು ಮುಂದುವರಿಸಿ.',
  'Your pickup measurement is saved. No Fleet measurement review is required. Continue with the remaining pickup checks.':
    'ನಿಮ್ಮ ಪಿಕಪ್ ಅಳತೆಯನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಫ್ಲೀಟ್ ಮಾಪನ ವಿಮರ್ಶೆ ಅಗತ್ಯವಿಲ್ಲ. ಉಳಿದ ಪಿಕಪ್ ಚೆಕ್‌ಗಳೊಂದಿಗೆ ಮುಂದುವರಿಸಿ.',
  'Load quantities saved; photo evidence is pending':
    'ಲೋಡ್ ಪ್ರಮಾಣಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ; ಫೋಟೋ ಸಾಕ್ಷಿ ಬಾಕಿ ಇದೆ',
  'Saved item quantity differs from the order. Ask Fleet to review or correct the saved measurement.':
    'ಉಳಿಸಿದ ಐಟಂ ಪ್ರಮಾಣವು ಕ್ರಮದಿಂದ ಭಿನ್ನವಾಗಿರುತ್ತದೆ. ಉಳಿಸಿದ ಅಳತೆಯನ್ನು ಪರಿಶೀಲಿಸಲು ಅಥವಾ ಸರಿಪಡಿಸಲು ಫ್ಲೀಟ್ ಅನ್ನು ಕೇಳಿ.',
  'Seller pickup PIN verified': 'ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಪಿನ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'Load quantities and photos saved': 'ಲೋಡ್ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಫೋಟೋಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ',
  'Fleet measurement review required. Your PIN is already verified; do not request another code. Open the saved load for details.':
    'ಫ್ಲೀಟ್ ಮಾಪನ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ. ನಿಮ್ಮ ಪಿನ್ ಅನ್ನು ಈಗಾಗಲೇ ಪರಿಶೀಲಿಸಲಾಗಿದೆ; ಇನ್ನೊಂದು ಕೋಡ್ ಅನ್ನು ವಿನಂತಿಸಬೇಡಿ. ವಿವರಗಳಿಗಾಗಿ ಉಳಿಸಿದ ಲೋಡ್ ಅನ್ನು ತೆರೆಯಿರಿ.',
  'Fleet measurement review required. Open the saved load for details.':
    'ಫ್ಲೀಟ್ ಮಾಪನ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ. ವಿವರಗಳಿಗಾಗಿ ಉಳಿಸಿದ ಲೋಡ್ ಅನ್ನು ತೆರೆಯಿರಿ.',
  'VIEW SAVED LOAD': 'ಉಳಿಸಿದ ಲೋಡ್ ಅನ್ನು ವೀಕ್ಷಿಸಿ',
  'CURRENT PICKUP': 'ಪ್ರಸ್ತುತ ಪಿಕಪ್',
  'CURRENT DELIVERY': 'ಪ್ರಸ್ತುತ ವಿತರಣೆ',
  'Cargo already onboard': 'ಈಗಾಗಲೇ ಸರಕು ಸಾಗಣೆಯಲ್ಲಿದೆ',
  'EDIT SAVED PICKUP': 'ಉಳಿಸಿದ ಪಿಕಪ್ ಅನ್ನು ಸಂಪಾದಿಸಿ',
  'SAVE PICKUP CORRECTION': 'ಪಿಕಪ್ ತಿದ್ದುಪಡಿಯನ್ನು ಉಳಿಸಿ',
  'Confirm pickup correction': 'ಪಿಕಪ್ ತಿದ್ದುಪಡಿಯನ್ನು ದೃಢೀಕರಿಸಿ',
  'Pickup correction reason': 'ಪಿಕಪ್ ತಿದ್ದುಪಡಿ ಕಾರಣ',
  'Correct the actual values. Your previous measurement, PIN and photos are retained in history.':
    'ನಿಜವಾದ ಮೌಲ್ಯಗಳನ್ನು ಸರಿಪಡಿಸಿ. ನಿಮ್ಮ ಹಿಂದಿನ ಅಳತೆ, ಪಿನ್ ಮತ್ತು ಫೋಟೋಗಳನ್ನು ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಿಕೊಳ್ಳಲಾಗಿದೆ.',
  'This pickup measurement is saved. You can correct it before completing pickup when Edit saved pickup is available. Genuine discrepancies still require review.':
    'ಈ ಪಿಕಪ್ ಮಾಪನವನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಸಂಪಾದಿಸಿ ಉಳಿಸಿದ ಪಿಕಪ್ ಲಭ್ಯವಿದ್ದಾಗ ಪಿಕಪ್ ಪೂರ್ಣಗೊಳಿಸುವ ಮೊದಲು ನೀವು ಅದನ್ನು ಸರಿಪಡಿಸಬಹುದು. ನಿಜವಾದ ವ್ಯತ್ಯಾಸಗಳಿಗೆ ಇನ್ನೂ ಪರಿಶೀಲನೆಯ ಅಗತ್ಯವಿದೆ.',
  'Complete pre-load checklist': 'ಪೂರ್ವ-ಲೋಡ್ ಪರಿಶೀಲನಾಪಟ್ಟಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ',
  'Record loading quantities': 'ರೆಕಾರ್ಡ್ ಲೋಡಿಂಗ್ ಪ್ರಮಾಣಗಳು',
  'Confirm delivery arrival': 'ವಿತರಣೆ ಆಗಮನವನ್ನು ದೃಢೀಕರಿಸಿ',
  'Record delivery evidence': 'ದಾಖಲೆ ವಿತರಣಾ ಪುರಾವೆ',
  'Verify receiver handover': 'ರಿಸೀವರ್ ಹಸ್ತಾಂತರವನ್ನು ಪರಿಶೀಲಿಸಿ',
  'Report an issue': 'ಸಮಸ್ಯೆಯನ್ನು ವರದಿ ಮಾಡಿ',
  'Cancel trip': 'ಪ್ರವಾಸವನ್ನು ರದ್ದುಗೊಳಿಸಿ',
  Continue: 'ಮುಂದುವರಿಸಿ',
  Home: 'ಮನೆ',
  Shipments: 'ಸಾಗಣೆಗಳು',
  Alerts: 'ಎಚ್ಚರಿಕೆಗಳು',
  Profile: 'ಪ್ರೊಫೈಲ್',
  'Language could not be saved. Select it again to retry.':
    'ಭಾಷೆಯನ್ನು ಉಳಿಸಲಾಗಲಿಲ್ಲ. ಮರುಪ್ರಯತ್ನಿಸಲು ಅದನ್ನು ಮತ್ತೆ ಆಯ್ಕೆಮಾಡಿ.',
  'Assigned shipments': 'ನಿಯೋಜಿಸಲಾದ ಸಾಗಣೆಗಳು',
  'Check the consignment reference and booked route before each action.':
    'ಪ್ರತಿ ಕ್ರಿಯೆಯ ಮೊದಲು ರವಾನೆಯ ಉಲ್ಲೇಖ ಮತ್ತು ಬುಕ್ ಮಾಡಿದ ಮಾರ್ಗವನ್ನು ಪರಿಶೀಲಿಸಿ.',
  All: 'ಎಲ್ಲಾ',
  'Current work': 'ಪ್ರಸ್ತುತ ಕೆಲಸ',
  Completed: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
  'In transit': 'ಸಾಗಣೆಯಲ್ಲಿದೆ',
  Allocated: 'ಮಂಜೂರು ಮಾಡಲಾಗಿದೆ',
  Pickup: 'ಪಿಕಪ್',
  Delivery: 'ವಿತರಣೆ',
  Cargo: 'ಸರಕು',
  Schedule: 'ವೇಳಾಪಟ್ಟಿ',
  'View details': 'ವಿವರಗಳನ್ನು ವೀಕ್ಷಿಸಿ',
  'View pickup steps': 'ಪಿಕಪ್ ಹಂತಗಳನ್ನು ವೀಕ್ಷಿಸಿ',
  'View trip steps': 'ಪ್ರವಾಸದ ಹಂತಗಳನ್ನು ವೀಕ್ಷಿಸಿ',
  'Delivery summary': 'ವಿತರಣಾ ಸಾರಾಂಶ',
  'Complete KYC to continue': 'ಮುಂದುವರೆಯಲು KYC ಅನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ',
  'Trip execution requires an approved driver profile. Shipment details remain available.':
    'ಟ್ರಿಪ್ ಎಕ್ಸಿಕ್ಯೂಶನ್‌ಗೆ ಅನುಮೋದಿತ ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅಗತ್ಯವಿದೆ. ಸಾಗಣೆ ವಿವರಗಳು ಲಭ್ಯವಿವೆ.',
  'Trip link unavailable. Open details or contact your fleet operator.':
    'ಟ್ರಿಪ್ ಲಿಂಕ್ ಲಭ್ಯವಿಲ್ಲ. ವಿವರಗಳನ್ನು ತೆರೆಯಿರಿ ಅಥವಾ ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'Address unavailable': 'ವಿಳಾಸ ಲಭ್ಯವಿಲ್ಲ',
  'Weight not recorded': 'ತೂಕ ದಾಖಲಾಗಿಲ್ಲ',
  'Packages not recorded': 'ಪ್ಯಾಕೇಜ್‌ಗಳು ದಾಖಲಾಗಿಲ್ಲ',
  'Provisional measurements — seller confirmation required':
    'ತಾತ್ಕಾಲಿಕ ಅಳತೆಗಳು - ಮಾರಾಟಗಾರರ ದೃಢೀಕರಣದ ಅಗತ್ಯವಿದೆ',
  'Not scheduled': 'ನಿಗದಿಯಾಗಿಲ್ಲ',
  'Planned pickup': 'ಯೋಜಿತ ಪಿಕಪ್',
  'Planned delivery': 'ಯೋಜಿತ ವಿತರಣೆ',
  'Awaiting buyer confirmation': 'ಖರೀದಿದಾರರ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ',
  'Next step': 'ಮುಂದಿನ ಹಂತ',
  'Seller packaging is pending. Assignment does not authorize pickup.':
    'ಮಾರಾಟಗಾರರ ಪ್ಯಾಕೇಜಿಂಗ್ ಬಾಕಿ ಉಳಿದಿದೆ. ನಿಯೋಜನೆಯು ಪಿಕಪ್ ಅನ್ನು ಅಧಿಕೃತಗೊಳಿಸುವುದಿಲ್ಲ.',
  'Cargo readiness is not confirmed. Refresh before pickup.':
    'ಸರಕು ಸನ್ನದ್ಧತೆಯನ್ನು ದೃಢೀಕರಿಸಲಾಗಿಲ್ಲ. ಪಿಕಪ್ ಮಾಡುವ ಮೊದಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Review pickup instructions. Seller cargo readiness and accepted freight are required for a seller-issued pickup code.':
    'ಪಿಕಪ್ ಸೂಚನೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ. ಮಾರಾಟಗಾರ-ನೀಡಿದ ಪಿಕಪ್ ಕೋಡ್‌ಗೆ ಮಾರಾಟಗಾರ ಸರಕು ಸಿದ್ಧತೆ ಮತ್ತು ಸ್ವೀಕರಿಸಿದ ಸರಕು ಸಾಗಣೆಯ ಅಗತ್ಯವಿದೆ.',
  'Complete the pre-load checklist for this trip before loading confirmation.':
    'ದೃಢೀಕರಣವನ್ನು ಲೋಡ್ ಮಾಡುವ ಮೊದಲು ಈ ಪ್ರವಾಸಕ್ಕಾಗಿ ಪೂರ್ವ-ಲೋಡ್ ಪರಿಶೀಲನಾಪಟ್ಟಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.',
  'Record the actual loading quantities and required evidence before departure.':
    'ಹೊರಡುವ ಮೊದಲು ನಿಜವಾದ ಲೋಡಿಂಗ್ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಅಗತ್ಯವಿರುವ ಪುರಾವೆಗಳನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ.',
  'Follow this trip’s delivery instructions. Confirm arrival only at the correct destination.':
    'ಈ ಪ್ರವಾಸದ ವಿತರಣಾ ಸೂಚನೆಗಳನ್ನು ಅನುಸರಿಸಿ. ಸರಿಯಾದ ಗಮ್ಯಸ್ಥಾನಕ್ಕೆ ಮಾತ್ರ ಆಗಮನವನ್ನು ದೃಢೀಕರಿಸಿ.',
  'Record unloading quantities and required delivery evidence for this trip.':
    'ಈ ಪ್ರವಾಸಕ್ಕೆ ಇಳಿಸುವಿಕೆಯ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಅಗತ್ಯವಿರುವ ವಿತರಣಾ ಪುರಾವೆಗಳನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ.',
  'Complete the receiver handover steps. Submission is not buyer acceptance.':
    'ರಿಸೀವರ್ ಹಸ್ತಾಂತರ ಹಂತಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ. ಸಲ್ಲಿಕೆ ಖರೀದಿದಾರರ ಸ್ವೀಕಾರವಲ್ಲ.',
  'Delivery has been submitted. Wait for server-confirmed buyer acceptance; do not repeat handover.':
    'ವಿತರಣೆಯನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ. ಸರ್ವರ್-ದೃಢೀಕರಿಸಿದ ಖರೀದಿದಾರರ ಸ್ವೀಕಾರಕ್ಕಾಗಿ ನಿರೀಕ್ಷಿಸಿ; ಹಸ್ತಾಂತರವನ್ನು ಪುನರಾವರ್ತಿಸಬೇಡಿ.',
  'Open this trip’s confirmed delivery summary.':
    'ಈ ಪ್ರವಾಸದ ದೃಢೀಕೃತ ವಿತರಣಾ ಸಾರಾಂಶವನ್ನು ತೆರೆಯಿರಿ.',
  'Review the recorded exception and contact your fleet operator before continuing.':
    'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ವಿನಾಯಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮುಂದುವರಿಯುವ ಮೊದಲು ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'This work is cancelled. Do not pick up or deliver this consignment.':
    'ಈ ಕೆಲಸವನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ಈ ರವಾನೆಯನ್ನು ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ ಅಥವಾ ತಲುಪಿಸಬೇಡಿ.',
  Refresh: 'ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'Loading shipments…': 'ಸಾಗಣೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Could not load shipments': 'ಸಾಗಣೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  Retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  'No assigned shipments': 'ಯಾವುದೇ ನಿಯೋಜಿಸಲಾದ ಸಾಗಣೆಗಳಿಲ್ಲ',
  'New assignments will appear here after your fleet operator dispatches them.':
    'ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅವುಗಳನ್ನು ಕಳುಹಿಸಿದ ನಂತರ ಹೊಸ ಕಾರ್ಯಯೋಜನೆಗಳು ಇಲ್ಲಿ ಗೋಚರಿಸುತ್ತವೆ.',
  'No shipments in this filter': 'ಈ ಫಿಲ್ಟರ್‌ನಲ್ಲಿ ಯಾವುದೇ ಸಾಗಣೆಗಳಿಲ್ಲ',
  'Choose another filter to see your other shipments.':
    'ನಿಮ್ಮ ಇತರ ಸಾಗಣೆಗಳನ್ನು ನೋಡಲು ಮತ್ತೊಂದು ಫಿಲ್ಟರ್ ಅನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  Consignment: 'ರವಾನೆ',
  Trip: 'ಪ್ರವಾಸ',
  Loaded: 'ಲೋಡ್ ಮಾಡಲಾಗಿದೆ',
  'At pickup': 'ಪಿಕಪ್ ನಲ್ಲಿ',
  'At delivery': 'ವಿತರಣೆಯಲ್ಲಿ',
  Disputed: 'ವಿವಾದಿತವಾಗಿದೆ',
  Cancelled: 'ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
  Recorded: 'ದಾಖಲಿಸಲಾಗಿದೆ',
  'Saved on this device — waiting for server confirmation':
    'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ - ಸರ್ವರ್ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ',
  'Pending sync': 'ಸಿಂಕ್ ಬಾಕಿಯಿದೆ',
  'Syncing pending actions': 'ಬಾಕಿ ಉಳಿದಿರುವ ಕ್ರಿಯೆಗಳನ್ನು ಸಿಂಕ್ ಮಾಡಲಾಗುತ್ತಿದೆ',
  'Retry syncing pending actions': 'ಬಾಕಿ ಉಳಿದಿರುವ ಕ್ರಿಯೆಗಳನ್ನು ಸಿಂಕ್ ಮಾಡಲು ಮರುಪ್ರಯತ್ನಿಸಿ',
  URGENT: 'ತುರ್ತು',
  HIGH: 'ಹೆಚ್ಚಿನ',
  DISPATCH: 'ರವಾನೆ',
  INFO: 'ಮಾಹಿತಿ',
  NORMAL: 'ಸಾಮಾನ್ಯ',
  'Could not mark alert as read': 'ಎಚ್ಚರಿಕೆಯನ್ನು ಓದಿದೆ ಎಂದು ಗುರುತಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  'Alert destination unavailable': 'ಎಚ್ಚರಿಕೆಯ ಗಮ್ಯಸ್ಥಾನ ಲಭ್ಯವಿಲ್ಲ',
  'Could not mark alerts as read': 'ಎಚ್ಚರಿಕೆಗಳನ್ನು ಓದಿದಂತೆ ಗುರುತಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  Error: 'ದೋಷ',
  'Failed to mark all alerts as read.':
    'ಎಲ್ಲಾ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಓದಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Notifications & Alerts': 'ಅಧಿಸೂಚನೆಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳು',
  '{value0} UNREAD': '{value0} ಓದಿಲ್ಲ',
  'ALL READ': 'ಎಲ್ಲಾ ಓದಿದೆ',
  'READ ALL': 'ಎಲ್ಲವನ್ನೂ ಓದಿ',
  ALL: 'ಎಲ್ಲಾ',
  'ALL ({value0})': 'ಎಲ್ಲಾ ({value0})',
  UNREAD: 'ಓದಿಲ್ಲ',
  'UNREAD ({value0})': 'ಓದದಿರುವುದು ({value0})',
  'Mark all as read': 'ಎಲ್ಲವನ್ನೂ ಓದಿದೆ ಎಂದು ಗುರುತಿಸಿ',
  'Loading alerts from fleet storage...':
    'ಫ್ಲೀಟ್ ಸಂಗ್ರಹಣೆಯಿಂದ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'No Unread Alerts': 'ಓದದಿರುವ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ',
  'No Notifications': 'ಯಾವುದೇ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ',
  'All highway dispatches and toll alerts have been read.':
    'ಎಲ್ಲಾ ಹೆದ್ದಾರಿ ರವಾನೆಗಳು ಮತ್ತು ಟೋಲ್ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಓದಲಾಗಿದೆ.',
  'Your in-cab console notification queue is currently empty.':
    'ನಿಮ್ಮ ಇನ್-ಕ್ಯಾಬ್ ಕನ್ಸೋಲ್ ಅಧಿಸೂಚನೆ ಕ್ಯೂ ಪ್ರಸ್ತುತ ಖಾಲಿಯಾಗಿದೆ.',
  'VIEW TRIP →': 'ಟ್ರಿಪ್ ವೀಕ್ಷಿಸಿ →',
  'VIEW E-WAY BILL →': 'ಇ-ವೇ ಬಿಲ್ → ವೀಕ್ಷಿಸಿ',
  'TAP TO READ': 'ಓದಲು ಟ್ಯಾಪ್ ಮಾಡಿ',
  READ: 'ಓದು',
  '● ON DUTY': '● ಕರ್ತವ್ಯದಲ್ಲಿ',
  'ON DUTY (AVAILABLE)': 'ಕರ್ತವ್ಯದಲ್ಲಿ (ಲಭ್ಯವಿದೆ)',
  'Available for highway freight dispatches and corridor trips.':
    'ಹೆದ್ದಾರಿ ಸರಕು ಸಾಗಣೆ ಮತ್ತು ಕಾರಿಡಾರ್ ಟ್ರಿಪ್‌ಗಳಿಗೆ ಲಭ್ಯವಿದೆ.',
  '● ON TRIP': '● ಪ್ರವಾಸದಲ್ಲಿ',
  'ON TRIP (IN TRANSIT)': 'ಪ್ರಯಾಣದಲ್ಲಿ (ಸಾರಿಗೆಯಲ್ಲಿ)',
  'Commercial freight consignment currently in transit on corridor.':
    'ವಾಣಿಜ್ಯ ಸರಕು ಸಾಗಣೆಯು ಪ್ರಸ್ತುತ ಕಾರಿಡಾರ್‌ನಲ್ಲಿ ಸಾಗಣೆಯಲ್ಲಿದೆ.',
  '☕ ON BREAK': '☕ BREAK ನಲ್ಲಿ',
  'ON BREAK (REST STOP)': 'ವಿರಾಮದಲ್ಲಿ (ವಿಶ್ರಾಂತಿ ನಿಲುಗಡೆ)',
  'Shift paused for rest stop or meal. Standing by on highway.':
    'ವಿಶ್ರಾಂತಿ ನಿಲುಗಡೆ ಅಥವಾ ಊಟಕ್ಕಾಗಿ ಶಿಫ್ಟ್ ಅನ್ನು ವಿರಾಮಗೊಳಿಸಲಾಗಿದೆ. ಹೆದ್ದಾರಿಯಲ್ಲಿ ನಿಂತಿದೆ.',
  '✕ SUSPENDED': '✕ ಅಮಾನತುಗೊಳಿಸಲಾಗಿದೆ',
  'ACCOUNT SUSPENDED': 'ಖಾತೆಯನ್ನು ಅಮಾನತುಗೊಳಿಸಲಾಗಿದೆ',
  'Driver profile administratively locked by fleet operations.':
    'ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳಿಂದ ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಆಡಳಿತಾತ್ಮಕವಾಗಿ ಲಾಕ್ ಮಾಡಲಾಗಿದೆ.',
  '○ OFF DUTY': '○ ಆಫ್ ಡ್ಯೂಟಿ',
  'OFF DUTY (SHIFT ENDED)': 'ಆಫ್ ಡ್ಯೂಟಿ (ಶಿಫ್ಟ್ ಕೊನೆಗೊಂಡಿದೆ)',
  'Shift ended. Inactive for dispatches. Off-highway rest period.':
    'ಶಿಫ್ಟ್ ಮುಗಿಯಿತು. ರವಾನೆಗಾಗಿ ನಿಷ್ಕ್ರಿಯವಾಗಿದೆ. ಆಫ್-ಹೈವೇ ವಿಶ್ರಾಂತಿ ಅವಧಿ.',
  'Active Corridor Consignment In Progress': 'ಸಕ್ರಿಯ ಕಾರಿಡಾರ್ ರವಾನೆ ಪ್ರಗತಿಯಲ್ಲಿದೆ',
  'Cannot go Off Duty while Trip {value0} is active. Complete trip delivery or execute handover before concluding your shift.':
    'ಟ್ರಿಪ್ {value0} ಸಕ್ರಿಯವಾಗಿರುವಾಗ ಕರ್ತವ್ಯದಿಂದ ಹೊರಗುಳಿಯಲು ಸಾಧ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಶಿಫ್ಟ್ ಅನ್ನು ಮುಕ್ತಾಯಗೊಳಿಸುವ ಮೊದಲು ಟ್ರಿಪ್ ವಿತರಣೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ ಅಥವಾ ಹಸ್ತಾಂತರವನ್ನು ಕಾರ್ಯಗತಗೊಳಿಸಿ.',
  'Account Suspended': 'ಖಾತೆಯನ್ನು ಅಮಾನತುಗೊಳಿಸಲಾಗಿದೆ',
  'Your profile is currently suspended by fleet operations. Availability changes are disabled.':
    'ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳಿಂದ ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಪ್ರಸ್ತುತ ಅಮಾನತುಗೊಳಿಸಲಾಗಿದೆ. ಲಭ್ಯತೆಯ ಬದಲಾವಣೆಗಳನ್ನು ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಲಾಗಿದೆ.',
  'Duty Status Error': 'ಕರ್ತವ್ಯ ಸ್ಥಿತಿ ದೋಷ',
  'Status Error': 'ಸ್ಥಿತಿ ದೋಷ',
  'Failed to update local duty status.':
    'ಸ್ಥಳೀಯ ಕರ್ತವ್ಯ ಸ್ಥಿತಿಯನ್ನು ನವೀಕರಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'In-Cab Dashboard': 'ಇನ್-ಕ್ಯಾಬ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  SYNCING: 'ಸಿಂಕ್ ಮಾಡಲಾಗುತ್ತಿದೆ',
  'INITIALIZING IN-CAB CONSOLE...': 'ಇನ್-ಕ್ಯಾಬ್ ಕನ್ಸೋಲ್ ಅನ್ನು ಪ್ರಾರಂಭಿಸಲಾಗುತ್ತಿದೆ...',
  ERROR: 'ದೋಷ',
  'Console Load Error': 'ಕನ್ಸೋಲ್ ಲೋಡ್ ದೋಷ',
  'RETRY LOADING CONSOLE': 'ಕನ್ಸೋಲ್ ಅನ್ನು ಲೋಡ್ ಮಾಡಲು ಮರುಪ್ರಯತ್ನಿಸಿ',
  'In-Cab Dashboard{value0}': 'ಇನ್-ಕ್ಯಾಬ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್{value0}',
  'Change duty status': 'ಕರ್ತವ್ಯ ಸ್ಥಿತಿಯನ್ನು ಬದಲಾಯಿಸಿ',
  'Console Duty Status Updated': 'ಕನ್ಸೋಲ್ ಡ್ಯೂಟಿ ಸ್ಥಿತಿಯನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ',
  DR: 'DR',
  'Commercial Driver': 'ವಾಣಿಜ್ಯ ಚಾಲಕ',
  'Fleet Logistics Operator': 'ಫ್ಲೀಟ್ ಲಾಜಿಸ್ಟಿಕ್ಸ್ ಆಪರೇಟರ್',
  'KYC VERIFIED': 'KYC ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'KYC PENDING': 'KYC ಬಾಕಿಯಿದೆ',
  'Commercial Hauler': 'ವಾಣಿಜ್ಯ ಸಾಗಣೆದಾರ',
  'Capacity: {value0} MT •  {value1}': 'ಸಾಮರ್ಥ್ಯ: {value0} MT • {value1}',
  'ACTIVE TRIP': 'ಸಕ್ರಿಯ ಪ್ರವಾಸ',
  DISPATCHED: 'ಕಳುಹಿಸಲಾಗಿದೆ',
  STANDBY: 'ಸ್ಟ್ಯಾಂಡ್‌ಬೈ',
  '⚠️ KYC PENDING — CORRIDOR DISPATCH LOCKED':
    '⚠️ KYC ಬಾಕಿ ಉಳಿದಿದೆ - ಕಾರಿಡಾರ್ ಡಿಸ್ಪಾಚ್ ಲಾಕ್ ಆಗಿದೆ',
  'LOCK ACTIVE': 'ಲಾಕ್ ಸಕ್ರಿಯ',
  'Commercial highway trips and electronic weighbridge check-ins require verified driver credentials. Permitted tabs remain available.':
    'ವಾಣಿಜ್ಯ ಹೆದ್ದಾರಿ ಪ್ರಯಾಣಗಳು ಮತ್ತು ಎಲೆಕ್ಟ್ರಾನಿಕ್ ತೂಕದ ಚೆಕ್-ಇನ್‌ಗಳಿಗೆ ಪರಿಶೀಲಿಸಿದ ಚಾಲಕ ರುಜುವಾತುಗಳ ಅಗತ್ಯವಿದೆ. ಅನುಮತಿಸಲಾದ ಟ್ಯಾಬ್‌ಗಳು ಲಭ್ಯವಿರುತ್ತವೆ.',
  'COMPLETE KYC VERIFICATION →': 'KYC ಪರಿಶೀಲನೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ →',
  'CURRENT CORRIDOR CONSIGNMENT': 'ಪ್ರಸ್ತುತ ಕಾರಿಡಾರ್ ರವಾನೆ',
  'REF: {value0}': 'REF: {value0}',
  ORIGIN: 'ಮೂಲ',
  'Stop {value0} of {value1}': 'ನಿಲುಗಡೆ {value0} / {value1}',
  DESTINATION: 'ಗಮ್ಯಸ್ಥಾನ',
  '{value0} KG': '{value0} ಕೆ.ಜಿ',
  'Bulk Cargo': 'ಬೃಹತ್ ಸರಕು',
  ' • {value0} Bags': '• {value0} ಚೀಲಗಳು',
  'Stop {value0}/{value1}': 'ನಿಲ್ಲಿಸಿ {value0}/{value1}',
  'Commercial Freight Cargo': 'ವಾಣಿಜ್ಯ ಸರಕು ಸಾಗಣೆ',
  '🔒 LOCKED — COMPLETE KYC TO ACCESS TRIP':
    '🔒 ಲಾಕ್ ಮಾಡಲಾಗಿದೆ - ಟ್ರಿಪ್ ಅನ್ನು ಪ್ರವೇಶಿಸಲು KYC ಅನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ',
  'RESUME ACTIVE TRIP →': 'ಸಕ್ರಿಯ ಪ್ರವಾಸವನ್ನು ಪುನರಾರಂಭಿಸಿ →',
  'E-WAY BILL AVAILABILITY': 'ಇ-ವೇ ಬಿಲ್ ಲಭ್ಯತೆ',
  'UPCOMING ALLOCATED CONSIGNMENT': 'ಮುಂಬರುವ ಹಂಚಲಾದ ರವಾನೆ',
  'REF:  {value0}': 'REF: {value0}',
  ALLOCATED: 'ಮಂಜೂರು ಮಾಡಲಾಗಿದೆ',
  FROM: 'ಇಂದ',
  TO: 'TO',
  'Freight Cargo': 'ಸರಕು ಸಾಗಣೆ',
  'Awaiting Departure': 'ನಿರ್ಗಮನಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ',
  'Commercial Freight': 'ವಾಣಿಜ್ಯ ಸರಕು ಸಾಗಣೆ',
  '🔒 LOCKED — COMPLETE KYC TO START':
    '🔒 ಲಾಕ್ ಮಾಡಲಾಗಿದೆ - ಪ್ರಾರಂಭಿಸಲು KYC ಅನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ',
  'START PICKUP TRIP →': 'ಪಿಕಪ್ ಟ್ರಿಪ್ ಪ್ರಾರಂಭಿಸಿ →',
  'VIEW SHIPMENT DETAILS': 'ಶಿಪ್‌ಮೆಂಟ್ ವಿವರಗಳನ್ನು ವೀಕ್ಷಿಸಿ',
  'No Work Currently Assigned': 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಕೆಲಸವನ್ನು ನಿಯೋಜಿಸಲಾಗಿಲ್ಲ',
  'Your vehicle is currently on standby. New freight dispatches from your fleet manager will appear here automatically.':
    'ನಿಮ್ಮ ವಾಹನವು ಪ್ರಸ್ತುತ ಸ್ಟ್ಯಾಂಡ್‌ಬೈನಲ್ಲಿದೆ. ನಿಮ್ಮ ಫ್ಲೀಟ್ ಮ್ಯಾನೇಜರ್‌ನಿಂದ ಹೊಸ ಸರಕು ರವಾನೆಗಳು ಇಲ್ಲಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಗೋಚರಿಸುತ್ತವೆ.',
  'Check Work Queue →': 'ಕೆಲಸದ ಸರತಿ → ಪರಿಶೀಲಿಸಿ',
  'In-Cab Services': 'ಇನ್-ಕ್ಯಾಬ್ ಸೇವೆಗಳು',
  'Quick Access': 'ತ್ವರಿತ ಪ್ರವೇಶ',
  '{value0}': '{value0}',
  'Work Queue': 'ಕೆಲಸದ ಸಾಲು',
  Shipment: 'ಸಾಗಣೆ',
  LOGS: 'ದಾಖಲೆಗಳು',
  'Trip History': 'ಪ್ರವಾಸದ ಇತಿಹಾಸ',
  'Past Deliveries': 'ಹಿಂದಿನ ವಿತರಣೆಗಳು',
  '{value0} NEW': '{value0} ಹೊಸದು',
  CLEAR: 'ತೆರವುಗೊಳಿಸಿ',
  Notifications: 'ಅಧಿಸೂಚನೆಗಳು',
  '{value0} Unread Alerts': '{value0} ಓದದಿರುವ ಎಚ್ಚರಿಕೆಗಳು',
  'Up to date': 'ನವೀಕೃತವಾಗಿದೆ',
  CONFIGURE: 'ಕಾನ್ಫಿಗರ್ ಮಾಡಿ',
  Availability: 'ಲಭ್ಯತೆ',
  'Driver Availability & Shift Console': 'ಚಾಲಕ ಲಭ್ಯತೆ ಮತ್ತು ಶಿಫ್ಟ್ ಕನ್ಸೋಲ್',
  'Highway Shift & Duty Management': 'ಹೆದ್ದಾರಿ ಶಿಫ್ಟ್ ಮತ್ತು ಕರ್ತವ್ಯ ನಿರ್ವಹಣೆ',
  'Close availability modal': 'ಲಭ್ಯತೆಯ ಮಾದರಿಯನ್ನು ಮುಚ್ಚಿ',
  'CURRENT CONSOLE STATUS': 'ಪ್ರಸ್ತುತ ಕನ್ಸೋಲ್ ಸ್ಥಿತಿ',
  'Active Consignment In Transit ({value0})': 'ಸಾಗಣೆಯಲ್ಲಿ ಸಕ್ರಿಯ ರವಾನೆ ({value0})',
  'Commercial freight is on your vehicle. Offline/Off-duty transition is protected until trip completion.':
    'ವಾಣಿಜ್ಯ ಸರಕು ಸಾಗಣೆ ನಿಮ್ಮ ವಾಹನದಲ್ಲಿದೆ. ಟ್ರಿಪ್ ಪೂರ್ಣಗೊಳ್ಳುವವರೆಗೆ ಆಫ್‌ಲೈನ್/ಆಫ್-ಡ್ಯೂಟಿ ಪರಿವರ್ತನೆಯನ್ನು ರಕ್ಷಿಸಲಾಗಿದೆ.',
  'Select Local Status:': 'ಸ್ಥಳೀಯ ಸ್ಥಿತಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ:',
  'Ready for assignments and corridor dispatches':
    'ಕಾರ್ಯಯೋಜನೆಗಳು ಮತ್ತು ಕಾರಿಡಾರ್ ರವಾನೆಗಳಿಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  ACTIVE: 'ಸಕ್ರಿಯ',
  'Temporary highway halt for meal or driver rest':
    'ಊಟ ಅಥವಾ ಚಾಲಕ ವಿಶ್ರಾಂತಿಗಾಗಿ ತಾತ್ಕಾಲಿಕ ಹೆದ್ದಾರಿ ನಿಲುಗಡೆ',
  'OFF DUTY (END SHIFT)': 'ಆಫ್ ಡ್ಯೂಟಿ (ಅಂತ್ಯ ಶಿಫ್ಟ್)',
  '🔒 Guarded: In-transit consignment active':
    '🔒 ಕಾವಲು: ಇನ್-ಟ್ರಾನ್ಸಿಟ್ ರವಾನೆ ಸಕ್ರಿಯವಾಗಿದೆ',
  'Conclude driving shift and disconnect availability':
    'ಡ್ರೈವಿಂಗ್ ಶಿಫ್ಟ್ ಅನ್ನು ಮುಕ್ತಾಯಗೊಳಿಸಿ ಮತ್ತು ಲಭ್ಯತೆಯನ್ನು ಕಡಿತಗೊಳಿಸಿ',
  LOCKED: 'ಲಾಕ್ ಮಾಡಲಾಗಿದೆ',
  'Console Transparency Notice': 'ಕನ್ಸೋಲ್ ಪಾರದರ್ಶಕತೆ ಸೂಚನೆ',
  'Availability changes update this local in-cab console and persist locally. This action does not imply that a dispatcher or fleet owner has been automatically notified.':
    'ಲಭ್ಯತೆಯ ಬದಲಾವಣೆಗಳು ಈ ಸ್ಥಳೀಯ ಇನ್-ಕ್ಯಾಬ್ ಕನ್ಸೋಲ್ ಅನ್ನು ನವೀಕರಿಸಿ ಮತ್ತು ಸ್ಥಳೀಯವಾಗಿ ಮುಂದುವರಿಯುತ್ತದೆ. ರವಾನೆದಾರ ಅಥವಾ ಫ್ಲೀಟ್ ಮಾಲೀಕರಿಗೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸೂಚನೆ ನೀಡಲಾಗಿದೆ ಎಂದು ಈ ಕ್ರಿಯೆಯು ಸೂಚಿಸುವುದಿಲ್ಲ.',
  'DISMISS CONSOLE': 'ಕನ್ಸೋಲ್ ವಜಾಗೊಳಿಸಿ',
  'Failed to update shift duty status.': 'ಶಿಫ್ಟ್ ಕರ್ತವ್ಯ ಸ್ಥಿತಿಯನ್ನು ನವೀಕರಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Sign Out Driver': 'ಸೈನ್ ಔಟ್ ಡ್ರೈವರ್',
  'Are you sure you want to exit your active driver session?':
    'ನಿಮ್ಮ ಸಕ್ರಿಯ ಚಾಲಕ ಸೆಷನ್‌ನಿಂದ ನಿರ್ಗಮಿಸಲು ನೀವು ಖಚಿತವಾಗಿ ಬಯಸುವಿರಾ?',
  'Driver Profile': 'ಚಾಲಕ ಪ್ರೊಫೈಲ್',
  'MANUALLY REVIEWED': 'ಹಸ್ತಚಾಲಿತವಾಗಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'DEMO ACCESS': 'ಡೆಮೊ ಪ್ರವೇಶ',
  'KYC APPROVED': 'KYC ಅನುಮೋದಿಸಲಾಗಿದೆ',
  'COMMERCIAL OPERATOR': 'ಕಮರ್ಷಿಯಲ್ ಆಪರೇಟರ್',
  'UPDATING...': 'ನವೀಕರಿಸಲಾಗುತ್ತಿದೆ...',
  'Driver · {value0}': 'ಚಾಲಕ · {value0}',
  'REGISTERED MOBILE: +91 {value0}': 'ನೋಂದಾಯಿತ ಮೊಬೈಲ್: +91 {value0}',
  'EMAIL: {value0}': 'ಇಮೇಲ್: {value0}',
  'Fleet Operator:': 'ಫ್ಲೀಟ್ ಆಪರೇಟರ್:',
  Unassigned: 'ನಿಯೋಜಿಸಲಾಗಿಲ್ಲ',
  'STATUTORY COMPLIANCE': 'ಶಾಸನಬದ್ಧ ಅನುಸರಣೆ',
  'Verification & KYC Status': 'ಪರಿಶೀಲನೆ ಮತ್ತು KYC ಸ್ಥಿತಿ',
  DEMO: 'ಡೆಮೊ',
  'Your submitted documents passed independent manual review. This is not government or issuer verification. The server rechecks current driver and vehicle readiness before pickup and departure.':
    'ನೀವು ಸಲ್ಲಿಸಿದ ದಾಖಲೆಗಳು ಸ್ವತಂತ್ರ ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆಯನ್ನು ಅಂಗೀಕರಿಸಿದವು. ಇದು ಸರ್ಕಾರ ಅಥವಾ ವಿತರಕರ ಪರಿಶೀಲನೆ ಅಲ್ಲ. ಪಿಕಪ್ ಮತ್ತು ನಿರ್ಗಮನದ ಮೊದಲು ಸರ್ವರ್ ಪ್ರಸ್ತುತ ಚಾಲಕ ಮತ್ತು ವಾಹನದ ಸಿದ್ಧತೆಯನ್ನು ಮರುಪರಿಶೀಲಿಸುತ್ತದೆ.',
  'Simulated dispatch access for testing. Identity and licence authenticity were not verified.':
    'ಪರೀಕ್ಷೆಗಾಗಿ ಅನುಕರಿಸಿದ ರವಾನೆ ಪ್ರವೇಶ. ಗುರುತು ಮತ್ತು ಪರವಾನಗಿ ದೃಢೀಕರಣವನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿಲ್ಲ.',
  'Your commercial driver license and identity credentials have been validated by fleet operations. All corridor freight trips are unlocked.':
    'ನಿಮ್ಮ ವಾಣಿಜ್ಯ ಚಾಲಕ ಪರವಾನಗಿ ಮತ್ತು ಗುರುತಿನ ರುಜುವಾತುಗಳನ್ನು ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳಿಂದ ಮೌಲ್ಯೀಕರಿಸಲಾಗಿದೆ. ಎಲ್ಲಾ ಕಾರಿಡಾರ್ ಸರಕು ಪ್ರಯಾಣಗಳನ್ನು ಅನ್‌ಲಾಕ್ ಮಾಡಲಾಗಿದೆ.',
  'Your identity documents are under review by the operations desk. Commercial corridor trips unlock upon approval.':
    'ನಿಮ್ಮ ಗುರುತಿನ ದಾಖಲೆಗಳು ಕಾರ್ಯಾಚರಣೆಯ ಮೇಜಿನ ಪರಿಶೀಲನೆಯಲ್ಲಿವೆ. ವಾಣಿಜ್ಯ ಕಾರಿಡಾರ್ ಟ್ರಿಪ್‌ಗಳು ಅನುಮೋದನೆಯ ಮೇಲೆ ಅನ್‌ಲಾಕ್ ಆಗುತ್ತವೆ.',
  'Your previous verification was rejected. Please review feedback and re-submit.':
    'ನಿಮ್ಮ ಹಿಂದಿನ ಪರಿಶೀಲನೆಯನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮರು-ಸಲ್ಲಿಸಿ.',
  'Driver identification is incomplete. Active commercial corridor trips remain locked until documents are verified.':
    'ಚಾಲಕ ಗುರುತಿಸುವಿಕೆ ಅಪೂರ್ಣವಾಗಿದೆ. ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸುವವರೆಗೆ ಸಕ್ರಿಯ ವಾಣಿಜ್ಯ ಕಾರಿಡಾರ್ ಪ್ರವಾಸಗಳು ಲಾಕ್ ಆಗಿರುತ್ತವೆ.',
  'MANAGE KYC VERIFICATION →': 'KYC ಪರಿಶೀಲನೆಯನ್ನು ನಿರ್ವಹಿಸಿ →',
  'TELEMATICS & ASSETS': 'ಟೆಲಿಮ್ಯಾಟಿಕ್ಸ್ ಮತ್ತು ಸ್ವತ್ತುಗಳು',
  'Assigned Commercial Truck': 'ನಿಯೋಜಿಸಲಾದ ವಾಣಿಜ್ಯ ಟ್ರಕ್',
  '{value0} MT': '{value0} MT',
  COMMERCIAL: 'ವಾಣಿಜ್ಯ',
  'Vehicle Plate:': 'ವಾಹನ ಫಲಕ:',
  'Truck Model:': 'ಟ್ರಕ್ ಮಾದರಿ:',
  'Payload Capacity:': 'ಪೇಲೋಡ್ ಸಾಮರ್ಥ್ಯ:',
  '{value0} MT ( {value1} KG)': '{value0} MT ( {value1} KG)',
  'Body Type:': 'ದೇಹದ ಪ್ರಕಾರ:',
  'Fleet Base Hub:': 'ಫ್ಲೀಟ್ ಬೇಸ್ ಹಬ್:',
  'ACCOUNT & SERVICES': 'ಖಾತೆ ಮತ್ತು ಸೇವೆಗಳು',
  'Driver Controls': 'ಚಾಲಕ ನಿಯಂತ್ರಣಗಳು',
  'FLEET SUPPORT & HELP HOTLINE →': 'ಫ್ಲೀಟ್ ಬೆಂಬಲ ಮತ್ತು ಸಹಾಯ ಹಾಟ್‌ಲೈನ್ →',
  'OFFLINE QUEUE & SYNC STATUS →': 'ಆಫ್‌ಲೈನ್ ಕ್ಯೂ ಮತ್ತು ಸಿಂಕ್ ಸ್ಥಿತಿ →',
  'SIGN OUT DRIVER SESSION': 'ಡ್ರೈವರ್ ಸೆಷನ್‌ನಿಂದ ಸೈನ್ ಔಟ್ ಮಾಡಿ',
  '{value0}: {value1}': '{value0}: {value1}',
  '{value0}, {value1}': '{value0}, {value1}',
  '{value0} → {value1}': '{value0} → {value1}',
  '{value0} kg': '{value0} ಕೆಜಿ',
  '{value0} {value1}': '{value0} {value1}',
  PROVISIONAL: 'ತಾತ್ಕಾಲಿಕ',
  'All Topics': 'ಎಲ್ಲಾ ವಿಷಯಗಳು',
  'Trips & OTP': 'ಪ್ರವಾಸಗಳು ಮತ್ತು OTP',
  Checklists: 'ಪರಿಶೀಲನಾಪಟ್ಟಿಗಳು',
  'E-Way Bill': 'ಇ-ವೇ ಬಿಲ್',
  'Offline Sync': 'ಆಫ್‌ಲೈನ್ ಸಿಂಕ್',
  Breakdown: 'ಸ್ಥಗಿತ',
  'KYC & Account': 'KYC & ಖಾತೆ',
  'Contact Unavailable': 'ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ',
  'Call {value0}?': '{value0} ಗೆ ಕರೆ ಮಾಡುವುದೇ?',
  'Dial verified number {value0} for {value1}?':
    '{value1} ಗಾಗಿ ಪರಿಶೀಲಿಸಲಾದ ಸಂಖ್ಯೆ {value0} ಅನ್ನು ಡಯಲ್ ಮಾಡುವುದೇ?',
  'Dialing Unsupported': 'ಡಯಲಿಂಗ್ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ',
  'Cannot initiate phone call to {value0} on this device.':
    'ಈ ಸಾಧನದಲ್ಲಿ {value0} ಗೆ ಫೋನ್ ಕರೆಯನ್ನು ಪ್ರಾರಂಭಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.',
  'Dialing Error': 'ಡಯಲಿಂಗ್ ದೋಷ',
  'Unable to launch phone dialer.': 'ಫೋನ್ ಡಯಲರ್ ಅನ್ನು ಪ್ರಾರಂಭಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Inquiry Subject Required': 'ವಿಚಾರಣೆಯ ವಿಷಯದ ಅಗತ್ಯವಿದೆ',
  'Please provide an inquiry subject with at least 5 characters.':
    'ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 5 ಅಕ್ಷರಗಳೊಂದಿಗೆ ವಿಚಾರಣೆ ವಿಷಯವನ್ನು ಒದಗಿಸಿ.',
  'Description Required': 'ವಿವರಣೆ ಅಗತ್ಯವಿದೆ',
  'Please describe your inquiry or issue in at least 10 characters.':
    'ದಯವಿಟ್ಟು ನಿಮ್ಮ ವಿಚಾರಣೆ ಅಥವಾ ಸಮಸ್ಯೆಯನ್ನು ಕನಿಷ್ಠ 10 ಅಕ್ಷರಗಳಲ್ಲಿ ವಿವರಿಸಿ.',
  'Request Received by {value0}': '{value0} ರಿಂದ ವಿನಂತಿಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
  '{value0} stored inquiry {value1}. OPEN means received, not reviewed by dispatch. For urgent help, use a configured contact or emergency channel.':
    '{value0} ಸಂಗ್ರಹಿಸಲಾದ ವಿಚಾರಣೆ {value1}. OPEN ಎಂದರೆ ಸ್ವೀಕರಿಸಲಾಗಿದೆ, ರವಾನೆಯಿಂದ ಪರಿಶೀಲಿಸಲಾಗಿಲ್ಲ. ತುರ್ತು ಸಹಾಯಕ್ಕಾಗಿ, ಕಾನ್ಫಿಗರ್ ಮಾಡಲಾದ ಸಂಪರ್ಕ ಅಥವಾ ತುರ್ತು ಚಾನಲ್ ಅನ್ನು ಬಳಸಿ.',
  'History Unavailable': 'ಇತಿಹಾಸ ಲಭ್ಯವಿಲ್ಲ',
  'Submission Failed': 'ಸಲ್ಲಿಕೆ ವಿಫಲವಾಗಿದೆ',
  'Help & Support': 'ಸಹಾಯ ಮತ್ತು ಬೆಂಬಲ',
  LOADING: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ',
  'Loading operational help center...':
    'ಕಾರ್ಯಾಚರಣೆಯ ಸಹಾಯ ಕೇಂದ್ರವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Help Center Unavailable': 'ಸಹಾಯ ಕೇಂದ್ರ ಲಭ್ಯವಿಲ್ಲ',
  'Help & Fleet Support': 'ಸಹಾಯ ಮತ್ತು ಫ್ಲೀಟ್ ಬೆಂಬಲ',
  'Corridor Operational Guidance': 'ಕಾರಿಡಾರ್ ಕಾರ್ಯಾಚರಣೆಯ ಮಾರ್ಗದರ್ಶನ',
  'HELP & SUPPORT': 'ಸಹಾಯ ಮತ್ತು ಬೆಂಬಲ',
  'Truth in Reporting & Support Boundaries': 'ವರದಿ ಮತ್ತು ಬೆಂಬಲ ಗಡಿಗಳಲ್ಲಿ ಸತ್ಯ',
  'This in-cab help center uses local guidance. The emergency screen can open the phone dialer for 112 or 1033 and, in connected mode, record an urgent alert in the fleet {value0} inbox. A recorded alert does not confirm anyone has seen it.':
    'ಈ ಇನ್-ಕ್ಯಾಬ್ ಸಹಾಯ ಕೇಂದ್ರವು ಸ್ಥಳೀಯ ಮಾರ್ಗದರ್ಶನವನ್ನು ಬಳಸುತ್ತದೆ. ತುರ್ತು ಪರದೆಯು 112 ಅಥವಾ 1033 ಗಾಗಿ ಫೋನ್ ಡಯಲರ್ ಅನ್ನು ತೆರೆಯಬಹುದು ಮತ್ತು ಸಂಪರ್ಕಿತ ಮೋಡ್‌ನಲ್ಲಿ, ಫ್ಲೀಟ್ {value0} ಇನ್‌ಬಾಕ್ಸ್‌ನಲ್ಲಿ ತುರ್ತು ಎಚ್ಚರಿಕೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಬಹುದು. ರೆಕಾರ್ಡ್ ಮಾಡಲಾದ ಎಚ್ಚರಿಕೆಯು ಅದನ್ನು ಯಾರಾದರೂ ನೋಡಿರುವುದನ್ನು ಖಚಿತಪಡಿಸುವುದಿಲ್ಲ.',
  'HIGHWAY EXCEPTIONS': 'ಹೆದ್ದಾರಿ ವಿನಾಯಿತಿಗಳು',
  'Immediate Escalation Channels': 'ತಕ್ಷಣದ ಏರಿಕೆ ಚಾನೆಲ್‌ಗಳು',
  'REPORT BREAKDOWN →': 'ವರದಿ ಸ್ಥಗಿತ →',
  'EMERGENCY SOS →': 'ತುರ್ತು SOS →',
  'Use Incident Report for vehicle punctures or mechanical faults. In an immediate emergency, call 112. You can separately send a  {value0} fleet alert from the emergency screen.':
    'ವಾಹನ ಪಂಕ್ಚರ್‌ಗಳು ಅಥವಾ ಯಾಂತ್ರಿಕ ದೋಷಗಳಿಗಾಗಿ ಘಟನೆ ವರದಿಯನ್ನು ಬಳಸಿ. ತಕ್ಷಣದ ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ, 112 ಗೆ ಕರೆ ಮಾಡಿ. ತುರ್ತು ಪರದೆಯಿಂದ ನೀವು ಪ್ರತ್ಯೇಕವಾಗಿ {value0} ಫ್ಲೀಟ್ ಎಚ್ಚರಿಕೆಯನ್ನು ಕಳುಹಿಸಬಹುದು.',
  'VERIFIED DISPATCH CONTACTS': 'ಪರಿಶೀಲಿಸಲಾದ ರವಾನೆ ಸಂಪರ್ಕಗಳು',
  'Operational Communications': 'ಕಾರ್ಯಾಚರಣಾ ಸಂವಹನಗಳು',
  '{value0} • {value1}': '{value0} • {value1}',
  'DIAL CONTACT': 'ಸಂಪರ್ಕಕ್ಕೆ ಡಯಲ್ ಮಾಡಿ',
  'OPEN EMERGENCY PROTOCOL →': 'ತುರ್ತು ಪ್ರೋಟೋಕಾಲ್ → ತೆರೆಯಿರಿ',
  'Contact channel unavailable': 'ಸಂಪರ್ಕ ಚಾನಲ್ ಲಭ್ಯವಿಲ್ಲ',
  UNAVAILABLE: 'ಲಭ್ಯವಿಲ್ಲ',
  'Selected trip: {value0}. A booked stop is not live GPS.':
    'ಆಯ್ದ ಪ್ರವಾಸ: {value0}. ಕಾಯ್ದಿರಿಸಿದ ಸ್ಟಾಪ್ ಲೈವ್ GPS ಅಲ್ಲ.',
  'Check current stop': 'ಪ್ರಸ್ತುತ ನಿಲುಗಡೆಯನ್ನು ಪರಿಶೀಲಿಸಿ',
  'CORRIDOR PLAYBOOKS': 'ಕಾರಿಡಾರ್ ಪ್ಲೇಬುಕ್‌ಗಳು',
  'Operational Reference Guides': 'ಕಾರ್ಯಾಚರಣೆಯ ಉಲ್ಲೇಖ ಮಾರ್ಗದರ್ಶಿಗಳು',
  'Search procedures (e.g. OTP, Tare, E-Way Bill)...':
    'ಹುಡುಕಾಟ ಕಾರ್ಯವಿಧಾನಗಳು (ಉದಾ. OTP, ತಾರೆ, ಇ-ವೇ ಬಿಲ್)...',
  'OPEN RELATED MODULE →': 'ಸಂಬಂಧಿತ ಮಾಡ್ಯೂಲ್ ತೆರೆಯಿರಿ →',
  'No matching guidance topics': 'ಯಾವುದೇ ಹೊಂದಾಣಿಕೆಯ ಮಾರ್ಗದರ್ಶನ ವಿಷಯಗಳಿಲ್ಲ',
  'Try adjusting your search keywords or select All Topics.':
    'ನಿಮ್ಮ ಹುಡುಕಾಟ ಕೀವರ್ಡ್‌ಗಳನ್ನು ಹೊಂದಿಸಲು ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಎಲ್ಲಾ ವಿಷಯಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'UNRESOLVED ISSUES': 'ಬಗೆಹರಿಯದ ಸಮಸ್ಯೆಗಳು',
  'In-Cab Assistance Request': 'ಇನ್-ಕ್ಯಾಬ್ ಸಹಾಯ ವಿನಂತಿ',
  'Cannot find an answer in the reference guides? Log a structured assistance request directly in your in-cab record.':
    'ಉಲ್ಲೇಖ ಮಾರ್ಗದರ್ಶಿಗಳಲ್ಲಿ ಉತ್ತರವನ್ನು ಕಂಡುಹಿಡಿಯಲಾಗಲಿಲ್ಲವೇ? ರಚನಾತ್ಮಕ ಸಹಾಯ ವಿನಂತಿಯನ್ನು ನೇರವಾಗಿ ನಿಮ್ಮ ಇನ್-ಕ್ಯಾಬ್ ದಾಖಲೆಯಲ್ಲಿ ಲಾಗ್ ಮಾಡಿ.',
  'LOG ASSISTANCE REQUEST →': 'ಲಾಗ್ ಸಹಾಯ ವಿನಂತಿ →',
  'New In-Cab Request': 'ಹೊಸ ಇನ್-ಕ್ಯಾಬ್ ವಿನಂತಿ',
  CANCEL: 'ರದ್ದುಮಾಡು',
  CATEGORY: 'ವರ್ಗ',
  SUBJECT: 'ವಿಷಯ',
  'Brief summary (e.g. Weighbridge slip mismatch)':
    'ಸಂಕ್ಷಿಪ್ತ ಸಾರಾಂಶ (ಉದಾ. ತೂಕದ ಸ್ಲಿಪ್ ಹೊಂದಿಕೆಯಾಗದಿರುವುದು)',
  DESCRIPTION: 'ವಿವರಣೆ',
  'Detail the issue, location, or consignment context...':
    'ಸಮಸ್ಯೆ, ಸ್ಥಳ ಅಥವಾ ರವಾನೆಯ ಸಂದರ್ಭವನ್ನು ವಿವರಿಸಿ...',
  'Requires an internet connection. {value0}  confirms the request only after the server stores it. For urgent help, use a configured phone contact or emergency channel.':
    'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕದ ಅಗತ್ಯವಿದೆ. ಸರ್ವರ್ ಅದನ್ನು ಸಂಗ್ರಹಿಸಿದ ನಂತರವೇ {value0} ವಿನಂತಿಯನ್ನು ಖಚಿತಪಡಿಸುತ್ತದೆ. ತುರ್ತು ಸಹಾಯಕ್ಕಾಗಿ, ಕಾನ್ಫಿಗರ್ ಮಾಡಲಾದ ಫೋನ್ ಸಂಪರ್ಕ ಅಥವಾ ತುರ್ತು ಚಾನೆಲ್ ಅನ್ನು ಬಳಸಿ.',
  'SEND SUPPORT REQUEST': 'ಬೆಂಬಲ ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಿ',
  'Support history unavailable: {value0}': 'ಬೆಂಬಲ ಇತಿಹಾಸ ಲಭ್ಯವಿಲ್ಲ: {value0}',
  'RETRY HISTORY': 'ಇತಿಹಾಸವನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ',
  '{value0} SUPPORT REQUESTS ({value1})': '{value0} ಬೆಂಬಲ ವಿನಂತಿಗಳು ({value1})',
  'HIDE ▲': 'ಮರೆಮಾಡಿ ▲',
  'VIEW ▼': 'ವೀಕ್ಷಿಸಿ ▼',
  '{value0} RECEIVED': '{value0} ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
  'REF: {value0} • {value1}': 'REF: {value0} • {value1}',
  'Pending Schedule': 'ಬಾಕಿ ಇರುವ ವೇಳಾಪಟ್ಟಿ',
  DELIVERED: 'ವಿತರಿಸಲಾಗಿದೆ',
  'IN TRANSIT': 'ಸಾರಿಗೆಯಲ್ಲಿ',
  'DESTINATION DOCK': 'ಡೆಸ್ಟಿನೇಶನ್ ಡಾಕ್',
  'ORIGIN TERMINAL': 'ಮೂಲ ಟರ್ಮಿನಲ್',
  CANCELLED: 'ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
  ASSIGNED: 'ನಿಯೋಜಿಸಲಾಗಿದೆ',
  'Historical Corridor Records': 'ಐತಿಹಾಸಿಕ ಕಾರಿಡಾರ್ ದಾಖಲೆಗಳು',
  'LOCAL ARCHIVAL REPOSITORY': 'ಸ್ಥಳೀಯ ಆರ್ಕೈವಲ್ ರೆಪೊಸಿಟರಿ',
  'Historical trips are derived from local device records and completed freight manifests. No remote sync is required to inspect archived trip milestones.':
    'ಐತಿಹಾಸಿಕ ಪ್ರವಾಸಗಳನ್ನು ಸ್ಥಳೀಯ ಸಾಧನ ದಾಖಲೆಗಳು ಮತ್ತು ಪೂರ್ಣಗೊಂಡ ಸರಕು ಮ್ಯಾನಿಫೆಸ್ಟ್‌ಗಳಿಂದ ಪಡೆಯಲಾಗಿದೆ. ಆರ್ಕೈವ್ ಮಾಡಿದ ಟ್ರಿಪ್ ಮೈಲಿಗಲ್ಲುಗಳನ್ನು ಪರಿಶೀಲಿಸಲು ಯಾವುದೇ ರಿಮೋಟ್ ಸಿಂಕ್ ಅಗತ್ಯವಿಲ್ಲ.',
  COMPLETED: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
  'COMPLETED ({value0})': 'ಪೂರ್ಣಗೊಂಡಿದೆ ({value0})',
  'ACTIVE ({value0})': 'ಸಕ್ರಿಯ ({value0})',
  'Loading historical trips from storage...':
    'ಸಂಗ್ರಹಣೆಯಿಂದ ಐತಿಹಾಸಿಕ ಪ್ರವಾಸಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'No Completed Trips': 'ಯಾವುದೇ ಪೂರ್ಣಗೊಂಡ ಪ್ರವಾಸಗಳಿಲ್ಲ',
  'No Active Trips': 'ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸಗಳಿಲ್ಲ',
  'No Historical Trips Found': 'ಯಾವುದೇ ಐತಿಹಾಸಿಕ ಪ್ರವಾಸಗಳು ಕಂಡುಬಂದಿಲ್ಲ',
  'Complete and deliver active corridor consignments to populate your completed archive.':
    'ನಿಮ್ಮ ಪೂರ್ಣಗೊಂಡ ಆರ್ಕೈವ್ ಅನ್ನು ಜನಪ್ರಿಯಗೊಳಿಸಲು ಸಕ್ರಿಯ ಕಾರಿಡಾರ್ ರವಾನೆಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ ಮತ್ತು ತಲುಪಿಸಿ.',
  'You do not currently have any active trips in progress.':
    'ನೀವು ಪ್ರಸ್ತುತ ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸಗಳನ್ನು ಪ್ರಗತಿಯಲ್ಲಿ ಹೊಂದಿಲ್ಲ.',
  '{value0} Milestones': '{value0} ಮೈಲಿಗಲ್ಲುಗಳು',
  'Delivered: {value0}': 'ವಿತರಿಸಲಾಗಿದೆ: {value0}',
  'Started: {value0}': 'ಪ್ರಾರಂಭಿಸಲಾಗಿದೆ: {value0}',
  'VIEW DOSSIER': 'ಡೋಸಿಯರ್ ವೀಕ್ಷಿಸಿ',
  'Not recorded': 'ದಾಖಲಾಗಿಲ್ಲ',
  'Origin Terminal Gate Arrival': 'ಮೂಲ ಟರ್ಮಿನಲ್ ಗೇಟ್ ಆಗಮನ',
  'Loading & Scale Weighbridge Complete': 'ಲೋಡ್ ಮತ್ತು ಸ್ಕೇಲ್ ತೂಕದ ಸೇತುವೆ ಪೂರ್ಣಗೊಂಡಿದೆ',
  'Corridor Highway Transit Departure': 'ಕಾರಿಡಾರ್ ಹೆದ್ದಾರಿ ಸಾರಿಗೆ ನಿರ್ಗಮನ',
  'Consignee Dock Gate Arrival': 'ಕನ್ಸೈನಿ ಡಾಕ್ ಗೇಟ್ ಆಗಮನ',
  'Offload & Challan Verification': 'ಆಫ್‌ಲೋಡ್ ಮತ್ತು ಚಲನ್ ಪರಿಶೀಲನೆ',
  'Consignee OTP Handover Verified': 'ರವಾನೆದಾರ OTP ಹಸ್ತಾಂತರವನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'No trip reference specified.': 'ಯಾವುದೇ ಪ್ರವಾಸದ ಉಲ್ಲೇಖವನ್ನು ನಿರ್ದಿಷ್ಟಪಡಿಸಲಾಗಿಲ್ಲ.',
  'Historical Trip Record': 'ಐತಿಹಾಸಿಕ ಪ್ರವಾಸದ ದಾಖಲೆ',
  'Compiling historical trip record...':
    'ಐತಿಹಾಸಿಕ ಪ್ರವಾಸದ ದಾಖಲೆಯನ್ನು ಸಂಕಲಿಸಲಾಗುತ್ತಿದೆ...',
  'Trip record unavailable.': 'ಪ್ರವಾಸದ ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ.',
  'Trip Dossier': 'ಟ್ರಿಪ್ ಡಾಸಿಯರ್',
  'TRIP DOCUMENT PACKET': 'ಟ್ರಿಪ್ ಡಾಕ್ಯುಮೆಂಟ್ ಪ್ಯಾಕೆಟ್',
  'ARCHIVED LOCAL CORRIDOR DOSSIER': 'ಆರ್ಕೈವ್ ಮಾಡಿದ ಸ್ಥಳೀಯ ಕಾರಿಡಾರ್ ಡೋಸಿಯರ್',
  'Consignment record safely preserved in local device storage. Milestones, cargo scale entries, and consignee sign-off proofs are available offline.':
    'ಸ್ಥಳೀಯ ಸಾಧನ ಸಂಗ್ರಹಣೆಯಲ್ಲಿ ರವಾನೆಯ ದಾಖಲೆಯನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಸಂರಕ್ಷಿಸಲಾಗಿದೆ. ಮೈಲಿಗಲ್ಲುಗಳು, ಸರಕು ಪ್ರಮಾಣದ ನಮೂದುಗಳು ಮತ್ತು ಕನ್ಸೈನಿ ಸೈನ್-ಆಫ್ ಪುರಾವೆಗಳು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಲಭ್ಯವಿದೆ.',
  'FREIGHT CORRIDOR': 'ಸರಕು ಕಾರಿಡಾರ್',
  'Driver: {value0}': 'ಚಾಲಕ: {value0}',
  'Completed: {value0}': 'ಪೂರ್ಣಗೊಂಡಿದೆ: {value0}',
  'FACILITY CONTACTS': 'ಸೌಲಭ್ಯ ಸಂಪರ್ಕಗಳು',
  'Route Terminals': 'ಮಾರ್ಗ ಟರ್ಮಿನಲ್ಗಳು',
  'ORIGIN FACILITY': 'ಮೂಲ ಸೌಕರ್ಯ',
  'DESTINATION TERMINAL': 'ಗಮ್ಯಸ್ಥಾನ ಟರ್ಮಿನಲ್',
  'CONSIGNMENT MANIFEST': 'ರವಾನೆಯ ಮ್ಯಾನಿಫೆಸ್ಟ್',
  'Cargo & Weight Summary': 'ಸರಕು ಮತ್ತು ತೂಕದ ಸಾರಾಂಶ',
  'Commercial Freight Consignment': 'ವಾಣಿಜ್ಯ ಸರಕು ಸಾಗಣೆ',
  'Category: {value0} •  {value1}': 'ವರ್ಗ: {value0} • {value1}',
  'LOADED SCALE': 'ಲೋಡ್ ಮಾಡಲಾದ ಸ್ಕೇಲ್',
  'DELIVERED SCALE': 'ವಿತರಿಸಿದ ಸ್ಕೇಲ್',
  VARIANCE: 'ವ್ಯತ್ಯಾಸ',
  '+{value0}': '+{value0}',
  'CHRONOLOGICAL TIMELINE': 'ಕ್ರೋನಾಲಾಜಿಕಲ್ ಟೈಮ್‌ಲೈನ್',
  'Milestones Audit ({value0})': 'ಮೈಲಿಗಲ್ಲುಗಳ ಆಡಿಟ್ ({value0})',
  'No milestones recorded for this trip.':
    'ಈ ಪ್ರವಾಸಕ್ಕೆ ಯಾವುದೇ ಮೈಲಿಗಲ್ಲುಗಳನ್ನು ದಾಖಲಿಸಲಾಗಿಲ್ಲ.',
  CONFIRMED: 'ದೃಢಪಡಿಸಿದೆ',
  LOCAL: 'ಸ್ಥಳೀಯ',
  'PROOF ARCHIVE': 'ಪುರಾವೆ ಆರ್ಕೈವ್',
  'Photo Evidence ({value0})': 'ಫೋಟೋ ಸಾಕ್ಷಿ ({value0})',
  'LOCAL PROOF': 'ಸ್ಥಳೀಯ ಪುರಾವೆ',
  'RELATED RECORDS': 'ಸಂಬಂಧಿತ ದಾಖಲೆಗಳು',
  'Archived Documents': 'ಆರ್ಕೈವ್ ಮಾಡಿದ ದಾಖಲೆಗಳು',
  'VIEW DELIVERY SUMMARY DOSSIER →': 'ವಿತರಣಾ ಸಾರಾಂಶ ಡೋಸಿಯರ್ ವೀಕ್ಷಿಸಿ →',
  'E-WAY BILL AVAILABILITY →': 'ಇ-ವೇ ಬಿಲ್ ಲಭ್ಯತೆ →',
  'Vehicle Breakdown': 'ವಾಹನ ಸ್ಥಗಿತ',
  'Engine failure, tyre puncture, transmission issue, or mechanical fault':
    'ಎಂಜಿನ್ ವೈಫಲ್ಯ, ಟೈರ್ ಪಂಕ್ಚರ್, ಟ್ರಾನ್ಸ್ಮಿಷನ್ ಸಮಸ್ಯೆ ಅಥವಾ ಯಾಂತ್ರಿಕ ದೋಷ',
  'Cargo Damage / Discrepancy': 'ಸರಕು ಹಾನಿ / ವ್ಯತ್ಯಾಸ',
  'Packaging tears, moisture ingress, load shifting, or carton abrasions':
    'ಪ್ಯಾಕೇಜಿಂಗ್ ಕಣ್ಣೀರು, ತೇವಾಂಶದ ಒಳಹರಿವು, ಲೋಡ್ ಶಿಫ್ಟಿಂಗ್, ಅಥವಾ ರಟ್ಟಿನ ಸವೆತಗಳು',
  'Highway Roadblock / Delay': 'ಹೆದ್ದಾರಿ ರಸ್ತೆ ತಡೆ / ವಿಳಂಬ',
  'Highway construction, police diversion, roadblock, or route obstruction':
    'ಹೆದ್ದಾರಿ ನಿರ್ಮಾಣ, ಪೋಲೀಸ್ ಮಾರ್ಗಾಂತರ, ರಸ್ತೆ ತಡೆ ಅಥವಾ ಮಾರ್ಗದ ಅಡಚಣೆ',
  'Traffic Collision / Accident': 'ಟ್ರಾಫಿಕ್ ಡಿಕ್ಕಿ / ಅಪಘಾತ',
  'Collision, graze, or accident involving your vehicle or third party':
    'ನಿಮ್ಮ ವಾಹನ ಅಥವಾ ಮೂರನೇ ವ್ಯಕ್ತಿಯನ್ನು ಒಳಗೊಂಡ ಡಿಕ್ಕಿ, ಮೇಯುವಿಕೆ ಅಥವಾ ಅಪಘಾತ',
  'FASTag / Toll Plaza Dispute': 'ಫಾಸ್ಟ್ಯಾಗ್ / ಟೋಲ್ ಪ್ಲಾಜಾ ವಿವಾದ',
  'Plaza FASTag deduction error, barrier failure, or unmapped toll':
    'ಪ್ಲಾಜಾ ಫಾಸ್ಟ್‌ಟ್ಯಾಗ್ ಕಡಿತ ದೋಷ, ತಡೆಗೋಡೆ ವೈಫಲ್ಯ ಅಥವಾ ಮ್ಯಾಪ್ ಮಾಡದ ಟೋಲ್',
  'Other Exception': 'ಇತರೆ ವಿನಾಯಿತಿ',
  'Documentation dispute or other operational disruption':
    'ದಾಖಲೆ ವಿವಾದ ಅಥವಾ ಇತರ ಕಾರ್ಯಾಚರಣೆಯ ಅಡಚಣೆ',
  'No active trip found to associate incident with.':
    'ಘಟನೆಯನ್ನು ಸಂಯೋಜಿಸಲು ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸ ಕಂಡುಬಂದಿಲ್ಲ.',
  'Photo limit': 'ಫೋಟೋ ಮಿತಿ',
  'Attach up to five incident photos.': 'ಐದು ಘಟನೆಗಳ ಫೋಟೋಗಳನ್ನು ಲಗತ್ತಿಸಿ.',
  'Camera Access Required': 'ಕ್ಯಾಮರಾ ಪ್ರವೇಶದ ಅಗತ್ಯವಿದೆ',
  'Please enable camera permissions to photograph incident evidence.':
    'ಘಟನೆಯ ಸಾಕ್ಷ್ಯವನ್ನು ಛಾಯಾಚಿತ್ರ ಮಾಡಲು ಕ್ಯಾಮರಾ ಅನುಮತಿಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.',
  'Gallery Access Required': 'ಗ್ಯಾಲರಿ ಪ್ರವೇಶದ ಅಗತ್ಯವಿದೆ',
  'Please enable photo library permissions to select photo files.':
    'ಫೋಟೋ ಫೈಲ್‌ಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ದಯವಿಟ್ಟು ಫೋಟೋ ಲೈಬ್ರರಿ ಅನುಮತಿಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.',
  'Photo Unavailable': 'ಫೋಟೋ ಲಭ್ಯವಿಲ್ಲ',
  'Could not capture or select a photo on this device. Please try again.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಫೋಟೋವನ್ನು ಸೆರೆಹಿಡಿಯಲು ಅಥವಾ ಆಯ್ಕೆ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Please provide a detailed description of the incident (at least 10 characters) explaining the situation on the road.':
    'ರಸ್ತೆಯಲ್ಲಿನ ಪರಿಸ್ಥಿತಿಯನ್ನು ವಿವರಿಸುವ ಘಟನೆಯ ವಿವರವಾದ ವಿವರಣೆಯನ್ನು (ಕನಿಷ್ಠ 10 ಅಕ್ಷರಗಳು) ಒದಗಿಸಿ.',
  'Photo upload failed': 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ವಿಫಲವಾಗಿದೆ',
  'Reporting Error': 'ವರದಿ ಮಾಡುವ ದೋಷ',
  'Report Incident': 'ಘಟನೆ ವರದಿ ಮಾಡಿ',
  'Loading incident reporting context...':
    'ಘಟನೆ ವರದಿ ಮಾಡುವ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Trip context not found.': 'ಪ್ರವಾಸದ ಸಂದರ್ಭ ಕಂಡುಬಂದಿಲ್ಲ.',
  'INCIDENT REPORTING': 'ಘಟನೆ ವರದಿ',
  'Text-only reports can wait in the sync queue when offline. Attached photos must upload before the report is submitted. The operations desk receives the report after server confirmation.':
    'ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿರುವಾಗ ಪಠ್ಯ-ಮಾತ್ರ ವರದಿಗಳು ಸಿಂಕ್ ಕ್ಯೂನಲ್ಲಿ ಕಾಯಬಹುದು. ವರದಿಯನ್ನು ಸಲ್ಲಿಸುವ ಮೊದಲು ಲಗತ್ತಿಸಲಾದ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಬೇಕು. ಸರ್ವರ್ ದೃಢೀಕರಣದ ನಂತರ ಕಾರ್ಯಾಚರಣೆಯ ಡೆಸ್ಕ್ ವರದಿಯನ್ನು ಸ್ವೀಕರಿಸುತ್ತದೆ.',
  'ACTIVE CORRIDOR': 'ಸಕ್ರಿಯ ಕಾರಿಡಾರ್',
  VEHICLE: 'ವಾಹನ',
  'INCIDENT CLASSIFICATION *': 'ಘಟನೆಯ ವರ್ಗೀಕರಣ *',
  EXPLANATION: 'ವಿವರಣೆ',
  'Detailed Incident Description *': 'ವಿವರವಾದ ಘಟನೆಯ ವಿವರಣೆ *',
  'Describe the location, nature of delay or mechanical problem, and any immediate actions taken:':
    'ಸ್ಥಳ, ವಿಳಂಬದ ಸ್ವರೂಪ ಅಥವಾ ಯಾಂತ್ರಿಕ ಸಮಸ್ಯೆ ಮತ್ತು ತೆಗೆದುಕೊಂಡ ಯಾವುದೇ ತಕ್ಷಣದ ಕ್ರಮಗಳನ್ನು ವಿವರಿಸಿ:',
  'e.g. Right rear dual tyre puncture near Ghoti toll plaza on NH44. Vehicle parked safely in service lane. Awaiting mobile tyre technician.':
    'ಉದಾ. NH44 ನಲ್ಲಿ ಘೋಟಿ ಟೋಲ್ ಪ್ಲಾಜಾ ಬಳಿ ಬಲ ಹಿಂಭಾಗದ ಡ್ಯುಯಲ್ ಟೈರ್ ಪಂಕ್ಚರ್. ವಾಹನವನ್ನು ಸರ್ವೀಸ್ ಲೇನ್‌ನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಮೊಬೈಲ್ ಟೈರ್ ತಂತ್ರಜ್ಞರಿಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ.',
  'Minimum 10 characters': 'ಕನಿಷ್ಠ 10 ಅಕ್ಷರಗಳು',
  '{value0} characters': '{value0} ಅಕ್ಷರಗಳು',
  'OPTIONAL EVIDENCE': 'ಐಚ್ಛಿಕ ಪುರಾವೆ',
  'Supporting Photos': 'ಪೋಷಕ ಫೋಟೋಗಳು',
  'Attach photo proof of vehicle component, highway obstruction, or damaged goods (optional):':
    'ವಾಹನದ ಘಟಕ, ಹೆದ್ದಾರಿ ಅಡಚಣೆ ಅಥವಾ ಹಾನಿಗೊಳಗಾದ ಸರಕುಗಳ ಫೋಟೋ ಪುರಾವೆ ಲಗತ್ತಿಸಿ (ಐಚ್ಛಿಕ):',
  CAMERA: 'ಕ್ಯಾಮರಾ',
  GALLERY: 'ಗ್ಯಾಲರಿ',
  'SUBMIT INCIDENT REPORT →': 'ಘಟನೆಯ ವರದಿಯನ್ನು ಸಲ್ಲಿಸಿ →',
  'FASTag / Toll Dispute': 'ಫಾಸ್ಟ್ಯಾಗ್ / ಟೋಲ್ ವಿವಾದ',
  'Other Operational Exception': 'ಇತರ ಕಾರ್ಯಾಚರಣೆಯ ವಿನಾಯಿತಿ',
  'Incident ID is required to view incident status.':
    'ಘಟನೆಯ ಸ್ಥಿತಿಯನ್ನು ವೀಕ್ಷಿಸಲು ಘಟನೆಯ ಐಡಿ ಅಗತ್ಯವಿದೆ.',
  'Incident Status': 'ಘಟನೆಯ ಸ್ಥಿತಿ',
  Details: 'ವಿವರಗಳು',
  'RESOLVING INCIDENT DOSSIER...': 'ಘಟನೆಯ ದಸ್ತಾವೇಜನ್ನು ಪರಿಹರಿಸಲಾಗುತ್ತಿದೆ...',
  'Incident Report Not Found': 'ಘಟನೆಯ ವರದಿ ಕಂಡುಬಂದಿಲ್ಲ',
  'Could not load incident report for reference: {value0}':
    'ಉಲ್ಲೇಖಕ್ಕಾಗಿ ಘಟನೆ ವರದಿಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ: {value0}',
  'LOCAL DRAFT': 'ಸ್ಥಳೀಯ ಕರಡು',
  SYNCED: 'ಸಿಂಕ್ ಮಾಡಲಾಗಿದೆ',
  'QUEUED ON THIS DEVICE': 'ಈ ಸಾಧನದಲ್ಲಿ ಸರದಿಯಲ್ಲಿದೆ',
  'RECEIVED BY THE SERVER': 'ಸರ್ವರ್‌ನಿಂದ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
  'Operations has not received this report yet. The sync queue will retry when connectivity returns.':
    'ಕಾರ್ಯಾಚರಣೆಗಳು ಈ ವರದಿಯನ್ನು ಇನ್ನೂ ಸ್ವೀಕರಿಸಿಲ್ಲ. ಸಂಪರ್ಕವು ಹಿಂತಿರುಗಿದಾಗ ಸಿಂಕ್ ಕ್ಯೂ ಮರುಪ್ರಯತ್ನಿಸುತ್ತದೆ.',
  'The server has recorded this report. An operations response is still pending.':
    'ಸರ್ವರ್ ಈ ವರದಿಯನ್ನು ದಾಖಲಿಸಿದೆ. ಕಾರ್ಯಾಚರಣೆಯ ಪ್ರತಿಕ್ರಿಯೆಯು ಇನ್ನೂ ಬಾಕಿಯಿದೆ.',
  'INCIDENT DOSSIER': 'ಘಟನೆ ದಾಖಲೆ',
  'Report Overview': 'ವರದಿ ಅವಲೋಕನ',
  'REFERENCE NUMBER': 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ',
  'RECORDED AT': 'ನಲ್ಲಿ ದಾಖಲಿಸಲಾಗಿದೆ',
  'TRIAGE TARGET (48H PRD)': 'ಟ್ರೈಜ್ ಟಾರ್ಗೆಟ್ (48H PRD)',
  'LINKED TRIP': 'ಲಿಂಕ್ಡ್ ಟ್ರಿಪ್',
  'ROUTE CORRIDOR': 'ಮಾರ್ಗ ಕಾರಿಡಾರ್',
  'DRIVER STATEMENT': 'ಚಾಲಕ ಹೇಳಿಕೆ',
  'Incident Explanation': 'ಘಟನೆಯ ವಿವರಣೆ',
  'SUPPORTING PROOF': 'ಪೋಷಕ ಪುರಾವೆ',
  'Attached Evidence': 'ಲಗತ್ತಿಸಲಾದ ಸಾಕ್ಷ್ಯ',
  '{value0} supporting photo {value1} linked to this report:':
    '{value0} ಬೆಂಬಲಿತ ಫೋಟೋ {value1} ಅನ್ನು ಈ ವರದಿಗೆ ಲಿಂಕ್ ಮಾಡಲಾಗಿದೆ:',
  '{value0} photos are linked on the server but are not cached on this device.':
    '{value0} ಫೋಟೋಗಳನ್ನು ಸರ್ವರ್‌ನಲ್ಲಿ ಲಿಂಕ್ ಮಾಡಲಾಗಿದೆ ಆದರೆ ಈ ಸಾಧನದಲ್ಲಿ ಸಂಗ್ರಹವಾಗಿಲ್ಲ.',
  'No supporting photos were attached to this report.':
    'ಈ ವರದಿಗೆ ಯಾವುದೇ ಪೋಷಕ ಫೋಟೋಗಳನ್ನು ಲಗತ್ತಿಸಲಾಗಿಲ್ಲ.',
  '{value0} control desk prioritizes highway incidents according to safety severity. Mechanical breakdowns and roadblock diversions receive prioritized routing support.':
    'ಸುರಕ್ಷತೆಯ ತೀವ್ರತೆಗೆ ಅನುಗುಣವಾಗಿ {value0} ನಿಯಂತ್ರಣ ಡೆಸ್ಕ್ ಹೆದ್ದಾರಿ ಘಟನೆಗಳಿಗೆ ಆದ್ಯತೆ ನೀಡುತ್ತದೆ. ಯಾಂತ್ರಿಕ ಸ್ಥಗಿತಗಳು ಮತ್ತು ರಸ್ತೆ ತಡೆ ತಿರುವುಗಳು ಆದ್ಯತೆಯ ರೂಟಿಂಗ್ ಬೆಂಬಲವನ್ನು ಪಡೆಯುತ್ತವೆ.',
  'RETURN TO ACTIVE TRIP CONSOLE': 'ಸಕ್ರಿಯ ಟ್ರಿಪ್ ಕನ್ಸೋಲ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  '← BACK TO DASHBOARD': '← ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  'Could not check review status. Reconnect and retry.':
    'ಪರಿಶೀಲನೆ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮರುಸಂಪರ್ಕಿಸಿ ಮತ್ತು ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Already reviewed': 'ಈಗಾಗಲೇ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'Your Driver documents are already approved. No new upload is needed.':
    'ನಿಮ್ಮ ಚಾಲಕ ದಾಖಲೆಗಳನ್ನು ಈಗಾಗಲೇ ಅನುಮೋದಿಸಲಾಗಿದೆ. ಯಾವುದೇ ಹೊಸ ಅಪ್ಲೋಡ್ ಅಗತ್ಯವಿಲ್ಲ.',
  'Review status updated': 'ಪರಿಶೀಲನಾ ಸ್ಥಿತಿಯನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ',
  'Document submission is closed. Your current server review status is shown.':
    'ಡಾಕ್ಯುಮೆಂಟ್ ಸಲ್ಲಿಕೆಯನ್ನು ಮುಚ್ಚಲಾಗಿದೆ. ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸರ್ವರ್ ವಿಮರ್ಶೆ ಸ್ಥಿತಿಯನ್ನು ತೋರಿಸಲಾಗಿದೆ.',
  'Upload Failed': 'ಅಪ್‌ಲೋಡ್ ವಿಫಲವಾಗಿದೆ',
  'Camera Permission Required': 'ಕ್ಯಾಮರಾ ಅನುಮತಿ ಅಗತ್ಯವಿದೆ',
  'Please allow camera access in your device settings to photograph verification documents.':
    'ಛಾಯಾಚಿತ್ರ ಪರಿಶೀಲನೆ ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳಿಗೆ ನಿಮ್ಮ ಸಾಧನದ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಕ್ಯಾಮರಾ ಪ್ರವೇಶವನ್ನು ದಯವಿಟ್ಟು ಅನುಮತಿಸಿ.',
  'Capture Error': 'ಕ್ಯಾಪ್ಚರ್ ದೋಷ',
  'Could not access device camera.': 'ಸಾಧನದ ಕ್ಯಾಮರಾವನ್ನು ಪ್ರವೇಶಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Photo Library Permission Required': 'ಫೋಟೋ ಲೈಬ್ರರಿ ಅನುಮತಿ ಅಗತ್ಯವಿದೆ',
  'Please allow photo library access in your device settings to select document files.':
    'ಡಾಕ್ಯುಮೆಂಟ್ ಫೈಲ್‌ಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸಾಧನದ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಫೋಟೋ ಲೈಬ್ರರಿ ಪ್ರವೇಶವನ್ನು ಅನುಮತಿಸಿ.',
  'Picker Error': 'ಪಿಕರ್ ದೋಷ',
  'Could not open device photo library.':
    'ಸಾಧನದ ಫೋಟೋ ಲೈಬ್ರರಿಯನ್ನು ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Upload {value0}': 'ಅಪ್‌ಲೋಡ್ {value0}',
  'Choose how you want to upload this identity document:':
    'ಈ ಗುರುತಿನ ಡಾಕ್ಯುಮೆಂಟ್ ಅನ್ನು ನೀವು ಹೇಗೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಬಯಸುತ್ತೀರಿ ಎಂಬುದನ್ನು ಆರಿಸಿ:',
  'Required Documents Missing': 'ಅಗತ್ಯವಿರುವ ದಾಖಲೆಗಳು ಕಾಣೆಯಾಗಿದೆ',
  'Upload both Aadhaar Front and Commercial Driving License photos before submission.':
    'ಸಲ್ಲಿಸುವ ಮೊದಲು ಆಧಾರ್ ಮುಂಭಾಗ ಮತ್ತು ವಾಣಿಜ್ಯ ಚಾಲನಾ ಪರವಾನಗಿ ಫೋಟೋಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
  'Could not submit documents. Please retry.':
    'ದಾಖಲೆಗಳನ್ನು ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Sign out and return to the login screen to switch driver accounts?':
    'ಡ್ರೈವರ್ ಖಾತೆಗಳನ್ನು ಬದಲಾಯಿಸಲು ಸೈನ್ ಔಟ್ ಮಾಡಿ ಮತ್ತು ಲಾಗಿನ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಹಿಂತಿರುಗಬೇಕೆ?',
  'Image uploaded and ready for Admin review':
    'ಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ ಮತ್ತು ನಿರ್ವಾಹಕರ ವಿಮರ್ಶೆಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  'Image selected but not uploaded': 'ಚಿತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ ಆದರೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿಲ್ಲ',
  'Required document image': 'ಅಗತ್ಯವಿರುವ ಡಾಕ್ಯುಮೆಂಟ್ ಚಿತ್ರ',
  'Optional document image': 'ಐಚ್ಛಿಕ ಡಾಕ್ಯುಮೆಂಟ್ ಚಿತ್ರ',
  UPLOADED: 'ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ',
  REQUIRED: 'ಅಗತ್ಯವಿದೆ',
  OPTIONAL: 'ಐಚ್ಛಿಕ',
  'RETAKE ↺': 'ರೀಟೇಕ್ ↺',
  Camera: 'ಕ್ಯಾಮೆರಾ',
  Gallery: 'ಗ್ಯಾಲರಿ',
  'Checking document review status': 'ಡಾಕ್ಯುಮೆಂಟ್ ಪರಿಶೀಲನೆ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ',
  'Could not check review status': 'ಪರಿಶೀಲನೆ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  'Restoring Driver profile': 'ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಮರುಸ್ಥಾಪಿಸಲಾಗುತ್ತಿದೆ',
  'Driver Document Review': 'ಚಾಲಕ ಡಾಕ್ಯುಮೆಂಟ್ ವಿಮರ್ಶೆ',
  '📋 DRIVER DOCUMENT REVIEW': '📋 ಚಾಲಕ ಡಾಕ್ಯುಮೆಂಟ್ ವಿಮರ್ಶೆ',
  'Documents are submitted privately for independent Admin review. Manual review does not verify identity or licence validity.':
    'ಸ್ವತಂತ್ರ ನಿರ್ವಾಹಕ ಪರಿಶೀಲನೆಗಾಗಿ ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳನ್ನು ಖಾಸಗಿಯಾಗಿ ಸಲ್ಲಿಸಲಾಗುತ್ತದೆ. ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆಯು ಗುರುತನ್ನು ಅಥವಾ ಪರವಾನಗಿ ಮಾನ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸುವುದಿಲ್ಲ.',
  'CASE: {value0}': 'ಪ್ರಕರಣ: {value0}',
  Driver: 'ಚಾಲಕ',
  'REGISTERED: {value0}': 'ನೋಂದಾಯಿಸಲಾಗಿದೆ: {value0}',
  'Fleet: {value0} • Vehicle:  {value1}': 'ಫ್ಲೀಟ್: {value0} • ವಾಹನ: {value1}',
  'Retry status': 'ಸ್ಥಿತಿಯನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ',
  'Required documents reviewed. An Admin must record final approval.':
    'ಅಗತ್ಯ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ನಿರ್ವಾಹಕರು ಅಂತಿಮ ಅನುಮೋದನೆಯನ್ನು ದಾಖಲಿಸಬೇಕು.',
  'Review or replace any document marked below. Uploading alone does not approve your Driver profile.':
    'ಕೆಳಗೆ ಗುರುತಿಸಲಾದ ಯಾವುದೇ ಡಾಕ್ಯುಮೆಂಟ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಬದಲಾಯಿಸಿ. ಕೇವಲ ಅಪ್‌ಲೋಡ್ ಮಾಡುವುದರಿಂದ ನಿಮ್ಮ ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಅನುಮೋದಿಸುವುದಿಲ್ಲ.',
  'Document review details': 'ಡಾಕ್ಯುಮೆಂಟ್ ಪರಿಶೀಲನೆ ವಿವರಗಳು',
  'Hide document details': 'ಡಾಕ್ಯುಮೆಂಟ್ ವಿವರಗಳನ್ನು ಮರೆಮಾಡಿ',
  'Show document details': 'ಡಾಕ್ಯುಮೆಂಟ್ ವಿವರಗಳನ್ನು ತೋರಿಸಿ',
  'Aadhaar front': 'ಆಧಾರ್ ಮುಂಭಾಗ',
  'Aadhaar back (optional)': 'ಆಧಾರ್ ಹಿಂದಕ್ಕೆ (ಐಚ್ಛಿಕ)',
  'Driving licence': 'ಚಾಲನಾ ಪರವಾನಗಿ',
  Expired: 'ಅವಧಿ ಮೀರಿದೆ',
  Reviewed: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  REJECTED: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
  'Rejected · upload replacement': 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ · ಬದಲಿ ಅಪ್ಲೋಡ್',
  'Independent Admin resolution required': 'ಸ್ವತಂತ್ರ ನಿರ್ವಾಹಕ ನಿರ್ಣಯದ ಅಗತ್ಯವಿದೆ',
  'Needs review': 'ವಿಮರ್ಶೆಯ ಅಗತ್ಯವಿದೆ',
  'Current document decisions unavailable. Refresh to check.':
    'ಪ್ರಸ್ತುತ ಡಾಕ್ಯುಮೆಂಟ್ ನಿರ್ಧಾರಗಳು ಲಭ್ಯವಿಲ್ಲ. ಪರಿಶೀಲಿಸಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'ACTION REQUIRED': 'ಕ್ರಿಯೆಯ ಅಗತ್ಯವಿದೆ',
  'Upload Verification Documents': 'ಪರಿಶೀಲನಾ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
  'Upload readable Aadhaar and driving licence images that you are authorized to submit.':
    'ನೀವು ಸಲ್ಲಿಸಲು ಅಧಿಕಾರ ಹೊಂದಿರುವ ಓದಬಹುದಾದ ಆಧಾರ್ ಮತ್ತು ಡ್ರೈವಿಂಗ್ ಲೈಸೆನ್ಸ್ ಚಿತ್ರಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
  'SUBMIT VERIFICATION DOCUMENTS →': 'ಪರಿಶೀಲನೆ ದಾಖಲೆಗಳನ್ನು ಸಲ್ಲಿಸಿ →',
  'Submitting...': 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ...',
  'IN REVIEW': 'ವಿಮರ್ಶೆಯಲ್ಲಿ',
  'Under Operations Review': 'ಕಾರ್ಯಾಚರಣೆಗಳ ವಿಮರ್ಶೆ ಅಡಿಯಲ್ಲಿ',
  'All required identification records were submitted on':
    'ಅಗತ್ಯವಿರುವ ಎಲ್ಲಾ ಗುರುತಿನ ದಾಖಲೆಗಳನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ',
  'an earlier date': 'ಹಿಂದಿನ ದಿನಾಂಕ',
  'An Admin must explicitly approve the Driver after document review.':
    'ಡಾಕ್ಯುಮೆಂಟ್ ಪರಿಶೀಲನೆಯ ನಂತರ ನಿರ್ವಾಹಕರು ಡ್ರೈವರ್ ಅನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಅನುಮೋದಿಸಬೇಕು.',
  'REFRESH REVIEW STATUS': 'ರಿಫ್ರೆಶ್ ರಿವ್ಯೂ ಸ್ಟೇಟಸ್',
  'Review status unavailable': 'ಪರಿಶೀಲನೆ ಸ್ಥಿತಿ ಲಭ್ಯವಿಲ್ಲ',
  'An independent {value0} Admin must approve your Driver profile after document review. Manual review does not establish issuer authenticity.':
    'ಡಾಕ್ಯುಮೆಂಟ್ ಪರಿಶೀಲನೆಯ ನಂತರ ಸ್ವತಂತ್ರ {value0} ನಿರ್ವಾಹಕರು ನಿಮ್ಮ ಡ್ರೈವರ್ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಅನುಮೋದಿಸಬೇಕು. ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆಯು ವಿತರಕರ ದೃಢೀಕರಣವನ್ನು ಸ್ಥಾಪಿಸುವುದಿಲ್ಲ.',
  'INDEPENDENT ADMIN REVIEW': 'ಸ್ವತಂತ್ರ ನಿರ್ವಾಹಕರ ವಿಮರ್ಶೆ',
  'Driver Profile Approved': 'ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನುಮೋದಿಸಲಾಗಿದೆ',
  'INDEPENDENT ADMIN REVIEW COMPLETE': 'ಸ್ವತಂತ್ರ ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಂಡಿದೆ',
  'Your Driver profile was approved after independent Admin document review. This does not establish government or issuer authenticity. The server rechecks document readiness before pickup and departure.':
    'ಸ್ವತಂತ್ರ ನಿರ್ವಾಹಕ ಡಾಕ್ಯುಮೆಂಟ್ ಪರಿಶೀಲನೆಯ ನಂತರ ನಿಮ್ಮ ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ. ಇದು ಸರ್ಕಾರ ಅಥವಾ ವಿತರಕರ ದೃಢೀಕರಣವನ್ನು ಸ್ಥಾಪಿಸುವುದಿಲ್ಲ. ಪಿಕಪ್ ಮತ್ತು ನಿರ್ಗಮನದ ಮೊದಲು ಸರ್ವರ್ ಡಾಕ್ಯುಮೆಂಟ್ ಸಿದ್ಧತೆಯನ್ನು ಮರುಪರಿಶೀಲಿಸುತ್ತದೆ.',
  'PROCEED TO DISPATCH DASHBOARD →': 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ರವಾನಿಸಲು ಮುಂದುವರಿಯಿರಿ →',
  'VERIFICATION FAILED': 'ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ',
  'Operations Desk Rejection': 'ಕಾರ್ಯಾಚರಣೆಗಳ ಡೆಸ್ಕ್ ನಿರಾಕರಣೆ',
  'REASON: {value0}': 'ಕಾರಣ: {value0}',
  'The document image was blurred or unreadable during operations review.':
    'ಕಾರ್ಯಾಚರಣೆಗಳ ಪರಿಶೀಲನೆಯ ಸಮಯದಲ್ಲಿ ಡಾಕ್ಯುಮೆಂಟ್ ಚಿತ್ರವು ಮಸುಕಾಗಿದೆ ಅಥವಾ ಓದಲಾಗುವುದಿಲ್ಲ.',
  'Please re-capture high-contrast document images under clear lighting and submit again.':
    'ದಯವಿಟ್ಟು ಸ್ಪಷ್ಟವಾದ ಬೆಳಕಿನ ಅಡಿಯಲ್ಲಿ ಹೈ-ಕಾಂಟ್ರಾಸ್ಟ್ ಡಾಕ್ಯುಮೆಂಟ್ ಚಿತ್ರಗಳನ್ನು ಮರು-ಕ್ಯಾಪ್ಚರ್ ಮಾಡಿ ಮತ್ತು ಮತ್ತೆ ಸಲ್ಲಿಸಿ.',
  'RE-SUBMIT VERIFICATION DOCUMENTS ↺': 'ಪರಿಶೀಲನೆ ದಾಖಲೆಗಳನ್ನು ಮರು-ಸಲ್ಲಿಸಿ ↺',
  'RETURN TO IN-CAB DASHBOARD': 'ಇನ್-ಕ್ಯಾಬ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  'SIGN OUT / SWITCH DRIVER ↺': 'ಸೈನ್ ಔಟ್ / ಸ್ವಿಚ್ ಡ್ರೈವರ್ ↺',
  'Permission Granted': 'ಅನುಮತಿ ನೀಡಲಾಗಿದೆ',
  'Access for {value0} has been enabled.': '{value0} ಗೆ ಪ್ರವೇಶವನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಲಾಗಿದೆ.',
  'Permission Denied': 'ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ',
  'Permission was declined. You can continue using manual operational workflows, or enable access anytime in System Settings.':
    'ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ನೀವು ಹಸ್ತಚಾಲಿತ ಕಾರ್ಯಾಚರಣೆಯ ಕೆಲಸದ ಹರಿವುಗಳನ್ನು ಬಳಸುವುದನ್ನು ಮುಂದುವರಿಸಬಹುದು ಅಥವಾ ಸಿಸ್ಟಂ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಪ್ರವೇಶವನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಬಹುದು.',
  Notice: 'ಗಮನಿಸಿ',
  'Settings Unsupported': 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಬೆಂಬಲಿತವಾಗಿಲ್ಲ',
  'Please open your device System Settings manually to grant hardware permissions for {value0}.':
    '{value0} ಗೆ ಹಾರ್ಡ್‌ವೇರ್ ಅನುಮತಿಗಳನ್ನು ನೀಡಲು ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸಾಧನದ ಸಿಸ್ಟಂ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ಹಸ್ತಚಾಲಿತವಾಗಿ ತೆರೆಯಿರಿ.',
  GRANTED: 'ಮಂಜೂರು ಮಾಡಲಾಗಿದೆ',
  DENIED: 'ನಿರಾಕರಿಸಲಾಗಿದೆ',
  PENDING: 'ಬಾಕಿಯಿದೆ',
  'Hardware & Permissions': 'ಯಂತ್ರಾಂಶ ಮತ್ತು ಅನುಮತಿಗಳು',
  'In-Cab Sensor Access': 'ಇನ್-ಕ್ಯಾಬ್ ಸೆನ್ಸರ್ ಪ್ರವೇಶ',
  'OS INTERFACES': 'OS ಇಂಟರ್ಫೇಸ್‌ಗಳು',
  REFRESH: 'ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'Driver Hardware Console': 'ಚಾಲಕ ಯಂತ್ರಾಂಶ ಕನ್ಸೋಲ್',
  'In-cab sensors capture verified GPS telematics, tare weight slips, and inspection evidence. Permission denial never crashes the app—manual fallbacks remain available.':
    'ಇನ್-ಕ್ಯಾಬ್ ಸಂವೇದಕಗಳು ಪರಿಶೀಲಿಸಿದ GPS ಟೆಲಿಮ್ಯಾಟಿಕ್ಸ್, ಟೇರ್ ತೂಕದ ಸ್ಲಿಪ್‌ಗಳು ಮತ್ತು ತಪಾಸಣೆ ಪುರಾವೆಗಳನ್ನು ಸೆರೆಹಿಡಿಯುತ್ತವೆ. ಅನುಮತಿ ನಿರಾಕರಣೆಯು ಅಪ್ಲಿಕೇಶನ್ ಅನ್ನು ಎಂದಿಗೂ ಕ್ರ್ಯಾಶ್ ಮಾಡುವುದಿಲ್ಲ-ಹಸ್ತಚಾಲಿತ ಫಾಲ್ಬ್ಯಾಕ್ಗಳು ​​ಲಭ್ಯವಿರುತ್ತವೆ.',
  'HARDWARE CAPABILITY': 'ಹಾರ್ಡ್ವೇರ್ ಸಾಮರ್ಥ್ಯ',
  'Why Needed:': 'ಏಕೆ ಬೇಕು:',
  'Sensor Access Denied': 'ಸೆನ್ಸರ್ ಪ್ರವೇಶವನ್ನು ನಿರಾಕರಿಸಲಾಗಿದೆ',
  'OPEN DEVICE SETTINGS ↗': 'ಸಾಧನ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ ↗',
  '✓ ACCESS ACTIVE & AUTHORIZED': '✓ ಪ್ರವೇಶ ಸಕ್ರಿಯ ಮತ್ತು ಅಧಿಕೃತ',
  'RETRY PERMISSION →': 'ಅನುಮತಿಯನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ →',
  'GRANT SENSOR PERMISSION →': 'ಗ್ರಾಂಟ್ ಸೆನ್ಸರ್ ಅನುಮತಿ →',
  'SYSTEM STABILITY': 'ಸಿಸ್ಟಮ್ ಸ್ಥಿರತೆ',
  'Recovery Navigation': 'ರಿಕವರಿ ನ್ಯಾವಿಗೇಷನ್',
  'If any device capability fails or causes instability, you can always return safely to the primary dispatch dashboard.':
    'ಯಾವುದೇ ಸಾಧನದ ಸಾಮರ್ಥ್ಯವು ವಿಫಲವಾದರೆ ಅಥವಾ ಅಸ್ಥಿರತೆಯನ್ನು ಉಂಟುಮಾಡಿದರೆ, ನೀವು ಯಾವಾಗಲೂ ಪ್ರಾಥಮಿಕ ರವಾನೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಸುರಕ್ಷಿತವಾಗಿ ಹಿಂತಿರುಗಬಹುದು.',
  'RETURN TO DASHBOARD': 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  'AT PICKUP': 'ಪಿಕಪ್ ನಲ್ಲಿ',
  LOADED: 'ಲೋಡ್ ಮಾಡಲಾಗಿದೆ',
  'AT DELIVERY': 'ವಿತರಣೆಯಲ್ಲಿ',
  DISPUTED: 'ವಿವಾದಿತ',
  'Consignment ID is missing from the route.': 'ಮಾರ್ಗದಿಂದ ರವಾನೆ ಐಡಿ ಕಾಣೆಯಾಗಿದೆ.',
  'Consignment Details': 'ರವಾನೆಯ ವಿವರಗಳು',
  'LOADING CONSIGNMENT DETAILS...': 'ರವಾನೆಯ ವಿವರಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Consignment Not Found': 'ರವಾನೆ ಕಂಡುಬಂದಿಲ್ಲ',
  'Shipment {value0} could not be retrieved.':
    'ಶಿಪ್‌ಮೆಂಟ್ {value0} ಅನ್ನು ಹಿಂಪಡೆಯಲಾಗಲಿಲ್ಲ.',
  'RETRY LOADING': 'ಲೋಡ್ ಮಾಡಲು ಮರುಪ್ರಯತ್ನಿಸಿ',
  '← RETURN TO SHIPMENTS LIST': '← ಸಾಗಣೆಗಳ ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿ',
  'Seller-confirmed packing allowances, not scale measurements. Driver records actual pickup and delivery measurements separately.':
    'ಮಾರಾಟಗಾರ-ದೃಢೀಕರಿಸಿದ ಪ್ಯಾಕಿಂಗ್ ಭತ್ಯೆಗಳು, ಪ್ರಮಾಣದ ಅಳತೆಗಳಲ್ಲ. ಚಾಲಕರು ನಿಜವಾದ ಪಿಕಪ್ ಮತ್ತು ವಿತರಣಾ ಅಳತೆಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ದಾಖಲಿಸುತ್ತಾರೆ.',
  'COMMERCIAL ORDER REF': 'ಕಮರ್ಷಿಯಲ್ ಆರ್ಡರ್ ರೆಫ್',
  'CORRIDOR ROUTE': 'ಕಾರಿಡಾರ್ ಮಾರ್ಗ',
  'ASSIGNMENT STATUS': 'ನಿಯೋಜನೆ ಸ್ಥಿತಿ',
  'ORIGIN / PICKUP FACILITY': 'ಮೂಲ / ಪಿಕಪ್ ಸೌಲಭ್ಯ',
  'STAGE 1: PICKUP': 'ಹಂತ 1: ಪಿಕಪ್',
  'PLANNED PICKUP WINDOW': 'ಯೋಜಿತ ಪಿಕಪ್ ವಿಂಡೋ',
  'DESTINATION / RECEIVER HUB': 'ಗಮ್ಯಸ್ಥಾನ / ರಿಸೀವರ್ ಹಬ್',
  'STAGE 2: DELIVERY': 'ಹಂತ 2: ವಿತರಣೆ',
  'PLANNED DELIVERY DEADLINE': 'ಯೋಜಿತ ಡೆಲಿವರಿ ಗಡುವು',
  'PHYSICAL CONSIGNMENT': 'ಭೌತಿಕ ರವಾನೆ',
  'Cargo Manifest Details': 'ಕಾರ್ಗೋ ಮ್ಯಾನಿಫೆಸ್ಟ್ ವಿವರಗಳು',
  'COMMODITY DESCRIPTION': 'ಸರಕು ವಿವರಣೆ',
  'Category: {value0}': 'ವರ್ಗ: {value0}',
  HAZARDOUS: 'ಅಪಾಯಕಾರಿ',
  'NON-HAZARDOUS': 'ಅಪಾಯಕಾರಿಯಲ್ಲದ',
  'GROSS WEIGHT': 'ಗ್ರಾಸ್ ತೂಕ',
  'PACKAGE COUNT': 'ಪ್ಯಾಕೇಜ್ COUNT',
  '{value0} Units': '{value0} ಘಟಕಗಳು',
  'BILLING UNIT': 'ಬಿಲ್ಲಿಂಗ್ ಘಟಕ',
  'DISPATCHED ASSET': 'ರವಾನೆಯಾದ ಆಸ್ತಿ',
  'LOCKED ASSET': 'ಲಾಕ್ಡ್ ಸ್ವತ್ತು',
  'REGISTRATION PLATE': 'ನೋಂದಣಿ ಪ್ಲೇಟ್',
  'PAYLOAD CAPACITY': 'ಪೇಲೋಡ್ ಸಾಮರ್ಥ್ಯ',
  'Multi-Axle': 'ಮಲ್ಟಿ-ಆಕ್ಸಲ್',
  'Fleet Assigned • Vehicle cannot be replaced by driver without dispatcher authorization.':
    'ಫ್ಲೀಟ್ ನಿಯೋಜಿಸಲಾಗಿದೆ • ರವಾನೆದಾರರ ಅನುಮತಿಯಿಲ್ಲದೆ ವಾಹನವನ್ನು ಚಾಲಕರಿಂದ ಬದಲಾಯಿಸಲಾಗುವುದಿಲ್ಲ.',
  'Dialer unavailable': 'ಡಯಲರ್ ಲಭ್ಯವಿಲ್ಲ',
  'Please dial {value0} directly from your phone.':
    'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಫೋನ್‌ನಿಂದ ನೇರವಾಗಿ {value0} ಅನ್ನು ಡಯಲ್ ಮಾಡಿ.',
  'The server did not confirm the fleet alert.':
    'ಫ್ಲೀಟ್ ಎಚ್ಚರಿಕೆಯನ್ನು ಸರ್ವರ್ ದೃಢೀಕರಿಸಲಿಲ್ಲ.',
  'Fleet alert not sent': 'ಫ್ಲೀಟ್ ಎಚ್ಚರಿಕೆಯನ್ನು ಕಳುಹಿಸಲಾಗಿಲ್ಲ',
  '{value0} Call 112 directly if you need emergency help.':
    '{value0} ನಿಮಗೆ ತುರ್ತು ಸಹಾಯದ ಅಗತ್ಯವಿದ್ದರೆ ನೇರವಾಗಿ 112 ಗೆ ಕರೆ ಮಾಡಿ.',
  'Emergency help': 'ತುರ್ತು ಸಹಾಯ',
  'Call services or alert your fleet': 'ಸೇವೆಗಳಿಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ ನಿಮ್ಮ ಫ್ಲೀಟ್ ಅನ್ನು ಎಚ್ಚರಿಸಿ',
  'If anyone is in danger, call emergency services now. A fleet alert only appears in {value0}; it does not dispatch police, an ambulance, or rescue.':
    'ಯಾರಾದರೂ ಅಪಾಯದಲ್ಲಿದ್ದರೆ, ಈಗ ತುರ್ತು ಸೇವೆಗಳಿಗೆ ಕರೆ ಮಾಡಿ. ಫ್ಲೀಟ್ ಎಚ್ಚರಿಕೆಯು {value0} ನಲ್ಲಿ ಮಾತ್ರ ಗೋಚರಿಸುತ್ತದೆ; ಇದು ಪೊಲೀಸ್, ಆಂಬ್ಯುಲೆನ್ಸ್ ಅಥವಾ ಪಾರುಗಾಣಿಕಾವನ್ನು ಕಳುಹಿಸುವುದಿಲ್ಲ.',
  'Call emergency services': 'ತುರ್ತು ಸೇವೆಗಳಿಗೆ ಕರೆ ಮಾಡಿ',
  'OPEN DIALER FOR 112': '112 ಕ್ಕೆ ಡಯಲರ್ ತೆರೆಯಿರಿ',
  'OPEN DIALER FOR HIGHWAY HELPLINE 1033': 'ಹೈವೇ ಹೆಲ್ಪ್‌ಲೈನ್ 1033 ಗಾಗಿ ಡಯಲರ್ ತೆರೆಯಿರಿ',
  'Opening the dialer does not place or confirm a call. Complete the call on your phone.':
    'ಡಯಲರ್ ತೆರೆಯುವುದರಿಂದ ಕರೆ ಮಾಡಲಾಗುವುದಿಲ್ಲ ಅಥವಾ ದೃಢೀಕರಿಸುವುದಿಲ್ಲ. ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಕರೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.',
  'Alert fleet owner in {value0}': '{value0} ನಲ್ಲಿ ಫ್ಲೀಟ್ ಮಾಲೀಕರನ್ನು ಎಚ್ಚರಿಸಿ',
  'This records an urgent alert in the fleet {value0}  inbox. It does not confirm that a person has seen it.':
    'ಇದು ಫ್ಲೀಟ್ {value0} ಇನ್‌ಬಾಕ್ಸ್‌ನಲ್ಲಿ ತುರ್ತು ಎಚ್ಚರಿಕೆಯನ್ನು ದಾಖಲಿಸುತ್ತದೆ. ಒಬ್ಬ ವ್ಯಕ್ತಿಯು ಅದನ್ನು ನೋಡಿದ್ದಾನೆ ಎಂದು ಖಚಿತಪಡಿಸುವುದಿಲ್ಲ.',
  'Last GPS fix: {value0}, {value1} at {value2}':
    'ಕೊನೆಯ GPS ಫಿಕ್ಸ್: {value0}, {value1} ನಲ್ಲಿ {value2}',
  'Current GPS unavailable; the alert can still be sent.':
    'ಪ್ರಸ್ತುತ GPS ಲಭ್ಯವಿಲ್ಲ; ಎಚ್ಚರಿಕೆಯನ್ನು ಇನ್ನೂ ಕಳುಹಿಸಬಹುದು.',
  'Driver: {value0} {value1}': 'ಚಾಲಕ: {value0} {value1}',
  'Fleet inbox alert recorded at  {value0} for  {value1} member(s).':
    'ಫ್ಲೀಟ್ ಇನ್‌ಬಾಕ್ಸ್ ಎಚ್ಚರಿಕೆಯನ್ನು {value1} ಸದಸ್ಯರಿಗಾಗಿ {value0} ನಲ್ಲಿ ದಾಖಲಿಸಲಾಗಿದೆ.',
  'Send urgent fleet alert?': 'ತುರ್ತು ಫ್ಲೀಟ್ ಎಚ್ಚರಿಕೆಯನ್ನು ಕಳುಹಿಸುವುದೇ?',
  '{value0} will record an SOS alert for your fleet team. For immediate rescue, call 112 separately.':
    '{value0} ನಿಮ್ಮ ಫ್ಲೀಟ್ ತಂಡಕ್ಕೆ SOS ಎಚ್ಚರಿಕೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡುತ್ತದೆ. ತಕ್ಷಣದ ರಕ್ಷಣೆಗಾಗಿ, ಪ್ರತ್ಯೇಕವಾಗಿ 112 ಕರೆ ಮಾಡಿ.',
  'SENDING ALERT...': 'ಎಚ್ಚರಿಕೆಯನ್ನು ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...',
  'SEND FLEET SOS ALERT': 'ಫ್ಲೀಟ್ SOS ಎಚ್ಚರಿಕೆಯನ್ನು ಕಳುಹಿಸಿ',
  'Fleet alerts require a connected {value0} session.':
    'ಫ್ಲೀಟ್ ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಸಂಪರ್ಕಿತ {value0} ಸೆಷನ್ ಅಗತ್ಯವಿದೆ.',
  'Unsafe to Replay': 'ರಿಪ್ಲೇ ಮಾಡಲು ಅಸುರಕ್ಷಿತ',
  'Sync Failed': 'ಸಿಂಕ್ ವಿಫಲವಾಗಿದೆ',
  'Discard Queued Action?': 'ಸರದಿಯಲ್ಲಿರುವ ಕ್ರಿಯೆಯನ್ನು ತ್ಯಜಿಸುವುದೇ?',
  'Are you sure you want to discard {value0} ({value1}) from local storage? This removes obsolete or conflicting records.':
    'ಸ್ಥಳೀಯ ಸಂಗ್ರಹಣೆಯಿಂದ {value0} ({value1}) ತ್ಯಜಿಸಲು ನೀವು ಖಚಿತವಾಗಿ ಬಯಸುವಿರಾ? ಇದು ಬಳಕೆಯಲ್ಲಿಲ್ಲದ ಅಥವಾ ಸಂಘರ್ಷದ ದಾಖಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕುತ್ತದೆ.',
  'Batch Replay Complete': 'ಬ್ಯಾಚ್ ರಿಪ್ಲೇ ಪೂರ್ಣಗೊಂಡಿದೆ',
  'Processed {value0} retryable actions:\n• {value1} Succeeded\n• {value2} Failed\n• {value3} Conflicts safely skipped':
    'ಸಂಸ್ಕರಿಸಿದ {value0} ಮರುಪ್ರಯತ್ನಿಸಬಹುದಾದ ಕ್ರಿಯೆಗಳು:\n• {value1} ಯಶಸ್ವಿಯಾಗಿದೆ\n• {value2} ವಿಫಲವಾಗಿದೆ\n• {value3} ಸಂಘರ್ಷಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಬಿಟ್ಟುಬಿಡಲಾಗಿದೆ',
  'Batch Failed': 'ಬ್ಯಾಚ್ ವಿಫಲವಾಗಿದೆ',
  'Clear Confirmed Archives?': 'ದೃಢೀಕರಿಸಿದ ಆರ್ಕೈವ್‌ಗಳನ್ನು ತೆರವುಗೊಳಿಸುವುದೇ?',
  'Remove all server-acknowledged records from the local queue? Locally pending and failed actions will be preserved.':
    'ಸ್ಥಳೀಯ ಸರದಿಯಿಂದ ಎಲ್ಲಾ ಸರ್ವರ್-ಅಂಗೀಕೃತ ದಾಖಲೆಗಳನ್ನು ತೆಗೆದುಹಾಕುವುದೇ? ಸ್ಥಳೀಯವಾಗಿ ಬಾಕಿ ಉಳಿದಿರುವ ಮತ್ತು ವಿಫಲವಾದ ಕ್ರಮಗಳನ್ನು ಸಂರಕ್ಷಿಸಲಾಗುವುದು.',
  'SERVER CONFIRMED': 'ಸರ್ವರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
  'LOCALLY RECORDED': 'ಸ್ಥಳೀಯವಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ',
  'SYNCING...': 'ಸಿಂಕ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'SYNC FAILED': 'ಸಿಂಕ್ ವಿಫಲವಾಗಿದೆ',
  'CONFLICT BLOCKED': 'ಸಂಘರ್ಷ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ',
  'Offline Sync Queue': 'ಆಫ್‌ಲೈನ್ ಸಿಂಕ್ ಕ್ಯೂ',
  'Reading durable sync queue from storage...':
    'ಸಂಗ್ರಹಣೆಯಿಂದ ಬಾಳಿಕೆ ಬರುವ ಸಿಂಕ್ ಕ್ಯೂ ಅನ್ನು ಓದಲಾಗುತ್ತಿದೆ...',
  'Sync Queue Load Error': 'ಸಿಂಕ್ ಕ್ಯೂ ಲೋಡ್ ದೋಷ',
  'Trip actions stored on this device': 'ಈ ಸಾಧನದಲ್ಲಿ ಟ್ರಿಪ್ ಕ್ರಿಯೆಗಳನ್ನು ಸಂಗ್ರಹಿಸಲಾಗಿದೆ',
  'Truth in Reporting & Offline Semantics': 'ವರದಿ ಮತ್ತು ಆಫ್‌ಲೈನ್ ಸೆಮ್ಯಾಂಟಿಕ್ಸ್‌ನಲ್ಲಿ ಸತ್ಯ',
  'Local persistence in device storage does not equal server acceptance. In-cab actions logged in low-cellular corridors remain clearly marked as':
    'ಸಾಧನ ಸಂಗ್ರಹಣೆಯಲ್ಲಿ ಸ್ಥಳೀಯ ನಿರಂತರತೆಯು ಸರ್ವರ್ ಸ್ವೀಕಾರಕ್ಕೆ ಸಮನಾಗಿರುವುದಿಲ್ಲ. ಕಡಿಮೆ-ಸೆಲ್ಯುಲಾರ್ ಕಾರಿಡಾರ್‌ಗಳಲ್ಲಿ ಲಾಗ್ ಮಾಡಲಾದ ಇನ್-ಕ್ಯಾಬ್ ಕ್ರಿಯೆಗಳನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ',
  '[LOCALLY RECORDED]': '[ಸ್ಥಳೀಯವಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ]',
  'until the API confirms them.': 'API ಅವುಗಳನ್ನು ದೃಢೀಕರಿಸುವವರೆಗೆ.',
  'DEVICE QUEUE': 'ಸಾಧನ ಸರದಿ',
  'Queue Synchronization State': 'ಕ್ಯೂ ಸಿಂಕ್ರೊನೈಸೇಶನ್ ಸ್ಥಿತಿ',
  'TOTAL RECORDS': 'ಒಟ್ಟು ದಾಖಲೆಗಳು',
  'LOCAL PENDING': 'ಸ್ಥಳೀಯ ಬಾಕಿಯಿದೆ',
  'FAILED / RETRY': 'ವಿಫಲವಾಗಿದೆ / ಮರುಪ್ರಯತ್ನಿಸಿ',
  'Last Server Confirmation:': 'ಕೊನೆಯ ಸರ್ವರ್ ದೃಢೀಕರಣ:',
  'SYNCING QUEUE...': 'ಕ್ಯೂ ಸಿಂಕ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'RETRY ALL RETRYABLE (⟳)': 'ಮರುಪ್ರಯತ್ನಿಸಬಹುದಾದ ಎಲ್ಲವನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ (⟳)',
  'CLEAR CONFIRMED': 'ತೆರವುಗೊಳಿಸಿ ದೃಢಪಡಿಸಲಾಗಿದೆ',
  'OPERATION REF:': 'ಆಪರೇಷನ್ ರೆಫ್:',
  'IDEMPOTENCY KEY:': 'ಐಡೆಂಪೊಟೆನ್ಸಿ ಕೀ:',
  'RECORDED AT:': 'ಇಲ್ಲಿ ದಾಖಲಿಸಲಾಗಿದೆ:',
  'SERVER ACKNOWLEDGED:': 'ಸರ್ವರ್ ಮಾನ್ಯತೆ:',
  'Safe Conflict Guard Triggered': 'ಸುರಕ್ಷಿತ ಸಂಘರ್ಷ ಗಾರ್ಡ್ ಅನ್ನು ಪ್ರಚೋದಿಸಲಾಗಿದೆ',
  'Last Attempt Error ({value0}/{value1}  Retries)':
    'ಕೊನೆಯ ಪ್ರಯತ್ನದ ದೋಷ ({value0}/{value1} ಮರುಪ್ರಯತ್ನಗಳು)',
  'RETRY SYNC (⟳)': 'ಮತ್ತೆ ಸಿಂಕ್ ಮಾಡಿ (⟳)',
  'DISCARD OBSOLETE': 'ಬಳಕೆಯಲ್ಲಿಲ್ಲದ ತಿರಸ್ಕರಿಸು',
  'No Operations Found': 'ಯಾವುದೇ ಕಾರ್ಯಾಚರಣೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ',
  'There are currently no queued sync actions under the {value0} filter view.':
    '{value0} ಫಿಲ್ಟರ್ ವೀಕ್ಷಣೆಯ ಅಡಿಯಲ್ಲಿ ಪ್ರಸ್ತುತ ಯಾವುದೇ ಸರದಿಯಲ್ಲಿ ಸಿಂಕ್ ಕ್ರಿಯೆಗಳಿಲ್ಲ.',
  'CURRENT BEHAVIOR': 'ಪ್ರಸ್ತುತ ನಡವಳಿಕೆ',
  'Offline Queue Limits': 'ಆಫ್‌ಲೈನ್ ಸರತಿ ಮಿತಿಗಳು',
  'Only supported trip start, incident report, and load-event actions can be queued. OTP verification, photo uploads, and location updates require an online response.':
    'ಬೆಂಬಲಿತ ಟ್ರಿಪ್ ಪ್ರಾರಂಭ, ಘಟನೆ ವರದಿ ಮತ್ತು ಲೋಡ್-ಈವೆಂಟ್ ಕ್ರಿಯೆಗಳನ್ನು ಮಾತ್ರ ಸರದಿಯಲ್ಲಿ ಇರಿಸಬಹುದು. OTP ಪರಿಶೀಲನೆ, ಫೋಟೋ ಅಪ್‌ಲೋಡ್‌ಗಳು ಮತ್ತು ಸ್ಥಳ ನವೀಕರಣಗಳಿಗೆ ಆನ್‌ಲೈನ್ ಪ್ರತಿಕ್ರಿಯೆಯ ಅಗತ್ಯವಿದೆ.',
  'Storage:': 'ಸಂಗ್ರಹಣೆ:',
  'Actions stay on this device until confirmed records are cleared or an action is discarded. There is no automatic 14-day deletion.':
    'ದೃಢೀಕೃತ ದಾಖಲೆಗಳನ್ನು ತೆರವುಗೊಳಿಸುವವರೆಗೆ ಅಥವಾ ಕ್ರಿಯೆಯನ್ನು ತಿರಸ್ಕರಿಸುವವರೆಗೆ ಕ್ರಿಯೆಗಳು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಯುತ್ತವೆ. ಯಾವುದೇ ಸ್ವಯಂಚಾಲಿತ 14-ದಿನದ ಅಳಿಸುವಿಕೆ ಇಲ್ಲ.',
  'Sign-Out Policy:': 'ಸೈನ್ ಔಟ್ ನೀತಿ:',
  'Queue records remain isolated to the driver profile without silent data purging.':
    'ನಿಶ್ಯಬ್ದ ಡೇಟಾ ಶುದ್ಧೀಕರಣವಿಲ್ಲದೆ ಚಾಲಕ ಪ್ರೊಫೈಲ್‌ಗೆ ಕ್ಯೂ ದಾಖಲೆಗಳು ಪ್ರತ್ಯೇಕವಾಗಿರುತ್ತವೆ.',
  'Retries:': 'ಮರುಪ್ರಯತ್ನಗಳು:',
  'Each action carries a retry limit. Opening this screen or using Retry can replay supported actions when connected; timed backoff is not scheduled.':
    'ಪ್ರತಿಯೊಂದು ಕ್ರಿಯೆಯು ಮರುಪ್ರಯತ್ನದ ಮಿತಿಯನ್ನು ಹೊಂದಿರುತ್ತದೆ. ಈ ಪರದೆಯನ್ನು ತೆರೆಯುವುದು ಅಥವಾ ಮರುಪ್ರಯತ್ನಿಸುವ ಮೂಲಕ ಸಂಪರ್ಕಗೊಂಡಾಗ ಬೆಂಬಲಿತ ಕ್ರಿಯೆಗಳನ್ನು ಮರುಪಂದ್ಯ ಮಾಡಬಹುದು; ಸಮಯದ ಬ್ಯಾಕ್ಆಫ್ ಅನ್ನು ನಿಗದಿಪಡಿಸಲಾಗಿಲ್ಲ.',
  'OTP Safety:': 'OTP ಸುರಕ್ಷತೆ:',
  'OTP verification is never saved for offline replay.':
    'ಆಫ್‌ಲೈನ್ ಮರುಪಂದ್ಯಕ್ಕಾಗಿ OTP ಪರಿಶೀಲನೆಯನ್ನು ಎಂದಿಗೂ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ.',
  PICKUP: 'ಪಿಕಪ್',
  DELIVERY: 'ವಿತರಣೆ',
  UNLOADING: 'ಅನ್‌ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ',
  'AWAITING BUYER': 'ಖರೀದಿದಾರರನ್ನು ನಿರೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ',
  'Selected consignment is not on this trip.': 'ಆಯ್ಕೆಮಾಡಿದ ರವಾನೆಯು ಈ ಪ್ರವಾಸದಲ್ಲಿಲ್ಲ.',
  'Pooled route unavailable. Refresh before recording delivery.':
    'ಪೂಲ್ ಮಾಡಲಾದ ಮಾರ್ಗ ಲಭ್ಯವಿಲ್ಲ. ವಿತರಣೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡುವ ಮೊದಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Location Required': 'ಸ್ಥಳದ ಅಗತ್ಯವಿದೆ',
  'Device location permission was denied. The app cannot capture live GPS updates without permission.':
    'ಸಾಧನದ ಸ್ಥಳದ ಅನುಮತಿಯನ್ನು ನಿರಾಕರಿಸಲಾಗಿದೆ. ಅಪ್ಲಿಕೇಶನ್ ಅನುಮತಿಯಿಲ್ಲದೆ ಲೈವ್ GPS ನವೀಕರಣಗಳನ್ನು ಸೆರೆಹಿಡಿಯಲು ಸಾಧ್ಯವಿಲ್ಲ.',
  'Location Saved Offline': 'ಸ್ಥಳವನ್ನು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ',
  'GPS Upload Failed': 'GPS ಅಪ್‌ಲೋಡ್ ವಿಫಲವಾಗಿದೆ',
  'Transition Rejected': 'ಪರಿವರ್ತನೆಯನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ',
  'Active Trip Console': 'ಸಕ್ರಿಯ ಟ್ರಿಪ್ ಕನ್ಸೋಲ್',
  'Resolving active corridor trip...': 'ಸಕ್ರಿಯ ಕಾರಿಡಾರ್ ಪ್ರವಾಸವನ್ನು ಪರಿಹರಿಸಲಾಗುತ್ತಿದೆ...',
  'No Active Trip In Progress': 'ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸ ಪ್ರಗತಿಯಲ್ಲಿಲ್ಲ',
  'You do not currently have an assigned trip in active transit. Check your assigned shipments to inspect upcoming dispatch manifests.':
    'ಸಕ್ರಿಯ ಸಾರಿಗೆಯಲ್ಲಿ ನೀವು ಪ್ರಸ್ತುತ ನಿಯೋಜಿತ ಪ್ರವಾಸವನ್ನು ಹೊಂದಿಲ್ಲ. ಮುಂಬರುವ ರವಾನೆ ಮ್ಯಾನಿಫೆಸ್ಟ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಲು ನಿಮ್ಮ ನಿಯೋಜಿಸಲಾದ ಸಾಗಣೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'VIEW ASSIGNED SHIPMENTS →': 'ನಿಯೋಜಿತ ಶಿಪ್‌ಮೆಂಟ್‌ಗಳನ್ನು ವೀಕ್ಷಿಸಿ →',
  'Trip Console': 'ಟ್ರಿಪ್ ಕನ್ಸೋಲ್',
  'CURRENT POOLED STOPS': 'ಪ್ರಸ್ತುತ ಪೂಲ್ ಮಾಡಲಾದ ನಿಲ್ದಾಣಗಳು',
  'Share trip location with Fleet': 'ಫ್ಲೀಟ್ ಜೊತೆಗೆ ಪ್ರವಾಸದ ಸ್ಥಳವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ',
  '{value0} Driver needs its own location permission. Google Maps location is not shared with Fleet automatically.':
    '{value0} ಚಾಲಕನಿಗೆ ತನ್ನದೇ ಆದ ಸ್ಥಳ ಅನುಮತಿಯ ಅಗತ್ಯವಿದೆ. Google ನಕ್ಷೆಗಳ ಸ್ಥಳವನ್ನು ಫ್ಲೀಟ್‌ನೊಂದಿಗೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಹಂಚಿಕೊಳ್ಳಲಾಗುವುದಿಲ್ಲ.',
  'Last trip position: {value0}. Upload again after moving.':
    'ಕೊನೆಯ ಪ್ರಯಾಣದ ಸ್ಥಾನ: {value0}. ಸ್ಥಳಾಂತರಗೊಂಡ ನಂತರ ಮತ್ತೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
  'No trip position has been uploaded yet. Upload your current location so Fleet can check on-route pickups.':
    'ಯಾವುದೇ ಪ್ರವಾಸದ ಸ್ಥಾನವನ್ನು ಇನ್ನೂ ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿಲ್ಲ. ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಇದರಿಂದ ಫ್ಲೀಟ್ ಆನ್-ರೂಟ್ ಪಿಕಪ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಬಹುದು.',
  'ENABLE LOCATION & UPLOAD GPS': 'ಸ್ಥಳವನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ ಮತ್ತು GPS ಅನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
  'UPLOAD CURRENT GPS TO FLEET': 'ಫ್ಲೀಟ್ ಮಾಡಲು ಪ್ರಸ್ತುತ GPS ಅನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
  'ACTIVE CORRIDOR CONSIGNMENT': 'ಸಕ್ರಿಯ ಕಾರಿಡಾರ್ ರವಾನೆ',
  'CONTROLLED TRIP LIFECYCLE': 'ನಿಯಂತ್ರಿತ ಟ್ರಿಪ್ ಲೈಫ್ ಸೈಕಲ್',
  'CORRIDOR MAP & HIGHWAY GPS': 'ಕಾರಿಡಾರ್ ನಕ್ಷೆ ಮತ್ತು ಹೆದ್ದಾರಿ ಜಿಪಿಎಸ್',
  FRESH: 'ತಾಜಾ',
  RECENT: 'ಇತ್ತೀಚಿನ',
  STALE: 'ಹಳೆಯ ಮಾಹಿತಿ',
  'Coordinates pending GPS fix': 'GPS ಫಿಕ್ಸ್ ಬಾಕಿ ಉಳಿದಿರುವ ನಿರ್ದೇಶಾಂಕಗಳು',
  '±{value0}m accuracy': '±{value0}m ನಿಖರತೆ',
  'Hardware Standby': 'ಹಾರ್ಡ್‌ವೇರ್ ಸ್ಟ್ಯಾಂಡ್‌ಬೈ',
  '⚠️ LOCATION PERMISSION NOT GRANTED': '⚠️ ಸ್ಥಳದ ಅನುಮತಿಯನ್ನು ನೀಡಲಾಗಿಲ್ಲ',
  'Grant device location to record genuine highway telematics. The app never fabricates simulated locations.':
    'ನಿಜವಾದ ಹೆದ್ದಾರಿ ಟೆಲಿಮ್ಯಾಟಿಕ್ಸ್ ಅನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಲು ಸಾಧನದ ಸ್ಥಳವನ್ನು ನೀಡಿ. ಅಪ್ಲಿಕೇಶನ್ ಎಂದಿಗೂ ಸಿಮ್ಯುಲೇಟೆಡ್ ಸ್ಥಳಗಳನ್ನು ರೂಪಿಸುವುದಿಲ್ಲ.',
  'GRANT LOCATION PERMISSION': 'ಸ್ಥಳ ಅನುಮತಿಯನ್ನು ನೀಡಿ',
  'NAVIGATE (MAPS) ↗': 'ನ್ಯಾವಿಗೇಟ್ (ನಕ್ಷೆಗಳು) ↗',
  'HANDOFF SHEET →': 'ಹ್ಯಾಂಡ್ಆಫ್ ಶೀಟ್ →',
  'LOCALLY RECORDED (PENDING SERVER CONFIRMATION)':
    'ಸ್ಥಳೀಯವಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ (ಬಾಕಿಯಿರುವ ಸರ್ವರ್ ದೃಢೀಕರಣ)',
  'The {value0} step is saved on this device. The server still holds the last confirmed trip stage.':
    'ಈ ಸಾಧನದಲ್ಲಿ {value0} ಹಂತವನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಸರ್ವರ್ ಇನ್ನೂ ಕೊನೆಯ ದೃಢೀಕೃತ ಟ್ರಿಪ್ ಹಂತವನ್ನು ಹೊಂದಿದೆ.',
  'State transition to {value0} is persisted locally.':
    '{value0} ಗೆ ರಾಜ್ಯ ಪರಿವರ್ತನೆಯು ಸ್ಥಳೀಯವಾಗಿ ಮುಂದುವರಿಯುತ್ತದೆ.',
  'SERVER CONFIRMED WORKFLOW': 'ಸರ್ವರ್ ವರ್ಕ್‌ಫ್ಲೋ ದೃಢಪಡಿಸಿದೆ',
  'Trip is synchronized with backend freight manifest dispatch.':
    'ಬ್ಯಾಕೆಂಡ್ ಸರಕು ಸಾಗಣೆ ಮ್ಯಾನಿಫೆಸ್ಟ್ ರವಾನೆಯೊಂದಿಗೆ ಪ್ರವಾಸವನ್ನು ಸಿಂಕ್ರೊನೈಸ್ ಮಾಡಲಾಗಿದೆ.',
  'STATE MACHINE CONTROLS': 'ರಾಜ್ಯ ಯಂತ್ರ ನಿಯಂತ್ರಣಗಳು',
  'Permitted Operations': 'ಅನುಮತಿಸಲಾದ ಕಾರ್ಯಾಚರಣೆಗಳು',
  '⚠️ STATUTORY KYC GATE ACTIVE': '⚠️ ಶಾಸನಬದ್ಧ KYC ಗೇಟ್ ಸಕ್ರಿಯವಾಗಿದೆ',
  'Driver identity verification is pending. Highway dispatch operations cannot be transitioned until statutory KYC documents are approved.':
    'ಚಾಲಕ ಗುರುತಿನ ಪರಿಶೀಲನೆ ಬಾಕಿಯಿದೆ. ಶಾಸನಬದ್ಧ KYC ದಾಖಲೆಗಳನ್ನು ಅನುಮೋದಿಸುವವರೆಗೆ ಹೆದ್ದಾರಿ ರವಾನೆ ಕಾರ್ಯಾಚರಣೆಗಳನ್ನು ಬದಲಾಯಿಸಲಾಗುವುದಿಲ್ಲ.',
  '⛔ ASSIGNMENT OWNERSHIP RESTRICTION': '⛔ ನಿಯೋಜನೆ ಮಾಲೀಕತ್ವದ ನಿರ್ಬಂಧ',
  'This trip is assigned to driver ID': 'ಈ ಪ್ರವಾಸವನ್ನು ಚಾಲಕ ID ಗೆ ನಿಯೋಜಿಸಲಾಗಿದೆ',
  '. Only the designated driver may execute lifecycle transitions.':
    '. ಗೊತ್ತುಪಡಿಸಿದ ಚಾಲಕ ಮಾತ್ರ ಜೀವನಚಕ್ರ ಪರಿವರ್ತನೆಗಳನ್ನು ಕಾರ್ಯಗತಗೊಳಿಸಬಹುದು.',
  'Current {value0} · {value1}': 'ಪ್ರಸ್ತುತ {value0} · {value1}',
  'Review individual deliveries and receiver handovers.':
    'ವೈಯಕ್ತಿಕ ವಿತರಣೆಗಳು ಮತ್ತು ರಿಸೀವರ್ ಹಸ್ತಾಂತರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  DROP: 'ಡ್ರಾಪ್',
  'RECORD CURRENT DELIVERY & PROOF': 'ಪ್ರಸ್ತುತ ವಿತರಣೆ ಮತ್ತು ಪುರಾವೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ',
  'CONTINUE CURRENT POOLED STOP': 'ಪ್ರಸ್ತುತ ಪೂಲ್ಡ್ ಸ್ಟಾಪ್ ಅನ್ನು ಮುಂದುವರಿಸಿ',
  'Only the selected stop’s cargo is unloaded. Other orders stay onboard until their stops.':
    'ಆಯ್ದ ನಿಲ್ದಾಣದ ಸರಕುಗಳನ್ನು ಮಾತ್ರ ಇಳಿಸಲಾಗುತ್ತದೆ. ಇತರ ಆರ್ಡರ್‌ಗಳು ಅವುಗಳ ನಿಲುಗಡೆಯಾಗುವವರೆಗೂ ಆನ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ಇರುತ್ತವೆ.',
  'AWAITING BUYER DELIVERY CONFIRMATION':
    'ಖರೀದಿದಾರರ ವಿತರಣಾ ದೃಢೀಕರಣಕ್ಕಾಗಿ ನಿರೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ',
  '✓ TRIP REACHED TERMINAL STATE ({value0})':
    '✓ ಟ್ರಿಪ್ ಟರ್ಮಿನಲ್ ಸ್ಟೇಟ್ ತಲುಪಿದೆ ({value0})',
  'The receiver handoff and buyer confirmation must finish before this trip is complete.':
    'ಈ ಟ್ರಿಪ್ ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ರಿಸೀವರ್ ಹ್ಯಾಂಡ್‌ಆಫ್ ಮತ್ತು ಖರೀದಿದಾರರ ದೃಢೀಕರಣವನ್ನು ಪೂರ್ಣಗೊಳಿಸಬೇಕು.',
  'No further forward transitions are permitted. Consignment has been archived.':
    'ಮುಂದೆ ಯಾವುದೇ ಪರಿವರ್ತನೆಗಳನ್ನು ಅನುಮತಿಸಲಾಗುವುದಿಲ್ಲ. ರವಾನೆಯನ್ನು ಆರ್ಕೈವ್ ಮಾಡಲಾಗಿದೆ.',
  'Trip support actions': 'ಟ್ರಿಪ್ ಬೆಂಬಲ ಕ್ರಮಗಳು',
  'E-Way Bill Availability': 'ಇ-ವೇ ಬಿಲ್ ಲಭ್ಯತೆ',
  'Report Incident / Dispute': 'ಘಟನೆ / ವಿವಾದವನ್ನು ವರದಿ ಮಾಡಿ',
  'Emergency SOS Escalation': 'ತುರ್ತು SOS ಹೆಚ್ಚಳ',
  'AUDIT TIMELINE': 'ಆಡಿಟ್ ಟೈಮ್‌ಲೈನ್',
  'Local Event History': 'ಸ್ಥಳೀಯ ಈವೆಂಟ್ ಇತಿಹಾಸ',
  'No local events recorded yet for this trip.':
    'ಈ ಪ್ರವಾಸಕ್ಕಾಗಿ ಯಾವುದೇ ಸ್ಥಳೀಯ ಘಟನೆಗಳನ್ನು ಇನ್ನೂ ದಾಖಲಿಸಲಾಗಿಲ್ಲ.',
  'Actor: {value0}': 'ನಟ: {value0}',
  'VEHICLE SAFETY': 'ವಾಹನ ಸುರಕ್ಷತೆ',
  'CARGO SECURING': 'ಕಾರ್ಗೋ ಭದ್ರತೆ',
  'STATUTORY SCALE': 'ಶಾಸನಬದ್ಧ ಸ್ಕೇಲ್',
  CHECK: 'ಪರಿಶೀಲಿಸಿ',
  'No active trip found for inspection.':
    'ತಪಾಸಣೆಗಾಗಿ ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸ ಕಂಡುಬಂದಿಲ್ಲ.',
  'This cargo is not assigned to this trip. Return to the pickup and select its order.':
    'ಈ ಪ್ರಯಾಣಕ್ಕೆ ಈ ಸರಕು ನಿಯೋಜಿಸಲಾಗಿಲ್ಲ. ಪಿಕಪ್‌ಗೆ ಹಿಂತಿರುಗಿ ಮತ್ತು ಅದರ ಆದೇಶವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Select the pickup order before opening its inspection.':
    'ಅದರ ತಪಾಸಣೆಯನ್ನು ತೆರೆಯುವ ಮೊದಲು ಪಿಕಪ್ ಆದೇಶವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Failed to load pre-load checklist.':
    'ಪೂರ್ವ-ಲೋಡ್ ಪರಿಶೀಲನಾಪಟ್ಟಿಯನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Draft Saved': 'ಡ್ರಾಫ್ಟ್ ಉಳಿಸಲಾಗಿದೆ',
  'Checklist progress saved locally.': 'ಪರಿಶೀಲನಾಪಟ್ಟಿ ಪ್ರಗತಿಯನ್ನು ಸ್ಥಳೀಯವಾಗಿ ಉಳಿಸಲಾಗಿದೆ.',
  'Save Failed': 'ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ',
  'Incomplete Mandatory Checks': 'ಅಪೂರ್ಣ ಕಡ್ಡಾಯ ಪರಿಶೀಲನೆಗಳು',
  'The following required checks must be verified before loading can begin:\n\n{value0}\n\nPlease inspect and confirm all required items.':
    'ಲೋಡ್ ಮಾಡುವುದನ್ನು ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು ಕೆಳಗಿನ ಅಗತ್ಯ ಪರಿಶೀಲನೆಗಳನ್ನು ಪರಿಶೀಲಿಸಬೇಕು:\n\n{value0}\n\nದಯವಿಟ್ಟು ಎಲ್ಲಾ ಅಗತ್ಯ ವಸ್ತುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ.',
  'Optional Checks Incomplete': 'ಐಚ್ಛಿಕ ಪರಿಶೀಲನೆಗಳು ಅಪೂರ್ಣ',
  'You have {value0} advisory check(s) unchecked. Do you want to proceed to cargo loading?':
    'ನೀವು {value0} ಸಲಹಾ ಪರಿಶೀಲನೆ(ಗಳನ್ನು) ಗುರುತಿಸದೆ ಇರುವಿರಿ. ನೀವು ಕಾರ್ಗೋ ಲೋಡಿಂಗ್‌ಗೆ ಮುಂದುವರಿಯಲು ಬಯಸುವಿರಾ?',
  'Transition Error': 'ಪರಿವರ್ತನೆ ದೋಷ',
  'Inspection Complete': 'ತಪಾಸಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ',
  'Inspection recorded. Continue to measured quantities for this pickup; the trip route is unchanged.':
    'ತಪಾಸಣೆ ದಾಖಲಿಸಲಾಗಿದೆ. ಈ ಪಿಕಪ್‌ಗಾಗಿ ಅಳತೆ ಮಾಡಿದ ಪ್ರಮಾಣಗಳಿಗೆ ಮುಂದುವರಿಯಿರಿ; ಪ್ರಯಾಣದ ಮಾರ್ಗವು ಬದಲಾಗಿಲ್ಲ.',
  'Submission Error': 'ಸಲ್ಲಿಕೆ ದೋಷ',
  'Pre-Load Checklist': 'ಪೂರ್ವ-ಲೋಡ್ ಪರಿಶೀಲನಾಪಟ್ಟಿ',
  'Loading pre-load inspection checklist...':
    'ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆ ಪರಿಶೀಲನಾಪಟ್ಟಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
  'Checklist context not found.': 'ಪರಿಶೀಲನಾಪಟ್ಟಿ ಸಂದರ್ಭ ಕಂಡುಬಂದಿಲ್ಲ.',
  VERIFIED: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'SAVING...': 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...',
  SAVE: 'ಉಳಿಸಿ',
  'LOADING TERMINAL': 'ಟರ್ಮಿನಲ್ ಅನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ',
  'INSPECTION PROGRESS': 'ತಪಾಸಣೆಯ ಪ್ರಗತಿ',
  '{value0}/{value1} REQUIRED ({value2}/ {value3} TOTAL)':
    '{value0}/{value1} ಅಗತ್ಯವಿದೆ ({value2}/ {value3} TOTAL)',
  '✓ All mandatory safety items verified. Ready to begin bay loading.':
    '✓ ಎಲ್ಲಾ ಕಡ್ಡಾಯ ಸುರಕ್ಷತಾ ವಸ್ತುಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ಬೇ ಲೋಡ್ ಪ್ರಾರಂಭಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.',
  '⚠️ {value0} mandatory checks remaining before loading authorization.':
    '⚠️ {value0} ದೃಢೀಕರಣವನ್ನು ಲೋಡ್ ಮಾಡುವ ಮೊದಲು ಕಡ್ಡಾಯ ಪರಿಶೀಲನೆಗಳು ಉಳಿದಿವೆ.',
  '⚠️ KYC VERIFICATION REQUIRED': '⚠️ KYC ಪರಿಶೀಲನೆಯ ಅಗತ್ಯವಿದೆ',
  'Your driver KYC is under review. Operational checklists cannot be officially submitted until identity documents are approved.':
    'ನಿಮ್ಮ ಚಾಲಕ KYC ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ. ಗುರುತಿನ ದಾಖಲೆಗಳನ್ನು ಅನುಮೋದಿಸುವವರೆಗೆ ಕಾರ್ಯಾಚರಣಾ ಪರಿಶೀಲನಾಪಟ್ಟಿಗಳನ್ನು ಅಧಿಕೃತವಾಗಿ ಸಲ್ಲಿಸಲಾಗುವುದಿಲ್ಲ.',
  '⛔ ASSIGNMENT RESTRICTION': '⛔ ನಿಯೋಜನೆ ನಿರ್ಬಂಧ',
  'This checklist is assigned to driver': 'ಈ ಪರಿಶೀಲನಾಪಟ್ಟಿಯನ್ನು ಚಾಲಕನಿಗೆ ನಿಯೋಜಿಸಲಾಗಿದೆ',
  '. Only the designated driver can verify inspection checks.':
    '. ಗೊತ್ತುಪಡಿಸಿದ ಚಾಲಕ ಮಾತ್ರ ತಪಾಸಣೆ ತಪಾಸಣೆಗಳನ್ನು ಪರಿಶೀಲಿಸಬಹುದು.',
  'OPERATIONAL CHECKS ({value0})': 'ಕಾರ್ಯಾಚರಣೆಯ ಪರಿಶೀಲನೆಗಳು ({value0})',
  ADVISORY: 'ಸಲಹಾ',
  'Note added': 'ಟಿಪ್ಪಣಿ ಸೇರಿಸಲಾಗಿದೆ',
  'Add observation / note': 'ವೀಕ್ಷಣೆ / ಟಿಪ್ಪಣಿ ಸೇರಿಸಿ',
  'Checked  {value0}': 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ {value0}',
  'Add remarks (e.g. tarpaulin eyelets reinforced, bay dry)':
    'ಟೀಕೆಗಳನ್ನು ಸೇರಿಸಿ (ಉದಾ. ಟಾರ್ಪೌಲಿನ್ ಐಲೆಟ್‌ಗಳು ಬಲವರ್ಧಿತ, ಬೇ ಡ್ರೈ)',
  'CHECKLIST RECORDED & LOCKED': 'ಪರಿಶೀಲನಾಪಟ್ಟಿ ದಾಖಲಿಸಲಾಗಿದೆ ಮತ್ತು ಲಾಕ್ ಮಾಡಲಾಗಿದೆ',
  'Inspection is recorded. Loading requires separate server authorization; this checklist does not authorize cargo handover.':
    'ತಪಾಸಣೆ ದಾಖಲಿಸಲಾಗಿದೆ. ಲೋಡ್ ಮಾಡಲು ಪ್ರತ್ಯೇಕ ಸರ್ವರ್ ದೃಢೀಕರಣದ ಅಗತ್ಯವಿದೆ; ಈ ಪರಿಶೀಲನಾಪಟ್ಟಿ ಸರಕು ಹಸ್ತಾಂತರವನ್ನು ಅಧಿಕೃತಗೊಳಿಸುವುದಿಲ್ಲ.',
  'PROCEED TO CARGO QUANTITY ENTRY →': 'ಕಾರ್ಗೋ ಕ್ವಾಂಟಿಟಿ ನಮೂದು → ಗೆ ಮುಂದುವರಿಯಿರಿ',
  'Loading not authorized': 'ಲೋಡ್ ಮಾಡುವುದನ್ನು ಅಧಿಕೃತಗೊಳಿಸಲಾಗಿಲ್ಲ',
  'Loading Milestone Interlock': 'ಮೈಲಿಗಲ್ಲು ಇಂಟರ್‌ಲಾಕ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ',
  'Record the inspection for this pickup. Seller handover and server readiness must pass before quantity entry. A pooled trip keeps its existing route and Driver.':
    'ಈ ಪಿಕಪ್‌ಗಾಗಿ ತಪಾಸಣೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ. ಮಾರಾಟಗಾರರ ಹಸ್ತಾಂತರ ಮತ್ತು ಸರ್ವರ್ ಸನ್ನದ್ಧತೆಯು ಪ್ರಮಾಣ ಪ್ರವೇಶದ ಮೊದಲು ಹಾದುಹೋಗಬೇಕು. ಪೂಲ್ಡ್ ಟ್ರಿಪ್ ಅದರ ಅಸ್ತಿತ್ವದಲ್ಲಿರುವ ಮಾರ್ಗ ಮತ್ತು ಚಾಲಕವನ್ನು ಇರಿಸುತ್ತದೆ.',
  'SUBMIT CHECKLIST & BEGIN LOADING →':
    'ಪರಿಶೀಲನಾಪಟ್ಟಿಯನ್ನು ಸಲ್ಲಿಸಿ ಮತ್ತು ಲೋಡ್ ಮಾಡುವುದನ್ನು ಪ್ರಾರಂಭಿಸಿ →',
  'SAVE DRAFT PROGRESS': 'ಡ್ರಾಫ್ಟ್ ಪ್ರಗತಿಯನ್ನು ಉಳಿಸಿ',
  'Selected trip is unavailable. Refresh or contact your fleet operator.':
    'ಆಯ್ಕೆಮಾಡಿದ ಪ್ರವಾಸ ಲಭ್ಯವಿಲ್ಲ. ರಿಫ್ರೆಶ್ ಮಾಡಿ ಅಥವಾ ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'No active trip found for delivery verification.':
    'ವಿತರಣಾ ಪರಿಶೀಲನೆಗಾಗಿ ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸ ಕಂಡುಬಂದಿಲ್ಲ.',
  'Please enter the full 6-digit receiver security code.':
    'ದಯವಿಟ್ಟು ಪೂರ್ಣ 6-ಅಂಕಿಯ ರಿಸೀವರ್ ಭದ್ರತಾ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸಿ.',
  'Receiver Verified': 'ಸ್ವೀಕರಿಸುವವರನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'The receiver code is confirmed. The buyer must confirm delivery before the trip is marked delivered.':
    'ರಿಸೀವರ್ ಕೋಡ್ ಅನ್ನು ದೃಢೀಕರಿಸಲಾಗಿದೆ. ಪ್ರವಾಸವನ್ನು ವಿತರಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸುವ ಮೊದಲು ಖರೀದಿದಾರರು ವಿತರಣೆಯನ್ನು ಖಚಿತಪಡಿಸಬೇಕು.',
  'Delivery Verification': 'ವಿತರಣಾ ಪರಿಶೀಲನೆ',
  'Loading receiver OTP verification challenge...':
    'ರಿಸೀವರ್ OTP ಪರಿಶೀಲನೆ ಸವಾಲನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Trip verification context not found.': 'ಟ್ರಿಪ್ ಪರಿಶೀಲನೆ ಸಂದರ್ಭ ಕಂಡುಬಂದಿಲ್ಲ.',
  'RECEIVER OTP': 'ರಿಸೀವರ್ OTP',
  'RECEIVER DELIVERY HANDOFF': 'ರಿಸೀವರ್ ಡೆಲಿವರಿ ಹ್ಯಾಂಡ್ಆಫ್',
  'Request the 6-digit verification code from the receiver upon physical handover of unloaded cargo at the destination dock.':
    'ಗಮ್ಯಸ್ಥಾನದ ಡಾಕ್‌ನಲ್ಲಿ ಅನ್‌ಲೋಡ್ ಮಾಡಲಾದ ಸರಕುಗಳ ಭೌತಿಕ ಹಸ್ತಾಂತರದ ಮೇಲೆ ರಿಸೀವರ್‌ನಿಂದ 6-ಅಂಕಿಯ ಪರಿಶೀಲನೆ ಕೋಡ್ ಅನ್ನು ವಿನಂತಿಸಿ.',
  'CONSIGNEE DESTINATION': 'ಸರಕು ಸಾಗಣೆ ಗಮ್ಯಸ್ಥಾನ',
  'CONSIGNEE CHALLENGE': 'ಕನ್ಸಿಗ್ನೀ ಚಾಲೆಂಜ್',
  'Enter 6-Digit Delivery OTP': '6-ಅಂಕಿಯ ಡೆಲಿವರಿ OTP ನಮೂದಿಸಿ',
  'Ask the authorized delivery-code recipient for the 6-digit code. The call contact may be a different person.':
    '6-ಅಂಕಿಯ ಕೋಡ್‌ಗಾಗಿ ಅಧಿಕೃತ ಡೆಲಿವರಿ-ಕೋಡ್ ಸ್ವೀಕರಿಸುವವರನ್ನು ಕೇಳಿ. ಕರೆ ಸಂಪರ್ಕವು ಬೇರೆ ವ್ಯಕ್ತಿಯಾಗಿರಬಹುದು.',
  'DELIVERY ALREADY VERIFIED & DELIVERED':
    'ವಿತರಣೆಯನ್ನು ಈಗಾಗಲೇ ಪರಿಶೀಲಿಸಲಾಗಿದೆ ಮತ್ತು ವಿತರಿಸಲಾಗಿದೆ',
  'VERIFY RECEIVER OTP →': 'ಸ್ವೀಕರಿಸುವವರ OTP → ಪರಿಶೀಲಿಸಿ',
  'VIEW DELIVERY EVIDENCE SUMMARY': 'ವಿತರಣಾ ಸಾಕ್ಷ್ಯ ಸಾರಾಂಶವನ್ನು ವೀಕ್ಷಿಸಿ',
  '⚠️ DRIVER KYC REQUIRED': '⚠️ ಚಾಲಕ KYC ಅಗತ್ಯವಿದೆ',
  'Your driver identity documents are under review. OTP verification cannot be confirmed until your account is approved.':
    'ನಿಮ್ಮ ಚಾಲಕ ಗುರುತಿನ ದಾಖಲೆಗಳು ಪರಿಶೀಲನೆಯಲ್ಲಿವೆ. ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಅನುಮೋದಿಸುವವರೆಗೆ OTP ಪರಿಶೀಲನೆಯನ್ನು ದೃಢೀಕರಿಸಲಾಗುವುದಿಲ್ಲ.',
  'This trip is assigned to driver': 'ಈ ಪ್ರವಾಸವನ್ನು ಚಾಲಕನಿಗೆ ನಿಯೋಜಿಸಲಾಗಿದೆ',
  '. Only the designated driver can confirm delivery verification.':
    '. ಗೊತ್ತುಪಡಿಸಿದ ಚಾಲಕ ಮಾತ್ರ ವಿತರಣಾ ಪರಿಶೀಲನೆಯನ್ನು ದೃಢೀಕರಿಸಬಹುದು.',
  'SECURITY AUDIT PROTOCOL': 'ಭದ್ರತಾ ಆಡಿಟ್ ಪ್ರೋಟೋಕಾಲ್',
  'The receiver code and delivery proof are sent to the server. The buyer must confirm delivery before the trip is complete.':
    'ರಿಸೀವರ್ ಕೋಡ್ ಮತ್ತು ವಿತರಣಾ ಪುರಾವೆಗಳನ್ನು ಸರ್ವರ್‌ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಪ್ರವಾಸವು ಪೂರ್ಣಗೊಳ್ಳುವ ಮೊದಲು ಖರೀದಿದಾರರು ವಿತರಣೆಯನ್ನು ಖಚಿತಪಡಿಸಬೇಕು.',
  'Open documents from a selected trip.': 'ಆಯ್ದ ಪ್ರವಾಸದಿಂದ ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ.',
  'Trip documents': 'ಪ್ರವಾಸ ದಾಖಲೆಗಳು',
  'Private shipment records. Drafts and simulations are not official transport documents. Saved copies expire within 24 hours and clear on sign-out/account changes. Copies exported to other apps are outside this app.':
    'ಖಾಸಗಿ ಸಾಗಣೆ ದಾಖಲೆಗಳು. ಕರಡುಗಳು ಮತ್ತು ಸಿಮ್ಯುಲೇಶನ್‌ಗಳು ಅಧಿಕೃತ ಸಾರಿಗೆ ದಾಖಲೆಗಳಲ್ಲ. ಉಳಿಸಿದ ಪ್ರತಿಗಳು 24 ಗಂಟೆಗಳ ಒಳಗೆ ಅವಧಿ ಮುಗಿಯುತ್ತವೆ ಮತ್ತು ಸೈನ್-ಔಟ್/ಖಾತೆ ಬದಲಾವಣೆಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ. ಇತರ ಅಪ್ಲಿಕೇಶನ್‌ಗಳಿಗೆ ರಫ್ತು ಮಾಡಲಾದ ಪ್ರತಿಗಳು ಈ ಅಪ್ಲಿಕೇಶನ್‌ನ ಹೊರಗಿವೆ.',
  'Loading authorized packet...': 'ಅಧಿಕೃತ ಪ್ಯಾಕೆಟ್ ಅನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'REFRESH DOCUMENTS': 'ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'Offline snapshot · status may have changed. Reconnect to refresh authorization and versions.':
    'ಆಫ್‌ಲೈನ್ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ · ಸ್ಥಿತಿ ಬದಲಾಗಿರಬಹುದು. ರಿಫ್ರೆಶ್ ದೃಢೀಕರಣ ಮತ್ತು ಆವೃತ್ತಿಗಳಿಗೆ ಮರುಸಂಪರ್ಕಿಸಿ.',
  '{value0}-{value1}': '{value0}-{value1}',
  'Source: {value0} · issuer:  {value1} · version:  {value2}':
    'ಮೂಲ: {value0} · ನೀಡುವವರು: {value1} · ಆವೃತ್ತಿ: {value2}',
  'Expires: {value0}': 'ಅವಧಿ ಮುಗಿಯುತ್ತದೆ: {value0}',
  'OPENING…': 'ತೆರೆಯಲಾಗುತ್ತಿದೆ...',
  'SAVE / OPEN E-WAY FILE': 'ಇ-ವೇ ಫೈಲ್ ಅನ್ನು ಉಳಿಸಿ / ತೆರೆಯಿರಿ',
  'SAVE / OPEN PDF': 'PDF ಅನ್ನು ಉಳಿಸಿ / ತೆರೆಯಿರಿ',
  '{value0}:{value1}:{value2}': '{value0}:{value1}:{value2}',
  'Selected trip unavailable. Refresh its shipment.':
    'ಆಯ್ಕೆಮಾಡಿದ ಪ್ರವಾಸ ಲಭ್ಯವಿಲ್ಲ. ಅದರ ಸಾಗಣೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'No active trip found for delivery preparation.':
    'ಡೆಲಿವರಿ ತಯಾರಿಗಾಗಿ ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸ ಕಂಡುಬಂದಿಲ್ಲ.',
  'Select the delivery order from Current Pooled Stops before recording unloading weights and delivery proof.':
    'ಇಳಿಸುವ ತೂಕ ಮತ್ತು ವಿತರಣಾ ಪುರಾವೆಗಳನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡುವ ಮೊದಲು ಪ್ರಸ್ತುತ ಪೂಲ್ ಮಾಡಿದ ಸ್ಟಾಪ್‌ಗಳಿಂದ ವಿತರಣಾ ಆದೇಶವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'This order is not the current delivery stop. Open Current Pooled Stops to continue in route order.':
    'ಈ ಆದೇಶವು ಪ್ರಸ್ತುತ ವಿತರಣಾ ಸ್ಟಾಪ್ ಅಲ್ಲ. ಮಾರ್ಗ ಕ್ರಮದಲ್ಲಿ ಮುಂದುವರಿಯಲು ಕರೆಂಟ್ ಪೂಲ್ಡ್ ಸ್ಟಾಪ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ.',
  'Please enable camera permissions to photograph unloaded freight and signed challan documents.':
    'ದಯವಿಟ್ಟು ಇಳಿಸಿದ ಸರಕು ಸಾಗಣೆ ಮತ್ತು ಸಹಿ ಮಾಡಿದ ಚಲನ್ ದಾಖಲೆಗಳನ್ನು ಛಾಯಾಚಿತ್ರ ಮಾಡಲು ಕ್ಯಾಮರಾ ಅನುಮತಿಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.',
  'Please enable photo library permissions to select document files.':
    'ಡಾಕ್ಯುಮೆಂಟ್ ಫೈಲ್‌ಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ದಯವಿಟ್ಟು ಫೋಟೋ ಲೈಬ್ರರಿ ಅನುಮತಿಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.',
  'Could not open the camera or gallery. Please try again.':
    'ಕ್ಯಾಮರಾ ಅಥವಾ ಗ್ಯಾಲರಿ ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Enter a correction reason of 5–1,000 characters.':
    '5–1,000 ಅಕ್ಷರಗಳ ತಿದ್ದುಪಡಿ ಕಾರಣವನ್ನು ನಮೂದಿಸಿ.',
  'Enter a nonnegative whole package count.':
    'ಋಣಾತ್ಮಕವಲ್ಲದ ಸಂಪೂರ್ಣ ಪ್ಯಾಕೇಜ್ ಎಣಿಕೆಯನ್ನು ನಮೂದಿಸಿ.',
  '{value0}: {value1} {value2}': '{value0}: {value1} {value2}',
  'Confirm delivery correction': 'ವಿತರಣಾ ತಿದ್ದುಪಡಿಯನ್ನು ದೃಢೀಕರಿಸಿ',
  'Previously saved:\n{value0}\nCargo weight: {value1} kg; packages: {value2}\n\nCorrected measurement:\n{value3}\n\nReason: {value4}\n\nThe original record stays in the audit history. Remaining discrepancies still require review.':
    'ಹಿಂದೆ ಉಳಿಸಲಾಗಿದೆ:\n{value0}\nಸರಕು ತೂಕ: {value1} kg; ಪ್ಯಾಕೇಜ್‌ಗಳು: {value2}\n\nಸರಿಪಡಿಸಿದ ಮಾಪನ:\n{value3}\n\nಕಾರಣ: {value4}\n\nಮೂಲ ದಾಖಲೆಯು ಆಡಿಟ್ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಉಳಿದಿರುವ ವ್ಯತ್ಯಾಸಗಳಿಗೆ ಇನ್ನೂ ಪರಿಶೀಲನೆಯ ಅಗತ್ಯವಿದೆ.',
  'Correction is not confirmed. Refresh before retrying.':
    'ತಿದ್ದುಪಡಿಯನ್ನು ದೃಢೀಕರಿಸಲಾಗಿಲ್ಲ. ಮರುಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Correction saved': 'ತಿದ್ದುಪಡಿಯನ್ನು ಉಳಿಸಲಾಗಿದೆ',
  'Correction not saved': 'ತಿದ್ದುಪಡಿಯನ್ನು ಉಳಿಸಲಾಗಿಲ್ಲ',
  'Check correction': 'ತಿದ್ದುಪಡಿಯನ್ನು ಪರಿಶೀಲಿಸಿ',
  'Delivery Proof Missing': 'ಡೆಲಿವರಿ ಪುರಾವೆ ಕಾಣೆಯಾಗಿದೆ',
  'The signed delivery proof could not be restored on this device. Contact fleet support.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಸಹಿ ಮಾಡಿದ ವಿತರಣಾ ಪುರಾವೆಯನ್ನು ಮರುಸ್ಥಾಪಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಫ್ಲೀಟ್ ಬೆಂಬಲವನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'Incomplete Delivery Checks': 'ಅಪೂರ್ಣ ವಿತರಣಾ ಪರಿಶೀಲನೆಗಳು',
  'The following mandatory delivery inspection checks must be verified before proceeding to receiver OTP verification:\n\n{value0}':
    'ಸ್ವೀಕರಿಸುವವರ OTP ಪರಿಶೀಲನೆಗೆ ಮುಂದುವರಿಯುವ ಮೊದಲು ಕೆಳಗಿನ ಕಡ್ಡಾಯ ವಿತರಣಾ ತಪಾಸಣೆ ಪರಿಶೀಲನೆಗಳನ್ನು ಪರಿಶೀಲಿಸಬೇಕು:\n\n{value0}',
  'Invalid measurement': 'ಅಮಾನ್ಯ ಅಳತೆ',
  'Invalid packages': 'ಅಮಾನ್ಯ ಪ್ಯಾಕೇಜ್‌ಗಳು',
  'Enter the actual nonnegative whole package count.':
    'ನಿಜವಾದ ಋಣಾತ್ಮಕವಲ್ಲದ ಸಂಪೂರ್ಣ ಪ್ಯಾಕೇಜ್ ಎಣಿಕೆಯನ್ನು ನಮೂದಿಸಿ.',
  'Invalid Delivered Weight': 'ಅಮಾನ್ಯ ವಿತರಣೆ ತೂಕ',
  'Please enter a valid delivered weight greater than 0.':
    'ದಯವಿಟ್ಟು 0 ಕ್ಕಿಂತ ಹೆಚ್ಚು ಮಾನ್ಯವಾದ ವಿತರಿಸಿದ ತೂಕವನ್ನು ನಮೂದಿಸಿ.',
  'Missing Mandatory Evidence': 'ಕಡ್ಡಾಯ ಪುರಾವೆಗಳು ಕಾಣೆಯಾಗಿದೆ',
  'Consignee delivery protocol requires the following verified photo attachments:\n\n{value0}\n\nPlease photograph all required evidence before continuing.':
    'ರವಾನೆದಾರರ ವಿತರಣಾ ಪ್ರೋಟೋಕಾಲ್‌ಗೆ ಕೆಳಗಿನ ಪರಿಶೀಲಿಸಿದ ಫೋಟೋ ಲಗತ್ತುಗಳ ಅಗತ್ಯವಿದೆ:\n\n{value0}\n\nಮುಂದುವರಿಯುವ ಮೊದಲು ದಯವಿಟ್ಟು ಅಗತ್ಯವಿರುವ ಎಲ್ಲಾ ಪುರಾವೆಗಳನ್ನು ಛಾಯಾಚಿತ್ರ ಮಾಡಿ.',
  'The unload event is saved on this device. Wait for server confirmation before delivery verification.':
    'ಅನ್‌ಲೋಡ್ ಈವೆಂಟ್ ಅನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ವಿತರಣಾ ಪರಿಶೀಲನೆಯ ಮೊದಲು ಸರ್ವರ್ ದೃಢೀಕರಣಕ್ಕಾಗಿ ನಿರೀಕ್ಷಿಸಿ.',
  'Measurement requires review': 'ಮಾಪನಕ್ಕೆ ವಿಮರ್ಶೆಯ ಅಗತ್ಯವಿದೆ',
  'Route changed. Refresh the current pooled stops.':
    'ಮಾರ್ಗ ಬದಲಾಗಿದೆ. ಪ್ರಸ್ತುತ ಪೂಲ್ ಮಾಡಲಾದ ನಿಲ್ದಾಣಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Ready for Verification': 'ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  'Delivery evidence is uploaded and the server is awaiting the receiver code. Ask the buyer to issue a delivery code before continuing.':
    'ವಿತರಣಾ ಸಾಕ್ಷ್ಯವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ ಮತ್ತು ಸರ್ವರ್ ರಿಸೀವರ್ ಕೋಡ್‌ಗಾಗಿ ಕಾಯುತ್ತಿದೆ. ಮುಂದುವರಿಯುವ ಮೊದಲು ಡೆಲಿವರಿ ಕೋಡ್ ನೀಡಲು ಖರೀದಿದಾರರನ್ನು ಕೇಳಿ.',
  'Validation Error': 'ಮೌಲ್ಯೀಕರಣ ದೋಷ',
  'Confirm delivery measurement': 'ವಿತರಣಾ ಅಳತೆಯನ್ನು ದೃಢೀಕರಿಸಿ',
  '{value0}\n\nCheck the cargo actually unloaded for this order. Differences may require Fleet review.':
    '{value0}\n\nಈ ಆರ್ಡರ್‌ಗಾಗಿ ನಿಜವಾಗಿಯೂ ಇಳಿಸಲಾದ ಸರಕುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ. ವ್ಯತ್ಯಾಸಗಳಿಗೆ ಫ್ಲೀಟ್ ವಿಮರ್ಶೆ ಅಗತ್ಯವಿರಬಹುದು.',
  'Delivery Evidence': 'ವಿತರಣಾ ಪುರಾವೆ',
  'Loading delivery dock context...': 'ಡೆಲಿವರಿ ಡಾಕ್ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Delivery measurement recorded': 'ವಿತರಣಾ ಅಳತೆಯನ್ನು ದಾಖಲಿಸಲಾಗಿದೆ',
  'Delivery is confirmed. Open the summary to view the result.':
    'ವಿತರಣೆಯನ್ನು ದೃಢೀಕರಿಸಲಾಗಿದೆ. ಫಲಿತಾಂಶವನ್ನು ವೀಕ್ಷಿಸಲು ಸಾರಾಂಶವನ್ನು ತೆರೆಯಿರಿ.',
  'Delivery evidence is submitted. Continue with receiver verification; do not create a replacement measurement.':
    'ವಿತರಣಾ ಸಾಕ್ಷ್ಯವನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ. ರಿಸೀವರ್ ಪರಿಶೀಲನೆಯನ್ನು ಮುಂದುವರಿಸಿ; ಬದಲಿ ಅಳತೆಯನ್ನು ರಚಿಸಬೇಡಿ.',
  'VIEW DELIVERY SUMMARY': 'ವಿತರಣಾ ಸಾರಾಂಶವನ್ನು ವೀಕ್ಷಿಸಿ',
  'CONTINUE TO RECEIVER OTP': 'OTP ಸ್ವೀಕರಿಸಲು ಮುಂದುವರಿಯಿರಿ',
  'Delivery context unavailable.': 'ವಿತರಣಾ ಸಂದರ್ಭ ಲಭ್ಯವಿಲ್ಲ.',
  'Delivery Preparation': 'ವಿತರಣಾ ತಯಾರಿ',
  '{value0} • D11': '{value0} • D11',
  'READY FOR OTP': 'OTP ಗಾಗಿ ಸಿದ್ಧವಾಗಿದೆ',
  'DELIVERY PREPARATION INTERLOCK': 'ಡೆಲಿವರಿ ತಯಾರಿ ಇಂಟರ್‌ಲಾಕ್',
  'Record offloaded quantities and photo evidence. Note: Official delivery completion is locked until the consignee verifies their OTP.':
    'ಆಫ್‌ಲೋಡ್ ಮಾಡಿದ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಫೋಟೋ ಪುರಾವೆಗಳನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ. ಗಮನಿಸಿ: ರವಾನೆದಾರರು ತಮ್ಮ OTP ಯನ್ನು ಪರಿಶೀಲಿಸುವವರೆಗೆ ಅಧಿಕೃತ ವಿತರಣಾ ಪೂರ್ಣಗೊಳಿಸುವಿಕೆಯನ್ನು ಲಾಕ್ ಮಾಡಲಾಗಿದೆ.',
  'CONSIGNEE RECEIVING DOCK': 'ಕನ್ಸೈನಿ ಸ್ವೀಕರಿಸುವ ಡಾಕ್',
  'CARGO QUANTITY REVIEW': 'ಕಾರ್ಗೋ ಕ್ವಾಂಟಿಟಿ ರಿವ್ಯೂ',
  'Loaded vs Delivered Reconciliation': 'ಲೋಡ್ ಮಾಡಿದ ವಿರುದ್ಧ ಸಮನ್ವಯವನ್ನು ವಿತರಿಸಲಾಗಿದೆ',
  'ORIGIN LOADED WEIGHT': 'ಮೂಲ ಲೋಡ್ ಮಾಡಲಾದ ತೂಕ',
  'MANIFEST REFERENCE': 'ಮ್ಯಾನಿಫೆಸ್ಟ್ ಉಲ್ಲೇಖ',
  'Enter the cargo weight unloaded for this order, not the pickup or whole truck reading. Loaded values are references only.':
    'ಈ ಆರ್ಡರ್‌ಗಾಗಿ ಇಳಿಸಲಾದ ಸರಕು ತೂಕವನ್ನು ನಮೂದಿಸಿ, ಪಿಕಪ್ ಅಥವಾ ಸಂಪೂರ್ಣ ಟ್ರಕ್ ರೀಡಿಂಗ್ ಅಲ್ಲ. ಲೋಡ್ ಮಾಡಲಾದ ಮೌಲ್ಯಗಳು ಉಲ್ಲೇಖಗಳು ಮಾತ್ರ.',
  'Saved delivery measurement · revision  {value0}. The original values are retained when you submit a correction.':
    'ಉಳಿಸಿದ ವಿತರಣಾ ಅಳತೆ · ಪರಿಷ್ಕರಣೆ {value0}. ನೀವು ತಿದ್ದುಪಡಿಯನ್ನು ಸಲ್ಲಿಸಿದಾಗ ಮೂಲ ಮೌಲ್ಯಗಳನ್ನು ಉಳಿಸಿಕೊಳ್ಳಲಾಗುತ್ತದೆ.',
  'Last correction: {value0}': 'ಕೊನೆಯ ತಿದ್ದುಪಡಿ: {value0}',
  'CORRECT SAVED DELIVERY MEASUREMENTS': 'ಸರಿಯಾದ ಉಳಿಸಿದ ವಿತರಣಾ ಅಳತೆಗಳು',
  'Correct typing mistakes using the actual cargo delivered. A genuine shortage must remain recorded.':
    'ವಿತರಿಸಲಾದ ನಿಜವಾದ ಸರಕುಗಳನ್ನು ಬಳಸಿಕೊಂಡು ಟೈಪಿಂಗ್ ತಪ್ಪುಗಳನ್ನು ಸರಿಪಡಿಸಿ. ನಿಜವಾದ ಕೊರತೆ ದಾಖಲಾಗಬೇಕು.',
  'Delivery correction reason': 'ವಿತರಣಾ ತಿದ್ದುಪಡಿ ಕಾರಣ',
  'Reason for correcting the saved measurement': 'ಉಳಿಸಿದ ಅಳತೆಯನ್ನು ಸರಿಪಡಿಸಲು ಕಾರಣ',
  'SAVE DELIVERY CORRECTION': 'ವಿತರಣಾ ತಿದ್ದುಪಡಿಯನ್ನು ಉಳಿಸಿ',
  'CANCEL CORRECTION': 'ತಿದ್ದುಪಡಿಯನ್ನು ರದ್ದುಮಾಡಿ',
  'ACTUAL DELIVERED WEIGHT ({value0}) *': 'ನಿಜವಾದ ವಿತರಿಸಿದ ತೂಕ ({value0}) *',
  'Actual unloaded cargo weight in kilograms':
    'ಕಿಲೋಗ್ರಾಂಗಳಲ್ಲಿ ನಿಜವಾದ ಇಳಿಸಿದ ಸರಕು ತೂಕ',
  'e.g. {value0}': 'ಉದಾ. {value0}',
  'UNLOAD VARIANCE:': 'ಅನ್‌ಲೋಡ್ ವ್ಯತ್ಯಾಸ:',
  'DELIVERED PACKAGE COUNT (BAGS / UNITS)':
    'ವಿತರಿಸಲಾದ ಪ್ಯಾಕೇಜ್ ಎಣಿಕೆ (ಬ್ಯಾಗ್‌ಗಳು / ಘಟಕಗಳು)',
  'Delivered package count': 'ವಿತರಿಸಲಾದ ಪ್ಯಾಕೇಜ್ ಎಣಿಕೆ',
  'e.g. 848': 'ಉದಾ. 848',
  'DELIVERY INSPECTION CHECKS ({value0})': 'ಡೆಲಿವರಿ ತಪಾಸಣೆ ಚೆಕ್‌ಗಳು ({value0})',
  'Observation added': 'ವೀಕ್ಷಣೆ ಸೇರಿಸಲಾಗಿದೆ',
  'Add delivery observation': 'ವಿತರಣಾ ವೀಕ್ಷಣೆಯನ್ನು ಸೇರಿಸಿ',
  'Verified  {value0}': 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ {value0}',
  'Add delivery note (e.g. dock bay 4, signed by receiver)':
    'ವಿತರಣಾ ಟಿಪ್ಪಣಿಯನ್ನು ಸೇರಿಸಿ (ಉದಾ. ಡಾಕ್ ಬೇ 4, ರಿಸೀವರ್ ಸಹಿ)',
  'DELIVERY PHOTO EVIDENCE': 'ಡೆಲಿವರಿ ಫೋಟೋ ಸಾಕ್ಷಿ',
  'Unloaded Cargo at Dock Photo': 'ಡಾಕ್ ಫೋಟೋದಲ್ಲಿ ಸರಕು ಇಳಿಸಲಾಗಿದೆ',
  MANDATORY: 'ಕಡ್ಡಾಯ',
  'Photograph the cargo safely placed on the consignee receiving bay before driver departure.':
    'ಚಾಲಕ ನಿರ್ಗಮನದ ಮೊದಲು ಕನ್ಸೈನಿ ಸ್ವೀಕರಿಸುವ ಕೊಲ್ಲಿಯಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಇರಿಸಲಾದ ಸರಕುಗಳನ್ನು ಛಾಯಾಚಿತ್ರ ಮಾಡಿ.',
  'UPLOADED · SERVER CONFIRMED': 'ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ · ಸರ್ವರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
  'PHOTO DRAFT · NOT UPLOADED': 'ಫೋಟೋ ಡ್ರಾಫ್ಟ್ · ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿಲ್ಲ',
  RETAKE: 'ರೀಟೇಕ್',
  'Signed Delivery Challan / LR Photo': 'ಸಹಿ ಮಾಡಿದ ಡೆಲಿವರಿ ಚಲನ್ / LR ಫೋಟೋ',
  'Photograph the physical LR delivery slip with consignee stamp, signature, and date.':
    'ಕನ್ಸೈನಿ ಸ್ಟ್ಯಾಂಪ್, ಸಹಿ ಮತ್ತು ದಿನಾಂಕದೊಂದಿಗೆ ಭೌತಿಕ LR ಡೆಲಿವರಿ ಸ್ಲಿಪ್ ಅನ್ನು ಛಾಯಾಚಿತ್ರ ಮಾಡಿ.',
  'Cargo Discrepancy / Damage Photo': 'ಕಾರ್ಗೋ ವ್ಯತ್ಯಾಸ / ಹಾನಿ ಫೋಟೋ',
  'Attach photo proof if any packaging tears, wet sacks, or coil abrasions were flagged by the receiver.':
    'ಯಾವುದೇ ಪ್ಯಾಕೇಜಿಂಗ್ ಕಣ್ಣೀರು, ಆರ್ದ್ರ ಚೀಲಗಳು ಅಥವಾ ಕಾಯಿಲ್ ಸವೆತಗಳನ್ನು ರಿಸೀವರ್ ಫ್ಲ್ಯಾಗ್ ಮಾಡಿದ್ದರೆ ಫೋಟೋ ಪುರಾವೆಯನ್ನು ಲಗತ್ತಿಸಿ.',
  'DELIVERY OFFICIALLY CONFIRMED & CLOSED':
    'ವಿತರಣೆಯನ್ನು ಅಧಿಕೃತವಾಗಿ ದೃಢೀಕರಿಸಲಾಗಿದೆ ಮತ್ತು ಮುಚ್ಚಲಾಗಿದೆ',
  'Consignee OTP verification completed. Trip completion is recorded by {value0}; no official e-way bill is stored here.':
    'ರವಾನೆದಾರರ OTP ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಂಡಿದೆ. ಟ್ರಿಪ್ ಪೂರ್ಣಗೊಳಿಸುವಿಕೆಯನ್ನು {value0} ಮೂಲಕ ದಾಖಲಿಸಲಾಗಿದೆ; ಯಾವುದೇ ಅಧಿಕೃತ ಇ-ವೇ ಬಿಲ್ ಅನ್ನು ಇಲ್ಲಿ ಸಂಗ್ರಹಿಸಲಾಗಿಲ್ಲ.',
  'VIEW TRIP SUMMARY →': 'ಪ್ರವಾಸದ ಸಾರಾಂಶವನ್ನು ವೀಕ್ಷಿಸಿ →',
  'Consignee Verification Protocol': 'ರವಾನೆದಾರರ ಪರಿಶೀಲನೆ ಪ್ರೋಟೋಕಾಲ್',
  'Validating this delivery review marks evidence as':
    'ಈ ವಿತರಣಾ ವಿಮರ್ಶೆಯನ್ನು ಮೌಲ್ಯೀಕರಿಸುವುದು ಪುರಾವೆಯನ್ನು ಹೀಗೆ ಗುರುತಿಸುತ್ತದೆ',
  'READY FOR VERIFICATION': 'ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  '. The consignment cannot be closed until the receiver verifies OTP.':
    '. ಸ್ವೀಕರಿಸುವವರು OTP ಯನ್ನು ಪರಿಶೀಲಿಸುವವರೆಗೆ ರವಾನೆಯನ್ನು ಮುಚ್ಚಲಾಗುವುದಿಲ್ಲ.',
  'Ask Fleet to review the recorded discrepancy. This saved measurement is preserved. Use Correct saved delivery measurements above for a typing mistake, or refresh after Fleet reviews a genuine discrepancy.':
    'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ವ್ಯತ್ಯಾಸವನ್ನು ಪರಿಶೀಲಿಸಲು ಫ್ಲೀಟ್ ಅನ್ನು ಕೇಳಿ. ಈ ಉಳಿಸಿದ ಮಾಪನವನ್ನು ಸಂರಕ್ಷಿಸಲಾಗಿದೆ. ಟೈಪಿಂಗ್ ತಪ್ಪಿಗಾಗಿ ಮೇಲಿನ ಸರಿಯಾದ ಉಳಿಸಿದ ವಿತರಣಾ ಅಳತೆಗಳನ್ನು ಬಳಸಿ ಅಥವಾ ಫ್ಲೀಟ್ ನಿಜವಾದ ವ್ಯತ್ಯಾಸವನ್ನು ಪರಿಶೀಲಿಸಿದ ನಂತರ ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'REFRESH MEASUREMENT REVIEW': 'ರಿಫ್ರೆಶ್ ಮಾಪನ ವಿಮರ್ಶೆ',
  'AWAITING FLEET MEASUREMENT REVIEW': 'ಫ್ಲೀಟ್ ಮಾಪನ ಪರಿಶೀಲನೆಗಾಗಿ ನಿರೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ',
  'VIEW BUYER CONFIRMATION STATUS →': 'ಖರೀದಿದಾರರ ದೃಢೀಕರಣ ಸ್ಥಿತಿಯನ್ನು ವೀಕ್ಷಿಸಿ →',
  'CONTINUE TO RECEIVER OTP →': 'OTP → ಸ್ವೀಕರಿಸಲು ಮುಂದುವರಿಯಿರಿ',
  'VALIDATE & PROCEED TO RECEIVER OTP →':
    'ಮೌಲ್ಯೀಕರಿಸಿ ಮತ್ತು OTP ಸ್ವೀಕರಿಸಲು ಮುಂದುವರಿಯಿರಿ →',
  'Sign in as the assigned driver to view evidence.':
    'ಸಾಕ್ಷ್ಯವನ್ನು ವೀಕ್ಷಿಸಲು ನಿಯೋಜಿಸಲಾದ ಚಾಲಕನಂತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  'Evidence unavailable': 'ಪುರಾವೆಗಳು ಲಭ್ಯವಿಲ್ಲ',
  'E-Way Evidence': 'ಇ-ವೇ ಸಾಕ್ಷಿ',
  'Party-issued documents': 'ಪಕ್ಷ ನೀಡಿದ ದಾಖಲೆಗಳು',
  'Party-supplied records and independent manual review are not government verification.':
    'ಪಕ್ಷ ಒದಗಿಸಿದ ದಾಖಲೆಗಳು ಮತ್ತು ಸ್ವತಂತ್ರ ಕೈಪಿಡಿ ಪರಿಶೀಲನೆಯು ಸರ್ಕಾರದ ಪರಿಶೀಲನೆಯಲ್ಲ.',
  'Reconnect to refresh. Offline or failed requests cannot confirm current evidence. Pickup and departure are rechecked by the server.':
    'ರಿಫ್ರೆಶ್ ಮಾಡಲು ಮರುಸಂಪರ್ಕಿಸಿ. ಆಫ್‌ಲೈನ್ ಅಥವಾ ವಿಫಲವಾದ ವಿನಂತಿಗಳು ಪ್ರಸ್ತುತ ಪುರಾವೆಗಳನ್ನು ಖಚಿತಪಡಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ. ಪಿಕಪ್ ಮತ್ತು ನಿರ್ಗಮನವನ್ನು ಸರ್ವರ್ ಮರುಪರಿಶೀಲಿಸುತ್ತದೆ.',
  'Evidence unavailable: {value0}': 'ಪುರಾವೆಗಳು ಲಭ್ಯವಿಲ್ಲ: {value0}',
  'Driver documents manually reviewed': 'ಚಾಲಕ ದಾಖಲೆಗಳನ್ನು ಹಸ್ತಚಾಲಿತವಾಗಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'MANUAL_DOCUMENT_REVIEW_REQUIRED — Ask your fleet operator to arrange driver document review.':
    'MANUAL_DOCUMENT_REVIEW_REQUIRED — ಡ್ರೈವರ್ ಡಾಕ್ಯುಮೆಂಟ್ ಪರಿಶೀಲನೆಗೆ ವ್ಯವಸ್ಥೆ ಮಾಡಲು ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಕೇಳಿ.',
  'Assigned vehicle: {value0}': 'ನಿಯೋಜಿಸಲಾದ ವಾಹನ: {value0}',
  'Assigned vehicle number unavailable; ask your fleet operator to confirm the match.':
    'ನಿಯೋಜಿಸಲಾದ ವಾಹನ ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ; ಪಂದ್ಯವನ್ನು ಖಚಿತಪಡಿಸಲು ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಕೇಳಿ.',
  'No consignments found for this trip.': 'ಈ ಪ್ರವಾಸಕ್ಕೆ ಯಾವುದೇ ರವಾನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
  'Consignment {value0}': 'ರವಾನೆ {value0}',
  'Bill {value0} · Vehicle {value1}': 'ಬಿಲ್ {value0} · ವಾಹನ {value1}',
  'Valid until {value0}': '{value0} ವರೆಗೆ ಮಾನ್ಯವಾಗಿರುತ್ತದೆ',
  'OPEN PARTY EVIDENCE {value0}': 'ಓಪನ್ ಪಾರ್ಟಿ ಎವಿಡೆನ್ಸ್ {value0}',
  'REFRESH EVIDENCE': 'ಪುರಾವೆಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'RETURN TO TRIP': 'ಪ್ರವಾಸಕ್ಕೆ ಹಿಂತಿರುಗಿ',
  '{value0}:{value1}': '{value0}:{value1}',
  'Open navigation from an assigned trip.': 'ನಿಯೋಜಿತ ಪ್ರವಾಸದಿಂದ ನ್ಯಾವಿಗೇಶನ್ ತೆರೆಯಿರಿ.',
  'Current stop changed. Review the refreshed stop and launch again.':
    'ಪ್ರಸ್ತುತ ನಿಲುಗಡೆ ಬದಲಾಗಿದೆ. ರಿಫ್ರೆಶ್ ಮಾಡಿದ ಸ್ಟಾಪ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ.',
  'Apple Maps is unavailable. Use Google Maps instead.':
    'Apple ನಕ್ಷೆಗಳು ಲಭ್ಯವಿಲ್ಲ. ಬದಲಿಗೆ Google ನಕ್ಷೆಗಳನ್ನು ಬಳಸಿ.',
  'Navigation unavailable': 'ನ್ಯಾವಿಗೇಷನ್ ಲಭ್ಯವಿಲ್ಲ',
  'Current-stop navigation': 'ಪ್ರಸ್ತುತ-ನಿಲುಗಡೆ ನ್ಯಾವಿಗೇಷನ್',
  'Checking current route…': 'ಪ್ರಸ್ತುತ ಮಾರ್ಗವನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...',
  'Booked coordinates: {value0},  {value1}':
    'ಕಾಯ್ದಿರಿಸಿದ ನಿರ್ದೇಶಾಂಕಗಳು: {value0}, {value1}',
  'Checked: {value0}': 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ: {value0}',
  'Stop context is an online snapshot. Launch rechecks assignment and route; offline launch is unavailable.':
    'ಸ್ಟಾಪ್ ಕಾಂಟೆಕ್ಸ್ಟ್ ಆನ್‌ಲೈನ್ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ ಆಗಿದೆ. ಲಾಂಚ್ ನಿಯೋಜನೆ ಮತ್ತು ಮಾರ್ಗವನ್ನು ಮರುಪರಿಶೀಲಿಸುತ್ತದೆ; ಆಫ್‌ಲೈನ್ ಉಡಾವಣೆ ಲಭ್ಯವಿಲ್ಲ.',
  'Refresh current stop': 'ಪ್ರಸ್ತುತ ನಿಲುಗಡೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'Open in Google Maps': 'Google Maps ನಲ್ಲಿ ತೆರೆಯಿರಿ',
  'Open in Apple Maps': 'Apple Maps ನಲ್ಲಿ ತೆರೆಯಿರಿ',
  'External maps choose their own route and do not upload  {value0} GPS or confirm arrival. Road geometry is not truck-certified.':
    'ಬಾಹ್ಯ ನಕ್ಷೆಗಳು ತಮ್ಮದೇ ಆದ ಮಾರ್ಗವನ್ನು ಆರಿಸಿಕೊಳ್ಳುತ್ತವೆ ಮತ್ತು {value0} GPS ಅನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡುವುದಿಲ್ಲ ಅಥವಾ ಆಗಮನವನ್ನು ಖಚಿತಪಡಿಸುವುದಿಲ್ಲ. ರಸ್ತೆ ರೇಖಾಗಣಿತವು ಟ್ರಕ್-ಪ್ರಮಾಣೀಕೃತವಾಗಿಲ್ಲ.',
  'Pickup status could not be refreshed. You can still verify the latest seller code.':
    'ಪಿಕಪ್ ಸ್ಥಿತಿಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನೀವು ಇನ್ನೂ ಇತ್ತೀಚಿನ ಮಾರಾಟಗಾರರ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಬಹುದು.',
  'Please enter the 6-digit seller pickup handover code.':
    'ದಯವಿಟ್ಟು 6-ಅಂಕಿಯ ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಹಸ್ತಾಂತರ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸಿ.',
  'Please scan or enter the consignment QR code payload.':
    'ದಯವಿಟ್ಟು ರವಾನೆ QR ಕೋಡ್ ಪೇಲೋಡ್ ಅನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ನಮೂದಿಸಿ.',
  'Scanned QR does not match this trip consignment. Please check the dock waybill.':
    'ಸ್ಕ್ಯಾನ್ ಮಾಡಲಾದ QR ಈ ಟ್ರಿಪ್ ರವಾನೆಗೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ಡಾಕ್ ವೇ ಬಿಲ್ ಪರಿಶೀಲಿಸಿ.',
  'Consignment Matched': 'ರವಾನೆ ಹೊಂದಿಕೆಯಾಗಿದೆ',
  'This identifies cargo only. Ask the seller for the pickup handover code; QR does not authorize pickup.':
    'ಇದು ಸರಕುಗಳನ್ನು ಮಾತ್ರ ಗುರುತಿಸುತ್ತದೆ. ಪಿಕಪ್ ಹಸ್ತಾಂತರ ಕೋಡ್‌ಗಾಗಿ ಮಾರಾಟಗಾರನನ್ನು ಕೇಳಿ; QR ಪಿಕಪ್ ಅನ್ನು ಅಧಿಕೃತಗೊಳಿಸುವುದಿಲ್ಲ.',
  'Pickup Arrival': 'ಪಿಕಪ್ ಆಗಮನ',
  'Loading pickup terminal context...': 'ಪಿಕಪ್ ಟರ್ಮಿನಲ್ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'No Active Pickup Required': 'ಯಾವುದೇ ಸಕ್ರಿಯ ಪಿಕಪ್ ಅಗತ್ಯವಿಲ್ಲ',
  'All assigned consignments have already completed pickup or have reached terminal delivery. Check your shipments to start an upcoming dispatch.':
    'ಎಲ್ಲಾ ನಿಯೋಜಿಸಲಾದ ರವಾನೆಗಳು ಈಗಾಗಲೇ ಪಿಕಪ್ ಅನ್ನು ಪೂರ್ಣಗೊಳಿಸಿವೆ ಅಥವಾ ಟರ್ಮಿನಲ್ ವಿತರಣೆಯನ್ನು ತಲುಪಿವೆ. ಮುಂಬರುವ ರವಾನೆಯನ್ನು ಪ್ರಾರಂಭಿಸಲು ನಿಮ್ಮ ಸಾಗಣೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'CAB SAFETY INTERLOCK': 'CAB ಸುರಕ್ಷತೆ ಇಂಟರ್ಲಾಕ್',
  'Only operate gate arrival controls once your vehicle is brought to a complete stop at the shipper facility checkpost.':
    'ಶಿಪ್ಪರ್ ಸೌಲಭ್ಯ ಚೆಕ್‌ಪೋಸ್ಟ್‌ನಲ್ಲಿ ನಿಮ್ಮ ವಾಹನವನ್ನು ಸಂಪೂರ್ಣ ನಿಲುಗಡೆಗೆ ತಂದ ನಂತರ ಮಾತ್ರ ಗೇಟ್ ಆಗಮನ ನಿಯಂತ್ರಣಗಳನ್ನು ನಿರ್ವಹಿಸಿ.',
  'CORRIDOR ASSIGNMENT': 'ಕಾರಿಡಾರ್ ನಿಯೋಜನೆ',
  'SHIPPER FACILITY': 'ಸಾಗಣೆದಾರರ ಸೌಲಭ್ಯ',
  'Pickup Location': 'ಪಿಕಪ್ ಸ್ಥಳ',
  'STATUTORY INTERLOCK': 'ಶಾಸನಬದ್ಧ ಇಂಟರ್ಲಾಕ್',
  'Dispatch Action Locked': 'ರವಾನೆ ಕ್ರಿಯೆಯನ್ನು ಲಾಕ್ ಮಾಡಲಾಗಿದೆ',
  'Complete the required driver review before seller handover. Physical arrival is recorded separately under assignment access.':
    'ಮಾರಾಟಗಾರರ ಹಸ್ತಾಂತರದ ಮೊದಲು ಅಗತ್ಯವಿರುವ ಚಾಲಕ ವಿಮರ್ಶೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ. ನಿಯೋಜನೆ ಪ್ರವೇಶದ ಅಡಿಯಲ್ಲಿ ಭೌತಿಕ ಆಗಮನವನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ದಾಖಲಿಸಲಾಗಿದೆ.',
  '. Gate arrival can only be confirmed by the designated driver.':
    '. ಗೇಟ್ ಆಗಮನವನ್ನು ಗೊತ್ತುಪಡಿಸಿದ ಚಾಲಕರಿಂದ ಮಾತ್ರ ದೃಢೀಕರಿಸಬಹುದು.',
  'MILESTONE RECORD': 'ಮೈಲಿಗಲ್ಲು ದಾಖಲೆ',
  'Arrival and seller handover': 'ಆಗಮನ ಮತ್ತು ಮಾರಾಟಗಾರರ ಹಸ್ತಾಂತರ',
  'Physical arrival confirmed by server': 'ಭೌತಿಕ ಆಗಮನವನ್ನು ಸರ್ವರ್ ದೃಢಪಡಿಸಿದೆ',
  'Arrival pending sync; pickup is not authorized':
    'ಆಗಮನ ಬಾಕಿ ಸಿಂಕ್; ಪಿಕಪ್ ಅನ್ನು ಅಧಿಕೃತಗೊಳಿಸಲಾಗಿಲ್ಲ',
  'Optional check-in: record your arrival or waiting time. Verify the seller code below to continue to inspection.':
    'ಐಚ್ಛಿಕ ಚೆಕ್-ಇನ್: ನಿಮ್ಮ ಆಗಮನ ಅಥವಾ ಕಾಯುವ ಸಮಯವನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ. ಪರಿಶೀಲನೆಯನ್ನು ಮುಂದುವರಿಸಲು ಕೆಳಗಿನ ಮಾರಾಟಗಾರರ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Estimated delivery: {value0} · conditional on Seller readiness; waiting time unknown':
    'ಅಂದಾಜು ವಿತರಣೆ: {value0} · ಮಾರಾಟಗಾರರ ಸನ್ನದ್ಧತೆಯ ಮೇಲೆ ಷರತ್ತುಬದ್ಧ; ಕಾಯುವ ಸಮಯ ತಿಳಿದಿಲ್ಲ',
  'Planned pickup target: {value0} · Seller readiness still required':
    'ಯೋಜಿತ ಪಿಕಪ್ ಗುರಿ: {value0} · ಮಾರಾಟಗಾರರ ಸಿದ್ಧತೆ ಇನ್ನೂ ಅಗತ್ಯವಿದೆ',
  'DELAYED · SELLER READINESS PENDING': 'ವಿಳಂಬವಾಗಿದೆ · ಮಾರಾಟಗಾರರ ಸಿದ್ಧತೆ ಬಾಕಿ ಉಳಿದಿದೆ',
  'SCHEDULED · SELLER READINESS PENDING':
    'ನಿಗದಿಪಡಿಸಲಾಗಿದೆ · ಮಾರಾಟಗಾರರ ಸಿದ್ಧತೆ ಬಾಕಿ ಉಳಿದಿದೆ',
  'Cargo status: {value0}': 'ಸರಕು ಸ್ಥಿತಿ: {value0}',
  'READY FOR PICKUP': 'ಪಿಕಪ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  'ARRIVED · WAITING FOR SELLER': 'ಆಗಮಿಸಿದೆ · ಮಾರಾಟಗಾರನಿಗಾಗಿ ಕಾಯುತ್ತಿದೆ',
  'PLANNED · SELLER READINESS PENDING': 'ಯೋಜಿಸಲಾಗಿದೆ · ಮಾರಾಟಗಾರರ ಸಿದ್ಧತೆ ಬಾಕಿ ಉಳಿದಿದೆ',
  'LOADED · IN TRANSIT': 'ಲೋಡ್ ಮಾಡಲಾಗಿದೆ · ಸಾಗಣೆಯಲ್ಲಿದೆ',
  'RECEIPT PENDING': 'ರಶೀದಿ ಬಾಕಿ ಉಳಿದಿದೆ',
  'RECORD PICKUP ARRIVAL': 'ರೆಕಾರ್ಡ್ ಪಿಕಪ್ ಆಗಮನ',
  'Physical pickup arrival recorded': 'ಭೌತಿಕ ಪಿಕಪ್ ಆಗಮನವನ್ನು ದಾಖಲಿಸಲಾಗಿದೆ',
  'Refresh the route and complete the current stop before this cargo action':
    'ಈ ಕಾರ್ಗೋ ಕ್ರಿಯೆಯ ಮೊದಲು ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತು ಪ್ರಸ್ತುತ ನಿಲುಗಡೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ',
  'RECORD ARRIVAL / WAITING (OPTIONAL)': 'ರೆಕಾರ್ಡ್ ಆಗಮನ / ಕಾಯುವಿಕೆ (ಐಚ್ಛಿಕ)',
  'Arrival not recorded': 'ಆಗಮನವನ್ನು ದಾಖಲಿಸಲಾಗಿಲ್ಲ',
  'VIEW PRE-LOAD INSPECTION': 'ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆಯನ್ನು ವೀಕ್ಷಿಸಿ',
  'Inspection and arrival do not authorize loading or departure. Seller handover and server checks still apply.':
    'ತಪಾಸಣೆ ಮತ್ತು ಆಗಮನವು ಲೋಡಿಂಗ್ ಅಥವಾ ನಿರ್ಗಮನವನ್ನು ಅಧಿಕೃತಗೊಳಿಸುವುದಿಲ್ಲ. ಮಾರಾಟಗಾರರ ಹಸ್ತಾಂತರ ಮತ್ತು ಸರ್ವರ್ ಚೆಕ್‌ಗಳು ಇನ್ನೂ ಅನ್ವಯಿಸುತ್ತವೆ.',
  'Last checked pickup requirements:': 'ಕೊನೆಯದಾಗಿ ಪರಿಶೀಲಿಸಿದ ಪಿಕಪ್ ಅವಶ್ಯಕತೆಗಳು:',
  'REVIEW E-WAY EVIDENCE': 'ಇ-ವೇ ಸಾಕ್ಷಿಯನ್ನು ಪರಿಶೀಲಿಸಿ',
  'REFRESH PICKUP READINESS': 'ಪಿಕಪ್ ಸಿದ್ಧತೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  '⏳ CARGO PACKAGING IN PROGRESS': '⏳ ಕಾರ್ಗೋ ಪ್ಯಾಕೇಜಿಂಗ್ ಪ್ರಗತಿಯಲ್ಲಿದೆ',
  'CARGO READINESS UNKNOWN': 'ಕಾರ್ಗೋ ಸಿದ್ಧತೆ ತಿಳಿದಿಲ್ಲ',
  'The seller has not confirmed this consignment is ready. You can record physical arrival and inspect while waiting; seller handover and loading remain blocked.':
    'ಈ ರವಾನೆ ಸಿದ್ಧವಾಗಿದೆ ಎಂದು ಮಾರಾಟಗಾರರು ಖಚಿತಪಡಿಸಿಲ್ಲ. ಕಾಯುತ್ತಿರುವಾಗ ನೀವು ಭೌತಿಕ ಆಗಮನವನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಬಹುದು ಮತ್ತು ಪರಿಶೀಲಿಸಬಹುದು; ಮಾರಾಟಗಾರರ ಹಸ್ತಾಂತರ ಮತ್ತು ಲೋಡಿಂಗ್ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ.',
  'Refresh to confirm this consignment’s packaging and handover readiness. Missing data does not authorize loading.':
    'ಈ ರವಾನೆಯ ಪ್ಯಾಕೇಜಿಂಗ್ ಮತ್ತು ಹಸ್ತಾಂತರದ ಸಿದ್ಧತೆಯನ್ನು ಖಚಿತಪಡಿಸಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ. ಕಾಣೆಯಾದ ಡೇಟಾ ಲೋಡ್ ಮಾಡುವುದನ್ನು ಅಧಿಕೃತಗೊಳಿಸುವುದಿಲ್ಲ.',
  '↻ CHECK READINESS': '↻ ಸಿದ್ಧತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ',
  '✓ Cargo packaging ready · handover checks still apply':
    '✓ ಕಾರ್ಗೋ ಪ್ಯಾಕೇಜಿಂಗ್ ಸಿದ್ಧವಾಗಿದೆ · ಹಸ್ತಾಂತರದ ಚೆಕ್‌ಗಳು ಇನ್ನೂ ಅನ್ವಯಿಸುತ್ತವೆ',
  'SELECT DOCK CONSIGNMENT ({value0} OF  {value1})':
    'ಡಾಕ್ ರವಾನೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ({value1} ನ {value0})',
  'CON-{value0}': 'CON-{value0}',
  'Seller pickup code verified. Continue to pre-load inspection; loading checks still apply.':
    'ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಕೋಡ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆಗೆ ಮುಂದುವರಿಯಿರಿ; ಲೋಡಿಂಗ್ ಚೆಕ್‌ಗಳು ಇನ್ನೂ ಅನ್ವಯಿಸುತ್ತವೆ.',
  'CONTINUE TO PRE-LOAD INSPECTION →': 'ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆಗೆ ಮುಂದುವರಿಯಿರಿ →',
  'IDENTIFY CARGO': 'ಕಾರ್ಗೋವನ್ನು ಗುರುತಿಸಿ',
  'SELLER PICKUP CODE': 'ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಕೋಡ್',
  'Scan or enter the consignment QR barcode from the seller gate pass or waybill:':
    'ಮಾರಾಟಗಾರರ ಗೇಟ್ ಪಾಸ್ ಅಥವಾ ವೇಬಿಲ್‌ನಿಂದ ರವಾನೆಯ QR ಬಾರ್‌ಕೋಡ್ ಅನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ನಮೂದಿಸಿ:',
  'Scan or enter a consignment code': 'ರವಾನೆ ಕೋಡ್ ಅನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ನಮೂದಿಸಿ',
  'IDENTIFY CONSIGNMENT QR →': 'ರವಾನೆ QR → ಗುರುತಿಸಿ',
  'Enter the latest 6-digit pickup code provided by the seller. Verify checks this code and the current pickup requirements.':
    'ಮಾರಾಟಗಾರರಿಂದ ಒದಗಿಸಲಾದ ಇತ್ತೀಚಿನ 6-ಅಂಕಿಯ ಪಿಕಪ್ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸಿ. ಈ ಕೋಡ್ ಮತ್ತು ಪ್ರಸ್ತುತ ಪಿಕಪ್ ಅವಶ್ಯಕತೆಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ ಎಂದು ಪರಿಶೀಲಿಸಿ.',
  'Seller pickup handover code (6 digits)':
    'ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಹಸ್ತಾಂತರ ಕೋಡ್ (6 ಅಂಕೆಗಳು)',
  'VERIFY SELLER CODE & CONTINUE →':
    'ಮಾರಾಟಗಾರರ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮುಂದುವರಿಸಿ →',
  'Enter this seller’s six-digit pickup code.':
    'ಈ ಮಾರಾಟಗಾರರ ಆರು-ಅಂಕಿಯ ಪಿಕಪ್ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸಿ.',
  'Seller code verified': 'ಮಾರಾಟಗಾರರ ಕೋಡ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'Record the load quantities and evidence, then complete this pickup stop.':
    'ಲೋಡ್ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಪುರಾವೆಗಳನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ, ನಂತರ ಈ ಪಿಕಪ್ ಸ್ಟಾಪ್ ಅನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.',
  'Receiver verified': 'ಸ್ವೀಕರಿಸುವವರನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'The buyer can now sign off this order independently.':
    'ಖರೀದಿದಾರರು ಈಗ ಈ ಆದೇಶವನ್ನು ಸ್ವತಂತ್ರವಾಗಿ ಸಹಿ ಮಾಡಬಹುದು.',
  'Pooled route': 'ಪೂಲ್ ಮಾಡಿದ ಮಾರ್ಗ',
  'Fleet-approved route · {value0} · revision  {value1}':
    'ಫ್ಲೀಟ್-ಅನುಮೋದಿತ ಮಾರ್ಗ · {value0} · ಪರಿಷ್ಕರಣೆ {value1}',
  'BUYER HANDOVER': 'ಖರೀದಿದಾರ ಹಸ್ತಾಂತರ',
  'Verify buyer delivery code': 'ಖರೀದಿದಾರರ ವಿತರಣಾ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ',
  'Quantities and both delivery photos must be saved before this buyer’s code can confirm receipt. This code does not unlock unloading.':
    'ಈ ಖರೀದಿದಾರರ ಕೋಡ್ ರಶೀದಿಯನ್ನು ದೃಢೀಕರಿಸುವ ಮೊದಲು ಪ್ರಮಾಣಗಳು ಮತ್ತು ಎರಡೂ ವಿತರಣಾ ಫೋಟೋಗಳನ್ನು ಉಳಿಸಬೇಕು. ಈ ಕೋಡ್ ಅನ್‌ಲೋಡ್ ಮಾಡುವುದನ್ನು ಅನ್‌ಲಾಕ್ ಮಾಡುವುದಿಲ್ಲ.',
  'Choose the delivery to verify': 'ಪರಿಶೀಲಿಸಲು ವಿತರಣೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
  '{value0} · {value1} · {value2}': '{value0} · {value1} · {value2}',
  '✓ Delivery selected automatically': '✓ ವಿತರಣೆಯನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ',
  '✓ Selected delivery': '✓ ಆಯ್ದ ವಿತರಣೆ',
  'Selected delivery reference': 'ಆಯ್ದ ವಿತರಣಾ ಉಲ್ಲೇಖ',
  'Buyer delivery code (6 digits)': 'ಖರೀದಿದಾರರ ವಿತರಣಾ ಕೋಡ್ (6 ಅಂಕೆಗಳು)',
  'Receiver handover code': 'ರಿಸೀವರ್ ಹಸ್ತಾಂತರ ಕೋಡ್',
  'VERIFY BUYER DELIVERY CODE': 'ಖರೀದಿದಾರರ ವಿತರಣಾ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ',
  'This code applies only to the delivery shown above. Other orders stay separate.':
    'ಈ ಕೋಡ್ ಮೇಲೆ ತೋರಿಸಿರುವ ವಿತರಣೆಗೆ ಮಾತ್ರ ಅನ್ವಯಿಸುತ್ತದೆ. ಇತರ ಆರ್ಡರ್‌ಗಳು ಪ್ರತ್ಯೇಕವಾಗಿ ಉಳಿಯುತ್ತವೆ.',
  'receipt-{value0}': 'ರಸೀದಿ-{value0}',
  'BUYER RECEIPT': 'ಖರೀದಿದಾರರ ರಶೀದಿ',
  'DELIVERY COMPLETE': 'ವಿತರಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ',
  'RECEIPT CONFIRMED · WAITING FOR BUYER SIGN-OFF':
    'ರಶೀದಿಯನ್ನು ದೃಢೀಕರಿಸಲಾಗಿದೆ · ಖರೀದಿದಾರರ ಸೈನ್-ಆಫ್‌ಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ',
  'Delivery quantities and photos are already saved.  {value0}':
    'ವಿತರಣಾ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಫೋಟೋಗಳನ್ನು ಈಗಾಗಲೇ ಉಳಿಸಲಾಗಿದೆ.  {value0}',
  'VIEW DELIVERY SUMMARY · {value0}': 'ವಿತರಣಾ ಸಾರಾಂಶವನ್ನು ವೀಕ್ಷಿಸಿ · {value0}',
  'REFRESH CURRENT ROUTE': 'ಪ್ರಸ್ತುತ ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'UPDATE DRIVER GPS': 'ಚಾಲಕ ಜಿಪಿಎಸ್ ಅನ್ನು ನವೀಕರಿಸಿ',
  'STOP TIMELINE': 'ಟೈಮ್‌ಲೈನ್ ನಿಲ್ಲಿಸಿ',
  'Stop {value0} · {value1}': 'ನಿಲ್ಲಿಸಿ {value0} · {value1}',
  NEXT: 'ಮುಂದೆ',
  LATER: 'ನಂತರ',
  'Booked gate': 'ಬುಕ್ ಮಾಡಿದ ಗೇಟ್',
  'Estimated delivery: {value0} · current route estimate':
    'ಅಂದಾಜು ವಿತರಣೆ: {value0} · ಪ್ರಸ್ತುತ ಮಾರ್ಗ ಅಂದಾಜು',
  'NEXT STOP': 'ಮುಂದಿನ ನಿಲುಗಡೆ',
  'Seller pickup': 'ಮಾರಾಟಗಾರ ಪಿಕಪ್',
  'Buyer delivery': 'ಖರೀದಿದಾರ ವಿತರಣೆ',
  'NAVIGATE TO THIS GATE': 'ಈ ಗೇಟ್‌ಗೆ ನ್ಯಾವಿಗೇಟ್ ಮಾಡಿ',
  'Current stop · {value0}': 'ಪ್ರಸ್ತುತ ನಿಲುಗಡೆ · {value0}',
  'Ask this seller for their pickup code. Loading still requires ready cargo, accepted freight, payment and verified evidence.':
    'ಅವರ ಪಿಕಪ್ ಕೋಡ್‌ಗಾಗಿ ಈ ಮಾರಾಟಗಾರರನ್ನು ಕೇಳಿ. ಲೋಡ್ ಮಾಡಲು ಇನ್ನೂ ಸಿದ್ಧ ಸರಕು, ಸ್ವೀಕರಿಸಿದ ಸರಕು ಸಾಗಣೆ, ಪಾವತಿ ಮತ್ತು ಪರಿಶೀಲಿಸಿದ ಸಾಕ್ಷ್ಯದ ಅಗತ್ಯವಿದೆ.',
  'Seller pickup code (6 digits)': 'ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಕೋಡ್ (6 ಅಂಕೆಗಳು)',
  'Seller pickup code': 'ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಕೋಡ್',
  'VERIFY THIS SELLER CODE': 'ಈ ಮಾರಾಟಗಾರರ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ',
  'INSPECT & RECORD THIS LOAD': 'ಈ ಲೋಡ್ ಅನ್ನು ಪರೀಕ್ಷಿಸಿ ಮತ್ತು ರೆಕಾರ್ಡ್ ಮಾಡಿ',
  'COMPLETE PICKUP & CONTINUE': 'ಪಿಕಪ್ ಪೂರ್ಣಗೊಳಿಸಿ ಮತ್ತು ಮುಂದುವರಿಸಿ',
  'Complete only after measured quantities are confirmed and any Fleet review is resolved.':
    'ಅಳತೆ ಮಾಡಿದ ಪ್ರಮಾಣಗಳನ್ನು ದೃಢೀಕರಿಸಿದ ನಂತರ ಮತ್ತು ಯಾವುದೇ ಫ್ಲೀಟ್ ವಿಮರ್ಶೆಯನ್ನು ಪರಿಹರಿಸಿದ ನಂತರ ಮಾತ್ರ ಪೂರ್ಣಗೊಳಿಸಿ.',
  'Unload only this order. Other cargo stays onboard. Record quantities and a separate signed delivery proof. After submission, verify this receiver’s code above before continuing.':
    'ಈ ಆದೇಶವನ್ನು ಮಾತ್ರ ಅನ್‌ಲೋಡ್ ಮಾಡಿ. ಇತರ ಸರಕುಗಳು ಹಡಗಿನಲ್ಲಿ ಉಳಿಯುತ್ತವೆ. ದಾಖಲೆ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಪ್ರತ್ಯೇಕ ಸಹಿ ಮಾಡಿದ ವಿತರಣಾ ಪುರಾವೆ. ಸಲ್ಲಿಸಿದ ನಂತರ, ಮುಂದುವರಿಯುವ ಮೊದಲು ಮೇಲಿನ ಈ ರಿಸೀವರ್ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'RECORD THIS DELIVERY & PROOF': 'ಈ ವಿತರಣೆ ಮತ್ತು ಪುರಾವೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ',
  'Trip complete. All orders have been delivered and confirmed.':
    'ಪ್ರವಾಸ ಪೂರ್ಣಗೊಂಡಿದೆ. ಎಲ್ಲಾ ಆದೇಶಗಳನ್ನು ವಿತರಿಸಲಾಗಿದೆ ಮತ್ತು ದೃಢೀಕರಿಸಲಾಗಿದೆ.',
  'Delivery evidence is submitted. Confirm receipt with each remaining buyer’s code above.':
    'ವಿತರಣಾ ಸಾಕ್ಷ್ಯವನ್ನು ಸಲ್ಲಿಸಲಾಗಿದೆ. ಮೇಲಿನ ಪ್ರತಿ ಉಳಿದ ಖರೀದಿದಾರರ ಕೋಡ್‌ನೊಂದಿಗೆ ರಶೀದಿಯನ್ನು ದೃಢೀಕರಿಸಿ.',
  'All receiver handovers are verified. Waiting for the remaining buyer confirmations.':
    'ಎಲ್ಲಾ ರಿಸೀವರ್ ಹಸ್ತಾಂತರಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ಉಳಿದ ಖರೀದಿದಾರರ ದೃಢೀಕರಣಗಳಿಗಾಗಿ ನಿರೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ.',
  'No active trip found for quantity entry.':
    'ಪ್ರಮಾಣ ನಮೂದುಗಾಗಿ ಯಾವುದೇ ಸಕ್ರಿಯ ಪ್ರವಾಸ ಕಂಡುಬಂದಿಲ್ಲ.',
  'Select the consignment from Shipments before entering a pooled load weight.':
    'ಪೂಲ್ ಮಾಡಿದ ಲೋಡ್ ತೂಕವನ್ನು ನಮೂದಿಸುವ ಮೊದಲು ಸಾಗಣೆಯಿಂದ ರವಾನೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Cargo manifest unavailable. Refresh shipment details before measuring.':
    'ಕಾರ್ಗೋ ಮ್ಯಾನಿಫೆಸ್ಟ್ ಲಭ್ಯವಿಲ್ಲ. ಅಳತೆ ಮಾಡುವ ಮೊದಲು ಸಾಗಣೆ ವಿವರಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Please enable camera permissions to capture weighbridge scale and cargo evidence photos.':
    'ತೂಕದ ಸ್ಕೇಲ್ ಮತ್ತು ಕಾರ್ಗೋ ಸಾಕ್ಷ್ಯದ ಫೋಟೋಗಳನ್ನು ಸೆರೆಹಿಡಿಯಲು ದಯವಿಟ್ಟು ಕ್ಯಾಮರಾ ಅನುಮತಿಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.',
  'Please enable photo library permissions to select document proof.':
    'ಡಾಕ್ಯುಮೆಂಟ್ ಪುರಾವೆಯನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ದಯವಿಟ್ಟು ಫೋಟೋ ಲೈಬ್ರರಿ ಅನುಮತಿಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.',
  'Photo draft saved. Submit the measured quantity separately; it is not server-confirmed yet.':
    'ಫೋಟೋ ಡ್ರಾಫ್ಟ್ ಅನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಅಳತೆ ಮಾಡಿದ ಪ್ರಮಾಣವನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಸಲ್ಲಿಸಿ; ಇದು ಇನ್ನೂ ಸರ್ವರ್-ದೃಢೀಕರಿಸಲಾಗಿಲ್ಲ.',
  'Invalid Quantity': 'ಅಮಾನ್ಯ ಪ್ರಮಾಣ',
  'Please enter a valid nonnegative net weight in kilograms.':
    'ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಋಣಾತ್ಮಕವಲ್ಲದ ನಿವ್ವಳ ತೂಕವನ್ನು ಕಿಲೋಗ್ರಾಂಗಳಲ್ಲಿ ನಮೂದಿಸಿ.',
  'Weighbridge scale slip photo is mandatory per shipment instructions. Please photograph or attach the certified weighbridge slip before confirming pickup loading.':
    'ಪ್ರತಿ ಸಾಗಣೆ ಸೂಚನೆಗಳಿಗೆ ತೂಕದ ಸ್ಕೇಲ್ ಸ್ಲಿಪ್ ಫೋಟೋ ಕಡ್ಡಾಯವಾಗಿದೆ. ಪಿಕಪ್ ಲೋಡಿಂಗ್ ಅನ್ನು ದೃಢೀಕರಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ಛಾಯಾಚಿತ್ರ ಮಾಡಿ ಅಥವಾ ಪ್ರಮಾಣೀಕೃತ ತೂಕದ ಸ್ಲಿಪ್ ಅನ್ನು ಲಗತ್ತಿಸಿ.',
  'Quantity Record Failed': 'ಪ್ರಮಾಣ ದಾಖಲೆ ವಿಫಲವಾಗಿದೆ',
  'Saved on this device': 'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ',
  'The load event is waiting for server confirmation. Finish this step after it syncs.':
    'ಲೋಡ್ ಈವೆಂಟ್ ಸರ್ವರ್ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ. ಸಿಂಕ್ ಮಾಡಿದ ನಂತರ ಈ ಹಂತವನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.',
  '{value0}\n\nRecord each trip consignment before requesting departure. A recorded measurement is not Fleet approval.':
    '{value0}\n\nನಿರ್ಗಮನವನ್ನು ವಿನಂತಿಸುವ ಮೊದಲು ಪ್ರತಿ ಟ್ರಿಪ್ ರವಾನೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ. ರೆಕಾರ್ಡ್ ಮಾಡಲಾದ ಮಾಪನವು ಫ್ಲೀಟ್ ಅನುಮೋದನೆಯಲ್ಲ.',
  'First pickup scale measurement recorded. This actual weight is the reference for delivery; the packing allowance remains a capacity estimate, not a measured variance.':
    'ಮೊದಲ ಪಿಕಪ್ ಮಾಪನವನ್ನು ದಾಖಲಿಸಲಾಗಿದೆ. ಈ ನಿಜವಾದ ತೂಕವು ವಿತರಣೆಗೆ ಉಲ್ಲೇಖವಾಗಿದೆ; ಪ್ಯಾಕಿಂಗ್ ಭತ್ಯೆಯು ಸಾಮರ್ಥ್ಯದ ಅಂದಾಜಿನಂತೆ ಉಳಿದಿದೆ, ಅಳತೆಯ ವ್ಯತ್ಯಾಸವಲ್ಲ.',
  'Measured weight exceeds the reserved packing allowance. Fleet must review cargo fit before departure; this is not a measured shortage or payment adjustment.':
    'ಅಳತೆ ಮಾಡಿದ ತೂಕವು ಕಾಯ್ದಿರಿಸಿದ ಪ್ಯಾಕಿಂಗ್ ಭತ್ಯೆಯನ್ನು ಮೀರಿದೆ. ಫ್ಲೀಟ್ ಹೊರಡುವ ಮೊದಲು ಕಾರ್ಗೋ ಫಿಟ್ ಅನ್ನು ಪರಿಶೀಲಿಸಬೇಕು; ಇದು ಅಳೆಯಲಾದ ಕೊರತೆ ಅಥವಾ ಪಾವತಿ ಹೊಂದಾಣಿಕೆ ಅಲ್ಲ.',
  'RECHECK SAVED PICKUP': 'ಉಳಿಸಿದ ಪಿಕಪ್ ಅನ್ನು ಮರುಪರಿಶೀಲಿಸಿ',
  'Pickup reassessment unavailable': 'ಪಿಕಪ್ ಮರುಮೌಲ್ಯಮಾಪನ ಲಭ್ಯವಿಲ್ಲ',
  'This saved pickup may be waiting only because its reference was a packing allowance. Recheck validates the saved measurement without changing quantities or photos.':
    'ಈ ಉಳಿಸಿದ ಪಿಕಪ್ ಅದರ ಉಲ್ಲೇಖವು ಪ್ಯಾಕಿಂಗ್ ಭತ್ಯೆಯಾಗಿರುವುದರಿಂದ ಮಾತ್ರ ಕಾಯುತ್ತಿರಬಹುದು. ಮರುಪರಿಶೀಲನೆಯು ಪ್ರಮಾಣಗಳು ಅಥವಾ ಫೋಟೋಗಳನ್ನು ಬದಲಾಯಿಸದೆ ಉಳಿಸಿದ ಮಾಪನವನ್ನು ಮೌಲ್ಯೀಕರಿಸುತ್ತದೆ.',
  'Confirm pickup measurement': 'ಪಿಕಪ್ ಅಳತೆಯನ್ನು ದೃಢೀಕರಿಸಿ',
  '{value0}\n\nCheck these actual values before saving. Differences may require Fleet review.':
    '{value0}\n\nಉಳಿಸುವ ಮೊದಲು ಈ ನಿಜವಾದ ಮೌಲ್ಯಗಳನ್ನು ಪರಿಶೀಲಿಸಿ. ವ್ಯತ್ಯಾಸಗಳಿಗೆ ಫ್ಲೀಟ್ ವಿಮರ್ಶೆ ಅಗತ್ಯವಿರಬಹುದು.',
  'Weight variance review is pending': 'ತೂಕ ವ್ಯತ್ಯಾಸ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ',
  'You can request departure after all pickup checks pass. Fleet can review the recorded variance when the trip is underway. Departure does not approve the measurement or change payment. Contact Fleet if uncertain.':
    'ಎಲ್ಲಾ ಪಿಕಪ್ ಚೆಕ್‌ಗಳು ಪಾಸ್ ಆದ ನಂತರ ನೀವು ನಿರ್ಗಮನವನ್ನು ವಿನಂತಿಸಬಹುದು. ಟ್ರಿಪ್ ನಡೆಯುತ್ತಿರುವಾಗ ಫ್ಲೀಟ್ ರೆಕಾರ್ಡ್ ಮಾಡಿದ ವ್ಯತ್ಯಾಸವನ್ನು ಪರಿಶೀಲಿಸಬಹುದು. ನಿರ್ಗಮನವು ಮಾಪನವನ್ನು ಅನುಮೋದಿಸುವುದಿಲ್ಲ ಅಥವಾ ಪಾವತಿಯನ್ನು ಬದಲಾಯಿಸುವುದಿಲ್ಲ. ಅನಿಶ್ಚಿತವಾಗಿದ್ದರೆ ಫ್ಲೀಟ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'Departure confirmed': 'ನಿರ್ಗಮನ ಖಚಿತಪಡಿಸಲಾಗಿದೆ',
  'Departure not confirmed': 'ನಿರ್ಗಮನವನ್ನು ದೃಢೀಕರಿಸಲಾಗಿಲ್ಲ',
  'Quantity & Evidence': 'ಪ್ರಮಾಣ ಮತ್ತು ಸಾಕ್ಷ್ಯ',
  'Loading cargo scale manifest...':
    'ಕಾರ್ಗೋ ಸ್ಕೇಲ್ ಮ್ಯಾನಿಫೆಸ್ಟ್ ಅನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Cargo context unavailable.': 'ಕಾರ್ಗೋ ಸಂದರ್ಭ ಲಭ್ಯವಿಲ್ಲ.',
  'VEHICLE STATIONARY INTERLOCK': 'ವೆಹಿಕಲ್ ಸ್ಟೇಷನರಿ ಇಂಟರ್‌ಲಾಕ್',
  'Bring your commercial vehicle to a complete stop and park safely before operating scale inputs or taking camera evidence photos.':
    'ನಿಮ್ಮ ವಾಣಿಜ್ಯ ವಾಹನವನ್ನು ಸಂಪೂರ್ಣ ನಿಲುಗಡೆಗೆ ತನ್ನಿ ಮತ್ತು ಸ್ಕೇಲ್ ಇನ್‌ಪುಟ್‌ಗಳನ್ನು ನಿರ್ವಹಿಸುವ ಮೊದಲು ಅಥವಾ ಕ್ಯಾಮರಾ ಸಾಕ್ಷ್ಯದ ಫೋಟೋಗಳನ್ನು ತೆಗೆದುಕೊಳ್ಳುವ ಮೊದಲು ಸುರಕ್ಷಿತವಾಗಿ ನಿಲುಗಡೆ ಮಾಡಿ.',
  'CARGO MANIFEST': 'ಕಾರ್ಗೋ ಮ್ಯಾನಿಫೆಸ್ಟ್',
  'PROFILE CAPACITY ALLOWANCE': 'ಪ್ರೊಫೈಲ್ ಸಾಮರ್ಥ್ಯದ ಅನುಮತಿ',
  'PLANNED WEIGHT': 'ಯೋಜಿತ ತೂಕ',
  'PLANNED PACKAGES': 'ಯೋಜಿತ ಪ್ಯಾಕೇಜ್‌ಗಳು',
  '{value0} BAGS': '{value0} ಬ್ಯಾಗ್‌ಗಳು',
  'SCALE INPUT': 'ಸ್ಕೇಲ್ ಇನ್‌ಪುಟ್',
  'Measured Weighbridge Quantity': 'ಅಳತೆ ತೂಕದ ಪ್ರಮಾಣ',
  'Enter net cargo weight from the facility scale checkpost:':
    'ಸೌಲಭ್ಯ ಪ್ರಮಾಣದ ಚೆಕ್‌ಪೋಸ್ಟ್‌ನಿಂದ ನಿವ್ವಳ ಸರಕು ತೂಕವನ್ನು ನಮೂದಿಸಿ:',
  'ACTUAL MEASURED WEIGHT ({value0}) *': 'ನಿಜವಾದ ಅಳತೆಯ ತೂಕ ({value0}) *',
  'Actual loaded cargo weight in kilograms':
    'ಕಿಲೋಗ್ರಾಂಗಳಲ್ಲಿ ನಿಜವಾದ ಲೋಡ್ ಮಾಡಿದ ಸರಕು ತೂಕ',
  'Enter actual kilograms': 'ನಿಜವಾದ ಕಿಲೋಗ್ರಾಂಗಳನ್ನು ನಮೂದಿಸಿ',
  'Enter the cargo weight loaded for this order, not the whole truck weight. Planned values are references, not measurements. Profile allowances reserve full outer-package capacity, including partial packs; they are not a measured shortage baseline.':
    'ಈ ಆದೇಶಕ್ಕಾಗಿ ಲೋಡ್ ಮಾಡಲಾದ ಸರಕು ತೂಕವನ್ನು ನಮೂದಿಸಿ, ಸಂಪೂರ್ಣ ಟ್ರಕ್ ತೂಕವಲ್ಲ. ಯೋಜಿತ ಮೌಲ್ಯಗಳು ಉಲ್ಲೇಖಗಳು, ಅಳತೆಗಳಲ್ಲ. ಪ್ರೊಫೈಲ್ ಅನುಮತಿಗಳು ಭಾಗಶಃ ಪ್ಯಾಕ್‌ಗಳನ್ನು ಒಳಗೊಂಡಂತೆ ಸಂಪೂರ್ಣ ಹೊರ-ಪ್ಯಾಕೇಜ್ ಸಾಮರ್ಥ್ಯವನ್ನು ಕಾಯ್ದಿರಿಸುತ್ತವೆ; ಅವು ಅಳೆಯಲಾದ ಕೊರತೆ ಬೇಸ್‌ಲೈನ್ ಅಲ್ಲ.',
  'SCALE VARIANCE:': 'ಸ್ಕೇಲ್ ವ್ಯತ್ಯಾಸ:',
  'ACTUAL PACKAGE COUNT (BAGS / UNITS)': 'ನಿಜವಾದ ಪ್ಯಾಕೇಜ್ ಎಣಿಕೆ (ಬ್ಯಾಗ್‌ಗಳು / ಘಟಕಗಳು)',
  'Actual loaded package count': 'ನಿಜವಾದ ಲೋಡ್ ಮಾಡಲಾದ ಪ್ಯಾಕೇಜ್ ಎಣಿಕೆ',
  'SUPPORTING PHOTO EVIDENCE': 'ಪೋಟೋ ಫೋಟೋ ಸಾಕ್ಷಿ',
  'Weighbridge Slip Photo': 'ತೂಕದ ಸ್ಲಿಪ್ ಫೋಟೋ',
  'Photograph the printed gross weighbridge slip showing terminal slip number and certified truck weight.':
    'ಟರ್ಮಿನಲ್ ಸ್ಲಿಪ್ ಸಂಖ್ಯೆ ಮತ್ತು ಪ್ರಮಾಣೀಕೃತ ಟ್ರಕ್ ತೂಕವನ್ನು ತೋರಿಸುವ ಮುದ್ರಿತ ಒಟ್ಟು ತೂಕದ ಸ್ಲಿಪ್ ಅನ್ನು ಛಾಯಾಚಿತ್ರ ಮಾಡಿ.',
  'LOCALLY RECORDED (PENDING SERVER SYNC)':
    'ಸ್ಥಳೀಯವಾಗಿ ರೆಕಾರ್ಡ್ ಮಾಡಲಾಗಿದೆ (ಬಾಕಿ ಉಳಿದಿರುವ ಸರ್ವರ್ ಸಿಂಕ್)',
  'Loaded Bay Overview Photo': 'ಲೋಡ್ ಮಾಡಲಾದ ಬೇ ಅವಲೋಕನ ಫೋಟೋ',
  'Photograph cargo secured on the trailer bed with tarpaulin or lashing chains intact.':
    'ಛಾಯಾಚಿತ್ರ ಸರಕು ಟ್ರೇಲರ್ ಹಾಸಿಗೆಯ ಮೇಲೆ ಟಾರ್ಪೌಲಿನ್ ಅಥವಾ ಉದ್ಧಟತನದ ಸರಪಳಿಗಳನ್ನು ಹಾಗೇ ಭದ್ರಪಡಿಸಲಾಗಿದೆ.',
  '⚠️ KYC REQUIRED TO CONFIRM LOADING':
    '⚠️ KYC ಲೋಡ್ ಮಾಡುವುದನ್ನು ದೃಢೀಕರಿಸಲು ಅಗತ್ಯವಿದೆ',
  'Your driver KYC is under review. Loading completion milestones cannot be recorded until identity documents are approved.':
    'ನಿಮ್ಮ ಚಾಲಕ KYC ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ. ಗುರುತಿನ ದಾಖಲೆಗಳನ್ನು ಅನುಮೋದಿಸುವವರೆಗೆ ಲೋಡ್ ಪೂರ್ಣಗೊಳಿಸುವಿಕೆಯ ಮೈಲಿಗಲ್ಲುಗಳನ್ನು ದಾಖಲಿಸಲಾಗುವುದಿಲ್ಲ.',
  '. Only the designated driver can verify cargo quantities.':
    '. ಗೊತ್ತುಪಡಿಸಿದ ಚಾಲಕ ಮಾತ್ರ ಸರಕು ಪ್ರಮಾಣವನ್ನು ಪರಿಶೀಲಿಸಬಹುದು.',
  'TRIP DEPARTURE CONFIRMED': 'ಟ್ರಿಪ್ ನಿರ್ಗಮನವನ್ನು ದೃಢೀಕರಿಸಲಾಗಿದೆ',
  'Trip start is confirmed by the server. Measurements and any pending variance retain their separate review state.':
    'ಟ್ರಿಪ್ ಪ್ರಾರಂಭವನ್ನು ಸರ್ವರ್ ದೃಢೀಕರಿಸಿದೆ. ಮಾಪನಗಳು ಮತ್ತು ಯಾವುದೇ ಬಾಕಿ ಉಳಿದಿರುವ ವ್ಯತ್ಯಾಸಗಳು ತಮ್ಮ ಪ್ರತ್ಯೇಕ ವಿಮರ್ಶೆ ಸ್ಥಿತಿಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ.',
  'VIEW ACTIVE TRIP TRACKING & MAP →': 'ಸಕ್ರಿಯ ಟ್ರಿಪ್ ಟ್ರ್ಯಾಕಿಂಗ್ ಮತ್ತು ನಕ್ಷೆಯನ್ನು ವೀಕ್ಷಿಸಿ →',
  'This consignment’s load is recorded on the server. Contact Fleet for a correction; departure does not approve a pending variance.':
    'ಈ ರವಾನೆಯ ಲೋಡ್ ಅನ್ನು ಸರ್ವರ್‌ನಲ್ಲಿ ದಾಖಲಿಸಲಾಗಿದೆ. ತಿದ್ದುಪಡಿಗಾಗಿ ಫ್ಲೀಟ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ; ನಿರ್ಗಮನವು ಬಾಕಿ ಉಳಿದಿರುವ ವ್ಯತ್ಯಾಸವನ್ನು ಅನುಮೋದಿಸುವುದಿಲ್ಲ.',
  'REFRESH RECORDED LOAD': 'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಲೋಡ್ ಅನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'BACK TO POOLED STOPS →': 'ಪೂಲ್ಡ್ ಸ್ಟಾಪ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ →',
  'REQUEST DEPARTURE →': 'ನಿರ್ಗಮನಕ್ಕೆ ವಿನಂತಿ →',
  'RECORD MEASURED LOAD →': 'ರೆಕಾರ್ಡ್ ಅಳತೆಯ ಲೋಡ್ →',
  'No trip found for delivery summary.':
    'ವಿತರಣಾ ಸಾರಾಂಶಕ್ಕಾಗಿ ಯಾವುದೇ ಪ್ರವಾಸ ಕಂಡುಬಂದಿಲ್ಲ.',
  'Delivery Summary': 'ವಿತರಣಾ ಸಾರಾಂಶ',
  'Compiling delivery summary audit...':
    'ವಿತರಣಾ ಸಾರಾಂಶ ಆಡಿಟ್ ಅನ್ನು ಕಂಪೈಲ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Delivery summary data unavailable.': 'ವಿತರಣಾ ಸಾರಾಂಶ ಡೇಟಾ ಲಭ್ಯವಿಲ್ಲ.',
  'LOCALLY COMPLETED (PENDING SERVER ACKNOWLEDGEMENT)':
    'ಸ್ಥಳೀಯವಾಗಿ ಪೂರ್ಣಗೊಂಡಿದೆ (ಬಾಕಿ ಉಳಿದಿರುವ ಸರ್ವರ್ ಮಾನ್ಯತೆ)',
  'All delivery milestones, checklist records, scale quantities, and photo proofs are safely recorded in local storage. Official delivery certificate will synchronize once network is connected.':
    'ಎಲ್ಲಾ ವಿತರಣಾ ಮೈಲಿಗಲ್ಲುಗಳು, ಪರಿಶೀಲನಾಪಟ್ಟಿ ದಾಖಲೆಗಳು, ಪ್ರಮಾಣದ ಪ್ರಮಾಣಗಳು ಮತ್ತು ಫೋಟೋ ಪುರಾವೆಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಸ್ಥಳೀಯ ಸಂಗ್ರಹಣೆಯಲ್ಲಿ ದಾಖಲಿಸಲಾಗಿದೆ. ನೆಟ್‌ವರ್ಕ್ ಸಂಪರ್ಕಗೊಂಡ ನಂತರ ಅಧಿಕೃತ ವಿತರಣಾ ಪ್ರಮಾಣಪತ್ರ ಸಿಂಕ್ರೊನೈಸ್ ಆಗುತ್ತದೆ.',
  'COMPLETED CORRIDOR': 'ಪೂರ್ಣಗೊಂಡ ಕಾರಿಡಾರ್',
  'RECONCILED WEIGHT': 'ಹೊಂದಾಣಿಕೆಯ ತೂಕ',
  'Cargo Handover Metrics': 'ಕಾರ್ಗೋ ಹಸ್ತಾಂತರದ ಮೆಟ್ರಿಕ್ಸ್',
  'ORIGIN LOADED': 'ಮೂಲವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಿದೆ',
  'DOCK DELIVERED': 'ಡಾಕ್ ವಿತರಿಸಲಾಗಿದೆ',
  'RECEIVER VARIANCE REMARK:': 'ಸ್ವೀಕರಿಸುವವರ ವ್ಯತ್ಯಾಸದ ಟಿಪ್ಪಣಿ:',
  'INSPECTION AUDIT': 'ತಪಾಸಣೆ ಆಡಿಟ್',
  'Operational Checklist Status': 'ಕಾರ್ಯಾಚರಣಾ ಪರಿಶೀಲನಾಪಟ್ಟಿ ಸ್ಥಿತಿ',
  '{value0}/{value1} VERIFIED': '{value0}/{value1} ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'Delivery Dock Checklist': 'ಡೆಲಿವರಿ ಡಾಕ್ ಪರಿಶೀಲನಾಪಟ್ಟಿ',
  'Archived Photo Assets ({value0})': 'ಆರ್ಕೈವ್ ಮಾಡಿದ ಫೋಟೋ ಸ್ವತ್ತುಗಳು ({value0})',
  'No photo assets archived for this trip.':
    'ಈ ಪ್ರವಾಸಕ್ಕಾಗಿ ಯಾವುದೇ ಫೋಟೋ ಸ್ವತ್ತುಗಳನ್ನು ಆರ್ಕೈವ್ ಮಾಡಲಾಗಿಲ್ಲ.',
  'LOCAL ASSET': 'ಸ್ಥಳೀಯ ಆಸ್ತಿ',
  CHRONOLOGY: 'ಕಾಲಗಣನೆ',
  'Milestone Audit Trail': 'ಮೈಲಿಗಲ್ಲು ಆಡಿಟ್ ಟ್ರಯಲ್',
  'RETURN TO HOME DASHBOARD →': 'ಮುಖಪುಟ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹಿಂತಿರುಗಿ →',
  'Account unavailable': 'ಖಾತೆ ಲಭ್ಯವಿಲ್ಲ',
  'Could not restore your Driver profile':
    'ನಿಮ್ಮ ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಮರುಸ್ಥಾಪಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  'Contact your fleet operator about this account.':
    'ಈ ಖಾತೆಯ ಕುರಿತು ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'Check your connection and retry.': 'ನಿಮ್ಮ ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Return to Driver sign-in': 'ಚಾಲಕ ಸೈನ್-ಇನ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  'Please enter a valid email address (e.g. driver@logistics.in)':
    'ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ (ಉದಾ. driver@logistics.in)',
  'Please enter a valid email address': 'ದಯವಿಟ್ಟು ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ',
  'Please enter the full 6-digit verification code.':
    'ದಯವಿಟ್ಟು ಪೂರ್ಣ 6-ಅಂಕಿಯ ಪರಿಶೀಲನೆ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸಿ.',
  'Verification failed. Please check connection.':
    'ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಸಂಪರ್ಕವನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Driver Sign-In': 'ಚಾಲಕ ಸೈನ್-ಇನ್',
  'Welcome to {value0}': '{value0} ಗೆ ಸುಸ್ವಾಗತ',
  'Enter your registered email address to log in to your in-cab freight console.':
    'ನಿಮ್ಮ ಇನ್-ಕ್ಯಾಬ್ ಸರಕು ಸಾಗಣೆ ಕನ್ಸೋಲ್‌ಗೆ ಲಾಗ್ ಇನ್ ಮಾಡಲು ನಿಮ್ಮ ನೋಂದಾಯಿತ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.',
  'Login Credentials': 'ಲಾಗಿನ್ ರುಜುವಾತುಗಳು',
  'Registered Email Address': 'ನೋಂದಾಯಿತ ಇಮೇಲ್ ವಿಳಾಸ',
  'driver@example.com': 'driver@example.com',
  '✓ Valid email format': '✓ ಮಾನ್ಯ ಇಮೇಲ್ ಫಾರ್ಮ್ಯಾಟ್',
  'Enter your registered work email': 'ನಿಮ್ಮ ನೋಂದಾಯಿತ ಕೆಲಸದ ಇಮೇಲ್ ಅನ್ನು ನಮೂದಿಸಿ',
  '− Hide Activation Code': '- ಸಕ್ರಿಯಗೊಳಿಸುವ ಕೋಡ್ ಅನ್ನು ಮರೆಮಾಡಿ',
  '+ First-time login? Enter Fleet Activation Code':
    '+ ಮೊದಲ ಬಾರಿ ಲಾಗಿನ್? ಫ್ಲೀಟ್ ಸಕ್ರಿಯಗೊಳಿಸುವ ಕೋಡ್ ನಮೂದಿಸಿ',
  'Fleet Activation Code (32-character Hex)':
    'ಫ್ಲೀಟ್ ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ ಕೋಡ್ (32-ಅಕ್ಷರ ಹೆಕ್ಸ್)',
  'e.g. 4F8A9B2C1D0E3F4A5B6C7D8E9F0A1B2C':
    'ಉದಾ. 4F8A9B2C1D0E3F4A5B6C7D8E9F0A1B2C',
  '⚠️ Incomplete code: {value0}/32 hex characters':
    '⚠️ ಅಪೂರ್ಣ ಕೋಡ್: {value0}/32 ಹೆಕ್ಸ್ ಅಕ್ಷರಗಳು',
  '✓ Valid 32-character activation code': '✓ ಮಾನ್ಯವಾದ 32-ಅಕ್ಷರ ಸಕ್ರಿಯಗೊಳಿಸುವ ಕೋಡ್',
  'Provided by your fleet operator for initial mobile app binding':
    'ಆರಂಭಿಕ ಮೊಬೈಲ್ ಅಪ್ಲಿಕೇಶನ್ ಬೈಂಡಿಂಗ್‌ಗಾಗಿ ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್‌ನಿಂದ ಒದಗಿಸಲಾಗಿದೆ',
  'ACCESS NOT AUTHORIZED': 'ಪ್ರವೇಶವನ್ನು ಅಧಿಕೃತಗೊಳಿಸಲಾಗಿಲ್ಲ',
  'REQUEST VERIFICATION CODE →': 'ವಿನಂತಿ ಪರಿಶೀಲನೆ ಕೋಡ್ →',
  'Enter Verification Code': 'ಪರಿಶೀಲನೆ ಕೋಡ್ ನಮೂದಿಸಿ',
  'Code sent to {value0}': 'ಕೋಡ್ ಅನ್ನು {value0} ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ',
  'Check your email inbox for the 6-digit code.':
    '6-ಅಂಕಿಯ ಕೋಡ್‌ಗಾಗಿ ನಿಮ್ಮ ಇಮೇಲ್ ಇನ್‌ಬಾಕ್ಸ್ ಅನ್ನು ಪರಿಶೀಲಿಸಿ.',
  Change: 'ಬದಲಾವಣೆ',
  'Resend in {value0}s': '{value0}s ನಲ್ಲಿ ಮರುಕಳುಹಿಸಿ',
  'Resend ready': 'ಮರುಕಳುಹಿಸಲು ಸಿದ್ಧವಾಗಿದೆ',
  'VERIFY & SIGN IN →': 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸೈನ್ ಇನ್ ಮಾಡಿ →',
  'Resend Code ({value0}s)': 'ಕೋಡ್ ಅನ್ನು ಮರುಕಳುಹಿಸಿ ({value0}s)',
  'Resend Verification Code ↺': 'ಪರಿಶೀಲನೆ ಕೋಡ್ ↺ ಮರುಕಳುಹಿಸಿ',
  'Route Not Found (404)': 'ಮಾರ್ಗ ಕಂಡುಬಂದಿಲ್ಲ (404)',
  'Highway Navigation Fallback': 'ಹೆದ್ದಾರಿ ನ್ಯಾವಿಗೇಷನ್ ಫಾಲ್ಬ್ಯಾಕ್',
  UNMATCHED: 'ಸರಿಸಾಟಿಯಿಲ್ಲದ',
  'INVALID ROUTE CORRIDOR': 'ಅಮಾನ್ಯವಾದ ಮಾರ್ಗ ಕಾರಿಡಾರ್',
  'This Screen Does Not Exist': 'ಈ ಪರದೆಯು ಅಸ್ತಿತ್ವದಲ್ಲಿಲ್ಲ',
  'The requested corridor navigation link could not be resolved in the {value0} application shell.':
    'ವಿನಂತಿಸಿದ ಕಾರಿಡಾರ್ ನ್ಯಾವಿಗೇಶನ್ ಲಿಂಕ್ ಅನ್ನು {value0} ಅಪ್ಲಿಕೇಶನ್ ಶೆಲ್‌ನಲ್ಲಿ ಪರಿಹರಿಸಲಾಗಲಿಲ್ಲ.',
  'RECOVERY ACTION': 'ಚೇತರಿಕೆ ಕ್ರಮ',
  'Return to Active Cabin': 'ಸಕ್ರಿಯ ಕ್ಯಾಬಿನ್‌ಗೆ ಹಿಂತಿರುಗಿ',
  'Safely navigate back to the authenticated driver home dashboard or review registered corridor routes.':
    'ದೃಢೀಕರಿಸಿದ ಡ್ರೈವರ್ ಹೋಮ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಸುರಕ್ಷಿತವಾಗಿ ನ್ಯಾವಿಗೇಟ್ ಮಾಡಿ ಅಥವಾ ನೋಂದಾಯಿತ ಕಾರಿಡಾರ್ ಮಾರ್ಗಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Freight In-Cab Terminal': 'ಸರಕು ಸಾಗಣೆ ಇನ್-ಕ್ಯಾಬ್ ಟರ್ಮಿನಲ್',
  'Connecting to in-cab console...': 'ಇನ್-ಕ್ಯಾಬ್ ಕನ್ಸೋಲ್‌ಗೆ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ...',
  'SAFETY NOTICE': 'ಸುರಕ್ಷತಾ ಸೂಚನೆ',
  'Account Suspended by Fleet Operations':
    'ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳಿಂದ ಖಾತೆಯನ್ನು ಅಮಾನತುಗೊಳಿಸಲಾಗಿದೆ',
  'Driver account for': 'ಚಾಲಕ ಖಾತೆ',
  'is currently flagged as': 'ಎಂದು ಪ್ರಸ್ತುತ ಫ್ಲ್ಯಾಗ್ ಮಾಡಲಾಗಿದೆ',
  'fleet operations': 'ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳು',
  '. Active corridor trips are restricted.':
    '. ಸಕ್ರಿಯ ಕಾರಿಡಾರ್ ಪ್ರವಾಸಗಳನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ.',
  'Contact your Fleet operator to review enrollment and account access.':
    'ನೋಂದಣಿ ಮತ್ತು ಖಾತೆಯ ಪ್ರವೇಶವನ್ನು ಪರಿಶೀಲಿಸಲು ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'SIGN OUT SESSION': 'ಸೆಷನ್‌ನಿಂದ ಸೈನ್ ಔಟ್ ಮಾಡಿ',
  'Initialization Failed': 'ಪ್ರಾರಂಭಿಸುವಿಕೆ ವಿಫಲವಾಗಿದೆ',
  'Unable to access local driver credentials. Please retry or continue to sign in.':
    'ಸ್ಥಳೀಯ ಚಾಲಕ ರುಜುವಾತುಗಳನ್ನು ಪ್ರವೇಶಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಸೈನ್ ಇನ್ ಮಾಡಲು ಮುಂದುವರಿಯಿರಿ.',
  'RETRY INITIALIZATION': 'ಪ್ರಾರಂಭವನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ',
  'CONTINUE TO DRIVER SIGN-IN →': 'ಚಾಲಕ ಸೈನ್-ಇನ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ →',
  'CODE: {value0}': 'ಕೋಡ್: {value0}',
  'Offline Mode Active': 'ಆಫ್‌ಲೈನ್ ಮೋಡ್ ಸಕ್ರಿಯವಾಗಿದೆ',
  '{value0} consignment {value1}  pending sync':
    '{value0} ರವಾನೆ {value1} ಸಿಂಕ್ ಬಾಕಿಯಿದೆ',
  'RETRY ↻': 'ಮರುಪ್ರಯತ್ನಿಸಿ ↻',
  'ERR_CODE: {value0}': 'ERR_CODE: {value0}',
  'Close dialog': 'ಸಂವಾದವನ್ನು ಮುಚ್ಚಿ',
  'Recommended Recovery Action:': 'ಶಿಫಾರಸು ಮಾಡಲಾದ ಮರುಪಡೆಯುವಿಕೆ ಕ್ರಮ:',
  'Go back': 'ಹಿಂತಿರುಗಿ',
  'Item counts · {value0}': 'ಐಟಂ ಎಣಿಕೆಗಳು · {value0}',
  'Enter each actual quantity in its displayed unit, including zero. Up to 4 decimal places. Planned and loaded counts are reference values, not entered measurements.':
    'ಶೂನ್ಯವನ್ನು ಒಳಗೊಂಡಂತೆ ಅದರ ಪ್ರದರ್ಶಿತ ಘಟಕದಲ್ಲಿ ಪ್ರತಿ ನೈಜ ಪ್ರಮಾಣವನ್ನು ನಮೂದಿಸಿ. 4 ದಶಮಾಂಶ ಸ್ಥಾನಗಳವರೆಗೆ. ಯೋಜಿತ ಮತ್ತು ಲೋಡ್ ಮಾಡಲಾದ ಎಣಿಕೆಗಳು ಉಲ್ಲೇಖ ಮೌಲ್ಯಗಳಾಗಿವೆ, ಅಳತೆಗಳನ್ನು ನಮೂದಿಸಿಲ್ಲ.',
  Ordered: 'ಆದೇಶಿಸಿದರು',
  'Actual {value0} ({value1})': 'ನಿಜವಾದ {value0} ({value1})',
  'Enter actual quantity': 'ನಿಜವಾದ ಪ್ರಮಾಣವನ್ನು ನಮೂದಿಸಿ',
  'Discrepancy explanation (optional)': 'ವ್ಯತ್ಯಾಸ ವಿವರಣೆ (ಐಚ್ಛಿಕ)',
  'Discrepancy explanation': 'ವ್ಯತ್ಯಾಸದ ವಿವರಣೆ',
  'Explain any count or weight discrepancy':
    'ಯಾವುದೇ ಎಣಿಕೆ ಅಥವಾ ತೂಕದ ವ್ಯತ್ಯಾಸವನ್ನು ವಿವರಿಸಿ',
  'Saved counts are locked. Use Correct saved delivery measurements above to fix a typing mistake.':
    'ಉಳಿಸಿದ ಎಣಿಕೆಗಳನ್ನು ಲಾಕ್ ಮಾಡಲಾಗಿದೆ. ಟೈಪಿಂಗ್ ತಪ್ಪನ್ನು ಸರಿಪಡಿಸಲು ಮೇಲಿನ ಸರಿಯಾದ ಉಳಿಸಿದ ವಿತರಣಾ ಅಳತೆಗಳನ್ನು ಬಳಸಿ.',
  'Recorded counts and explanations cannot be edited here. Contact Fleet for a correction.':
    'ದಾಖಲಾದ ಎಣಿಕೆಗಳು ಮತ್ತು ವಿವರಣೆಗಳನ್ನು ಇಲ್ಲಿ ಸಂಪಾದಿಸಲಾಗುವುದಿಲ್ಲ. ತಿದ್ದುಪಡಿಗಾಗಿ ಫ್ಲೀಟ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'An explanation is saved with the measurement only after server confirmation.':
    'ಸರ್ವರ್ ದೃಢೀಕರಣದ ನಂತರ ಮಾತ್ರ ವಿವರಣೆಯನ್ನು ಮಾಪನದೊಂದಿಗೆ ಉಳಿಸಲಾಗುತ್ತದೆ.',
  'Backend road route · not truck-certified':
    'ಬ್ಯಾಕೆಂಡ್ ರಸ್ತೆ ಮಾರ್ಗ · ಟ್ರಕ್ ಪ್ರಮಾಣೀಕರಿಸಲಾಗಿಲ್ಲ',
  'Road geometry unavailable · no route drawn':
    'ರಸ್ತೆ ಜ್ಯಾಮಿತಿ ಲಭ್ಯವಿಲ್ಲ · ಯಾವುದೇ ಮಾರ್ಗವನ್ನು ಎಳೆಯಲಾಗಿಲ್ಲ',
  'Last GPS fix: {value0} · {value1}': 'ಕೊನೆಯ GPS ಫಿಕ್ಸ್: {value0} · {value1}',
  'GPS unavailable · truck position unknown': 'GPS ಲಭ್ಯವಿಲ್ಲ · ಟ್ರಕ್ ಸ್ಥಾನ ತಿಳಿದಿಲ್ಲ',
  'Map unavailable. Stop details remain available.':
    'ನಕ್ಷೆ ಲಭ್ಯವಿಲ್ಲ. ನಿಲುಗಡೆ ವಿವರಗಳು ಲಭ್ಯವಿವೆ.',
  'Retry map': 'ನಕ್ಷೆಯನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ',
  'Backend road route': 'ಬ್ಯಾಕೆಂಡ್ ರಸ್ತೆ ಮಾರ್ಗ',
  'Refreshing GPS…': 'GPS ಅನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Refresh GPS': 'ಜಿಪಿಎಸ್ ಅನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'Map tiles require connectivity. No offline tile download is provided.':
    'ನಕ್ಷೆಯ ಅಂಚುಗಳಿಗೆ ಸಂಪರ್ಕದ ಅಗತ್ಯವಿದೆ. ಯಾವುದೇ ಆಫ್‌ಲೈನ್ ಟೈಲ್ ಡೌನ್‌ಲೋಡ್ ಅನ್ನು ಒದಗಿಸಲಾಗಿಲ್ಲ.',
  'Name not provided': 'ಹೆಸರನ್ನು ಒದಗಿಸಿಲ್ಲ',
  'Contact unavailable': 'ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ',
  'Shipment snapshot ·  {value0}': 'ಶಿಪ್‌ಮೆಂಟ್ ಸ್ನ್ಯಾಪ್‌ಶಾಟ್ · {value0}',
  'Call {value0} {value1}': '{value0} {value1} ಗೆ ಕರೆ ಮಾಡಿ',
  'Open dialer': 'ಡಯಲರ್ ತೆರೆಯಿರಿ',
  'Select the shipment, refresh its details or contact your fleet operator for the correct number.':
    'ಸಾಗಣೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ, ಅದರ ವಿವರಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ ಅಥವಾ ಸರಿಯಾದ ಸಂಖ್ಯೆಗಾಗಿ ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  'Shipment {value0}': 'ಸಾಗಣೆ {value0}',
  'CONNECTED INCIDENT HISTORY': 'ಸಂಪರ್ಕಿತ ಘಟನೆಯ ಇತಿಹಾಸ',
  'Trip Incident Reports': 'ಪ್ರವಾಸದ ಘಟನೆ ವರದಿಗಳು',
  'Loading incident history...': 'ಘಟನೆಯ ಇತಿಹಾಸವನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
  'Could Not Load Incidents': 'ಘಟನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  'RETRY INCIDENT HISTORY': 'ಘಟನೆಯ ಇತಿಹಾಸವನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ',
  'No Incidents Reported': 'ಯಾವುದೇ ಘಟನೆಗಳು ವರದಿಯಾಗಿಲ್ಲ',
  'No road, cargo, or breakdown incidents have been filed for this trip.':
    'ಈ ಪ್ರವಾಸಕ್ಕಾಗಿ ಯಾವುದೇ ರಸ್ತೆ, ಸರಕು ಅಥವಾ ಸ್ಥಗಿತದ ಘಟನೆಗಳನ್ನು ದಾಖಲಿಸಲಾಗಿಲ್ಲ.',
  'Shipment location context': 'ರವಾನೆ ಸ್ಥಳದ ಸಂದರ್ಭ',
  'Booked journey:  {value0} →  {value1}':
    'ಬುಕ್ ಮಾಡಿದ ಪ್ರಯಾಣ: {value0} → {value1}',
  'Last GPS observation: {value0}, {value1} · {value2} · {value3}':
    'ಕೊನೆಯ GPS ವೀಕ್ಷಣೆ: {value0}, {value1} · {value2} · {value3}',
  'GPS unavailable. Booked addresses are not the current device location.':
    'GPS ಲಭ್ಯವಿಲ್ಲ. ಬುಕ್ ಮಾಡಿದ ವಿಳಾಸಗಳು ಪ್ರಸ್ತುತ ಸಾಧನದ ಸ್ಥಳವಲ್ಲ.',
  'Gross weight in kilograms': 'ಕಿಲೋಗ್ರಾಂಗಳಲ್ಲಿ ಒಟ್ಟು ತೂಕ',
  'Gross kg (optional)': 'ಒಟ್ಟು ಕೆಜಿ (ಐಚ್ಛಿಕ)',
  'Tare weight in kilograms': 'ಕಿಲೋಗ್ರಾಂಗಳಲ್ಲಿ ಟೇರ್ ತೂಕ',
  'Tare kg (optional)': 'ತಾರೆ ಕೆಜಿ (ಐಚ್ಛಿಕ)',
  'Tolerance is classified by the server against the accepted policy. Above/unconfigured results need review; pending offline writes are not approved measurements.':
    'ಸಹಿಷ್ಣುತೆಯನ್ನು ಸ್ವೀಕರಿಸಿದ ನೀತಿಯ ವಿರುದ್ಧ ಸರ್ವರ್ ವರ್ಗೀಕರಿಸಲಾಗಿದೆ. ಮೇಲಿನ/ಕಾನ್ಫಿಗರ್ ಮಾಡದ ಫಲಿತಾಂಶಗಳಿಗೆ ಪರಿಶೀಲನೆಯ ಅಗತ್ಯವಿದೆ; ಬಾಕಿ ಉಳಿದಿರುವ ಆಫ್‌ಲೈನ್ ಬರಹಗಳು ಅನುಮೋದಿತ ಅಳತೆಗಳಲ್ಲ.',
  '{value0} digit {value1} of {value2}': '{value2} ನ {value0} ಅಂಕಿಯ {value1}',
  'Digit 1 of {value0}': '{value0} ನ ಅಂಕೆ 1',
  'Decrease {value0}': '{value0} ಕಡಿಮೆ ಮಾಡಿ',
  'Increase {value0}': 'ಹೆಚ್ಚಿಸಿ {value0}',
  'Clear input': 'ಇನ್ಪುಟ್ ಅನ್ನು ತೆರವುಗೊಳಿಸಿ',
  'Cargo Bed Cleanliness & Debris Check': 'ಕಾರ್ಗೋ ಬೆಡ್ ಕ್ಲೀನ್ಲಿನೆಸ್ & ಡೆಬ್ರಿಸ್ ಚೆಕ್',
  'Inspect trailer bed. Confirm surface is swept, dry, and free of oil, chemical residue, or sharp protrusions.':
    'ಟ್ರೈಲರ್ ಹಾಸಿಗೆಯನ್ನು ಪರೀಕ್ಷಿಸಿ. ಮೇಲ್ಮೈಯನ್ನು ಒರೆಸಲಾಗಿದೆ, ಒಣಗಿಸಲಾಗಿದೆ ಮತ್ತು ತೈಲ, ರಾಸಾಯನಿಕ ಶೇಷಗಳು ಅಥವಾ ಚೂಪಾದ ಮುಂಚಾಚಿರುವಿಕೆಗಳಿಂದ ಮುಕ್ತವಾಗಿದೆ ಎಂದು ಖಚಿತಪಡಿಸಿ.',
  'Tarpaulin & Weatherproofing Seal': 'ಟಾರ್ಪೌಲಿನ್ ಮತ್ತು ಹವಾಮಾನ ನಿರೋಧಕ ಸೀಲ್',
  'Verify heavy-duty all-weather tarpaulin cover is intact, properly tensioned with cords, and free of tears.':
    'ಹೆವಿ ಡ್ಯೂಟಿ ಆಲ್-ವೆದರ್ ಟಾರ್ಪಾಲಿನ್ ಕವರ್ ಅಖಂಡವಾಗಿದೆ, ಹಗ್ಗಗಳಿಂದ ಸರಿಯಾಗಿ ಟೆನ್ಷನ್ ಮಾಡಲಾಗಿದೆ ಮತ್ತು ಕಣ್ಣೀರು ಮುಕ್ತವಾಗಿದೆ ಎಂದು ಪರಿಶೀಲಿಸಿ.',
  'Lashing Straps & Tension Chains': 'ಲಾಶಿಂಗ್ ಸ್ಟ್ರಾಪ್‌ಗಳು ಮತ್ತು ಟೆನ್ಶನ್ ಚೈನ್‌ಗಳು',
  'Check minimum 4 heavy-duty ratchet tie-downs or certified high-tension chains are serviceable in cab/chassis.':
    'ಕ್ಯಾಬ್/ಚಾಸಿಸ್‌ನಲ್ಲಿ ಕನಿಷ್ಠ 4 ಹೆವಿ-ಡ್ಯೂಟಿ ರಾಟ್‌ಚೆಟ್ ಟೈ-ಡೌನ್‌ಗಳು ಅಥವಾ ಪ್ರಮಾಣೀಕೃತ ಹೈ-ಟೆನ್ಷನ್ ಚೈನ್‌ಗಳು ಸೇವೆಗೆ ಅರ್ಹವಾಗಿವೆ ಎಂಬುದನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Weighbridge Tare Scale Readiness': 'ವೇಬ್ರಿಡ್ಜ್ ಟೇರ್ ಸ್ಕೇಲ್ ರೆಡಿನೆಸ್',
  'Confirm unladen vehicle tare weight recorded at checkpost scale before entering active loading bay.':
    'ಸಕ್ರಿಯ ಲೋಡಿಂಗ್ ಬೇಗೆ ಪ್ರವೇಶಿಸುವ ಮೊದಲು ಚೆಕ್‌ಪೋಸ್ಟ್ ಸ್ಕೇಲ್‌ನಲ್ಲಿ ದಾಖಲಾದ ಅನ್‌ಲ್ಯಾಡೆನ್ ವೆಹಿಕಲ್ ಟೇರ್ ತೂಕವನ್ನು ದೃಢೀಕರಿಸಿ.',
  'Container Gate Latches & Mechanical Pins':
    'ಕಂಟೈನರ್ ಗೇಟ್ ಲ್ಯಾಚ್‌ಗಳು ಮತ್ತು ಮೆಕ್ಯಾನಿಕಲ್ ಪಿನ್‌ಗಳು',
  'Check rear cargo doors, side drop-gates, and locking cotter pins are mechanically sound.':
    'ಹಿಂಭಾಗದ ಸರಕು ಬಾಗಿಲುಗಳು, ಸೈಡ್ ಡ್ರಾಪ್-ಗೇಟ್‌ಗಳು ಮತ್ತು ಲಾಕ್ ಮಾಡುವ ಕಾಟರ್ ಪಿನ್‌ಗಳು ಯಾಂತ್ರಿಕವಾಗಿ ಧ್ವನಿಸುತ್ತದೆ ಎಂದು ಪರಿಶೀಲಿಸಿ.',
  'Container & Security Seal Integrity': 'ಕಂಟೈನರ್ ಮತ್ತು ಭದ್ರತಾ ಸೀಲ್ ಸಮಗ್ರತೆ',
  'Verify tamper-evident bolt seal or padlock is intact before trailer doors are unlatched.':
    'ಟ್ರೇಲರ್ ಬಾಗಿಲುಗಳನ್ನು ಬಿಚ್ಚುವ ಮೊದಲು ಟ್ಯಾಂಪರ್-ಸ್ಪಷ್ಟವಾದ ಬೋಲ್ಟ್ ಸೀಲ್ ಅಥವಾ ಪ್ಯಾಡ್‌ಲಾಕ್ ಹಾಗೇ ಇದೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.',
  'Cargo Packaging & Moisture Inspection': 'ಕಾರ್ಗೋ ಪ್ಯಾಕೇಜಿಂಗ್ ಮತ್ತು ತೇವಾಂಶ ತಪಾಸಣೆ',
  'Inspect cartons, coils, or sacks for transit shifting, moisture ingress, or strap abrasion.':
    'ಟ್ರಾನ್ಸಿಟ್ ಶಿಫ್ಟಿಂಗ್, ತೇವಾಂಶದ ಒಳಹರಿವು ಅಥವಾ ಪಟ್ಟಿಯ ಸವೆತಕ್ಕಾಗಿ ಪೆಟ್ಟಿಗೆಗಳು, ಸುರುಳಿಗಳು ಅಥವಾ ಚೀಲಗಳನ್ನು ಪರೀಕ್ಷಿಸಿ.',
  'Physical Delivery Challan & LR Verification': 'ಫಿಸಿಕಲ್ ಡೆಲಿವರಿ ಚಲನ್ ಮತ್ತು LR ಪರಿಶೀಲನೆ',
  'Present consignee copy of Lorry Receipt (LR) and delivery invoice to the dock receiving incharge.':
    'ಲಾರಿ ರಶೀದಿಯ (LR) ರವಾನೆದಾರರ ಪ್ರತಿಯನ್ನು ಮತ್ತು ಡೆಲಿವರಿ ಇನ್‌ವಾಯ್ಸ್ ಸ್ವೀಕರಿಸುವ ಡಾಕ್‌ಗೆ ಪ್ರಸ್ತುತಪಡಿಸಿ.',
  'Complete Bay Offloading & Clearance': 'ಸಂಪೂರ್ಣ ಬೇ ಆಫ್‌ಲೋಡಿಂಗ್ ಮತ್ತು ಕ್ಲಿಯರೆನ್ಸ್',
  'Confirm all freight items are safely offloaded into consignee warehouse and bay is clear.':
    'ಎಲ್ಲಾ ಸರಕು ಸಾಗಣೆ ವಸ್ತುಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ರವಾನೆದಾರರ ಗೋದಾಮಿನಲ್ಲಿ ಲೋಡ್ ಮಾಡಲಾಗಿದೆ ಮತ್ತು ಕೊಲ್ಲಿ ಸ್ಪಷ್ಟವಾಗಿದೆ ಎಂದು ಖಚಿತಪಡಿಸಿ.',
  'Destination Weighbridge Tare Receipt': 'ಗಮ್ಯಸ್ಥಾನ ತೂಕದ ತರೆ ರಸೀದಿ',
  'Record empty trailer tare weight at consignee terminal scale (optional if platform scale used).':
    'ಕನ್ಸೈನಿ ಟರ್ಮಿನಲ್ ಸ್ಕೇಲ್‌ನಲ್ಲಿ ಖಾಲಿ ಟ್ರೈಲರ್ ಟೇರ್ ತೂಕವನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ (ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಸ್ಕೇಲ್ ಬಳಸಿದರೆ ಐಚ್ಛಿಕ).',
  'Corridor Highway GPS & Tracking': 'ಕಾರಿಡಾರ್ ಹೈವೇ GPS & ಟ್ರ್ಯಾಕಿಂಗ್',
  'Captures authentic highway telematics and arrival milestones at terminal checkposts.':
    'ಟರ್ಮಿನಲ್ ಚೆಕ್‌ಪೋಸ್ಟ್‌ಗಳಲ್ಲಿ ಅಧಿಕೃತ ಹೆದ್ದಾರಿ ಟೆಲಿಮ್ಯಾಟಿಕ್ಸ್ ಮತ್ತು ಆಗಮನದ ಮೈಲಿಗಲ್ಲುಗಳನ್ನು ಸೆರೆಹಿಡಿಯುತ್ತದೆ.',
  'Camera Proof & Weighbridge Capture': 'ಕ್ಯಾಮರಾ ಪ್ರೂಫ್ ಮತ್ತು ತೂಕದ ಕ್ಯಾಪ್ಚರ್',
  'Allows in-cab photo capture of physical tare slips, bolt seal tags, and cargo damage.':
    'ಫಿಸಿಕಲ್ ಟೇರ್ ಸ್ಲಿಪ್‌ಗಳು, ಬೋಲ್ಟ್ ಸೀಲ್ ಟ್ಯಾಗ್‌ಗಳು ಮತ್ತು ಕಾರ್ಗೋ ಹಾನಿಯ ಇನ್-ಕ್ಯಾಬ್ ಫೋಟೋ ಕ್ಯಾಪ್ಚರ್ ಅನ್ನು ಅನುಮತಿಸುತ್ತದೆ.',
  'Disputes and weighbridge tare validation require photographic documentation directly from the trailer.':
    'ವಿವಾದಗಳು ಮತ್ತು ವೇಬ್ರಿಡ್ಜ್ ಟೇರ್ ಊರ್ಜಿತಗೊಳಿಸುವಿಕೆಗೆ ನೇರವಾಗಿ ಟ್ರೇಲರ್‌ನಿಂದ ಛಾಯಾಗ್ರಹಣದ ದಾಖಲಾತಿ ಅಗತ್ಯವಿರುತ್ತದೆ.',
  'Photo Library & Document Storage': 'ಫೋಟೋ ಲೈಬ್ರರಿ ಮತ್ತು ಡಾಕ್ಯುಮೆಂಟ್ ಸಂಗ್ರಹಣೆ',
  'Permits selecting previously saved invoice scans and gate pass receipts from device storage.':
    'ಸಾಧನ ಸಂಗ್ರಹಣೆಯಿಂದ ಹಿಂದೆ ಉಳಿಸಿದ ಇನ್‌ವಾಯ್ಸ್ ಸ್ಕ್ಯಾನ್‌ಗಳು ಮತ್ತು ಗೇಟ್ ಪಾಸ್ ರಸೀದಿಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ಅನುಮತಿ ನೀಡುತ್ತದೆ.',
  'Enables attaching pre-saved transit documentation to incident reports and dispute dossiers.':
    'ಘಟನೆ ವರದಿಗಳು ಮತ್ತು ವಿವಾದ ದಸ್ತಾವೇಜುಗಳಿಗೆ ಪೂರ್ವ-ಉಳಿಸಿದ ಸಾರಿಗೆ ದಾಖಲಾತಿಗಳನ್ನು ಲಗತ್ತಿಸುವುದನ್ನು ಸಕ್ರಿಯಗೊಳಿಸುತ್ತದೆ.',
  'High-Priority Dispatch Alerts': 'ಹೆಚ್ಚಿನ ಆದ್ಯತೆಯ ರವಾನೆ ಎಚ್ಚರಿಕೆಗಳು',
  'Ensures urgent operational adjustments reach the driver promptly during highway transit.':
    'ಹೆದ್ದಾರಿ ಸಾಗಣೆಯ ಸಮಯದಲ್ಲಿ ತುರ್ತು ಕಾರ್ಯಾಚರಣೆಯ ಹೊಂದಾಣಿಕೆಗಳು ಚಾಲಕನನ್ನು ತ್ವರಿತವಾಗಿ ತಲುಪುವುದನ್ನು ಖಚಿತಪಡಿಸುತ್ತದೆ.',
  'If denied, the driver must periodically review the in-cab Alerts tab for dispatch updates.':
    'ನಿರಾಕರಿಸಿದರೆ, ಚಾಲಕವು ನಿಯತಕಾಲಿಕವಾಗಿ ಇನ್-ಕ್ಯಾಬ್ ಎಚ್ಚರಿಕೆಗಳ ಟ್ಯಾಬ್ ಅನ್ನು ರವಾನೆ ನವೀಕರಣಗಳಿಗಾಗಿ ಪರಿಶೀಲಿಸಬೇಕು.',
  'Origin & Destination Gate OTP Verification':
    'ಮೂಲ ಮತ್ತು ಗಮ್ಯಸ್ಥಾನ ಗೇಟ್ OTP ಪರಿಶೀಲನೆ',
  'Why 6-digit OTP verification is required at facility gates and how to obtain it.':
    'ಸೌಲಭ್ಯದ ಗೇಟ್‌ಗಳಲ್ಲಿ 6-ಅಂಕಿಯ OTP ಪರಿಶೀಲನೆ ಏಕೆ ಅಗತ್ಯವಿದೆ ಮತ್ತು ಅದನ್ನು ಹೇಗೆ ಪಡೆಯುವುದು.',
  'At pickup, ask the seller for the 6-digit pickup handover code. Inspection and arrival alone do not authorize loading.':
    'ಪಿಕಪ್‌ನಲ್ಲಿ, 6-ಅಂಕಿಯ ಪಿಕಪ್ ಹಸ್ತಾಂತರ ಕೋಡ್‌ಗಾಗಿ ಮಾರಾಟಗಾರನನ್ನು ಕೇಳಿ. ತಪಾಸಣೆ ಮತ್ತು ಆಗಮನ ಮಾತ್ರ ಲೋಡ್ ಮಾಡುವುದನ್ನು ಅಧಿಕೃತಗೊಳಿಸುವುದಿಲ್ಲ.',
  'At destination, present cargo to the receiver incharge and collect the Delivery OTP once offloaded.':
    'ಗಮ್ಯಸ್ಥಾನದಲ್ಲಿ, ರಿಸೀವರ್ ಇನ್‌ಚಾರ್ಜ್‌ಗೆ ಕಾರ್ಗೋವನ್ನು ಪ್ರಸ್ತುತಪಡಿಸಿ ಮತ್ತು ಆಫ್‌ಲೋಡ್ ಮಾಡಿದ ನಂತರ ಡೆಲಿವರಿ OTP ಅನ್ನು ಸಂಗ್ರಹಿಸಿ.',
  'OPEN PICKUP SCREEN →': 'ಪಿಕಪ್ ಸ್ಕ್ರೀನ್ → ತೆರೆಯಿರಿ',
  'Checklists & Tare': 'ಪರಿಶೀಲನಾಪಟ್ಟಿಗಳು ಮತ್ತು ತಾರೆ',
  'Mandatory Inspection Checklists & Weighbridge':
    'ಕಡ್ಡಾಯ ತಪಾಸಣೆ ಪರಿಶೀಲನಾಪಟ್ಟಿಗಳು ಮತ್ತು ತೂಕದ ಸೇತುವೆ',
  'Completing trailer bed safety, lashing tension, and tare weight records.':
    'ಟ್ರೈಲರ್ ಬೆಡ್ ಸುರಕ್ಷತೆ, ಉದ್ಧಟತನದ ಒತ್ತಡ ಮತ್ತು ತೇರ್ ತೂಕದ ದಾಖಲೆಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸುವುದು.',
  'Complete every required pre-load inspection. Loading still requires seller handover and current server readiness checks.':
    'ಅಗತ್ಯವಿರುವ ಪ್ರತಿಯೊಂದು ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ. ಲೋಡ್ ಮಾಡಲು ಇನ್ನೂ ಮಾರಾಟಗಾರರ ಹಸ್ತಾಂತರ ಮತ್ತು ಪ್ರಸ್ತುತ ಸರ್ವರ್ ಸಿದ್ಧತೆ ಪರಿಶೀಲನೆಗಳ ಅಗತ್ಯವಿದೆ.',
  'Always record the unladen vehicle tare weight before entering the active loading bay.':
    'ಸಕ್ರಿಯ ಲೋಡಿಂಗ್ ಬೇಗೆ ಪ್ರವೇಶಿಸುವ ಮೊದಲು ಯಾವಾಗಲೂ ಹೊರೆಯಿಲ್ಲದ ವಾಹನದ ತೂಕವನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ.',
  'Tolerance follows the accepted configured policy. Unconfigured or excessive variance requires review; do not assume automatic approval.':
    'ಸಹಿಷ್ಣುತೆ ಸ್ವೀಕರಿಸಿದ ಕಾನ್ಫಿಗರ್ ನೀತಿಯನ್ನು ಅನುಸರಿಸುತ್ತದೆ. ಕಾನ್ಫಿಗರ್ ಮಾಡದ ಅಥವಾ ಅತಿಯಾದ ವ್ಯತ್ಯಾಸಕ್ಕೆ ವಿಮರ್ಶೆಯ ಅಗತ್ಯವಿದೆ; ಸ್ವಯಂಚಾಲಿತ ಅನುಮೋದನೆಯನ್ನು ಊಹಿಸಬೇಡಿ.',
  'OPEN EVIDENCE & CHECKLISTS →': 'ಪುರಾವೆಗಳು ಮತ್ತು ಪರಿಶೀಲನಾಪಟ್ಟಿಗಳನ್ನು ತೆರೆಯಿರಿ →',
  'Official E-Way Bill Availability': 'ಅಧಿಕೃತ ಇ-ವೇ ಬಿಲ್ ಲಭ್ಯತೆ',
  'Ask the registered transporter or fleet operations contact for the issued document from the official system.':
    'ಅಧಿಕೃತ ವ್ಯವಸ್ಥೆಯಿಂದ ನೀಡಲಾದ ಡಾಕ್ಯುಮೆಂಟ್‌ಗಾಗಿ ನೋಂದಾಯಿತ ಸಾಗಣೆದಾರ ಅಥವಾ ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳ ಸಂಪರ್ಕವನ್ನು ಕೇಳಿ.',
  'CHECK AVAILABILITY →': 'ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ →',
  'Offline Mode & Pending Synchronizations':
    'ಆಫ್‌ಲೈನ್ ಮೋಡ್ ಮತ್ತು ಬಾಕಿ ಉಳಿದಿರುವ ಸಿಂಕ್ರೊನೈಸೇಶನ್‌ಗಳು',
  'How the app functions when driving through zero-cellular highway zones.':
    'ಶೂನ್ಯ-ಸೆಲ್ಯುಲಾರ್ ಹೆದ್ದಾರಿ ವಲಯಗಳ ಮೂಲಕ ಚಾಲನೆ ಮಾಡುವಾಗ ಅಪ್ಲಿಕೇಶನ್ ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ.',
  'Supported trip actions can be queued on this device while offline. Photo uploads and OTP checks need a connection.':
    'ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿರುವಾಗ ಬೆಂಬಲಿತ ಟ್ರಿಪ್ ಕ್ರಿಯೆಗಳನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಸರತಿಯಲ್ಲಿ ಇರಿಸಬಹುದು. ಫೋಟೋ ಅಪ್‌ಲೋಡ್‌ಗಳು ಮತ್ತು OTP ಚೆಕ್‌ಗಳಿಗೆ ಸಂಪರ್ಕದ ಅಗತ್ಯವಿದೆ.',
  'Open the app with a connection to retry pending actions. Check for server confirmation before relying on an update.':
    'ಬಾಕಿ ಉಳಿದಿರುವ ಕ್ರಿಯೆಗಳನ್ನು ಮರುಪ್ರಯತ್ನಿಸಲು ಸಂಪರ್ಕದೊಂದಿಗೆ ಅಪ್ಲಿಕೇಶನ್ ತೆರೆಯಿರಿ. ನವೀಕರಣವನ್ನು ಅವಲಂಬಿಸುವ ಮೊದಲು ಸರ್ವರ್ ದೃಢೀಕರಣವನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'VIEW OFFLINE QUEUE →': 'ಆಫ್‌ಲೈನ್ ಕ್ಯೂ → ವೀಕ್ಷಿಸಿ',
  'Breakdown & SOS': 'ವಿಭಜನೆ ಮತ್ತು SOS',
  'Breakdown Reporting vs Emergency SOS': 'ಬ್ರೇಕ್‌ಡೌನ್ ವರದಿ ಮಾಡುವಿಕೆ ವಿರುದ್ಧ ತುರ್ತು SOS',
  'Knowing which channel to use when facing highway incidents or life-safety emergencies.':
    'ಹೆದ್ದಾರಿಯ ಘಟನೆಗಳು ಅಥವಾ ಜೀವ-ಸುರಕ್ಷತೆಯ ತುರ್ತುಸ್ಥಿತಿಗಳನ್ನು ಎದುರಿಸುವಾಗ ಯಾವ ಚಾನಲ್ ಅನ್ನು ಬಳಸಬೇಕೆಂದು ತಿಳಿಯುವುದು.',
  'Use "Report Incident" for tyre punctures, mechanical failures, roadblock detours, or documentation disputes.':
    'ಟೈರ್ ಪಂಕ್ಚರ್‌ಗಳು, ಯಾಂತ್ರಿಕ ವೈಫಲ್ಯಗಳು, ರಸ್ತೆ ತಡೆ ತಿರುವುಗಳು ಅಥವಾ ದಾಖಲಾತಿ ವಿವಾದಗಳಿಗೆ "ವರದಿ ಘಟನೆ" ಬಳಸಿ.',
  'REPORT AN INCIDENT →': 'ಒಂದು ಘಟನೆಯನ್ನು ವರದಿ ಮಾಡಿ →',
  'Driver KYC Gating & Verification Rules': 'ಚಾಲಕ KYC ಗೇಟಿಂಗ್ ಮತ್ತು ಪರಿಶೀಲನೆ ನಿಯಮಗಳು',
  'Why verified KYC credentials are required to initiate corridor transport.':
    'ಕಾರಿಡಾರ್ ಸಾರಿಗೆಯನ್ನು ಪ್ರಾರಂಭಿಸಲು ಪರಿಶೀಲಿಸಿದ KYC ರುಜುವಾತುಗಳು ಏಕೆ ಅಗತ್ಯವಿದೆ.',
  'Submit the required driver and vehicle documents for independent manual review. Manual approval does not verify government or issuer authenticity.':
    'ಸ್ವತಂತ್ರ ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆಗಾಗಿ ಅಗತ್ಯವಿರುವ ಚಾಲಕ ಮತ್ತು ವಾಹನ ದಾಖಲೆಗಳನ್ನು ಸಲ್ಲಿಸಿ. ಹಸ್ತಚಾಲಿತ ಅನುಮೋದನೆಯು ಸರ್ಕಾರ ಅಥವಾ ವಿತರಕರ ದೃಢೀಕರಣವನ್ನು ಪರಿಶೀಲಿಸುವುದಿಲ್ಲ.',
  'Unverified drivers can inspect assigned manifests, but corridor transitions remain dispatch-locked.':
    'ಪರಿಶೀಲಿಸದ ಚಾಲಕರು ನಿಯೋಜಿಸಲಾದ ಮ್ಯಾನಿಫೆಸ್ಟ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಬಹುದು, ಆದರೆ ಕಾರಿಡಾರ್ ಪರಿವರ್ತನೆಗಳು ರವಾನೆ-ಲಾಕ್ ಆಗಿರುತ್ತವೆ.',
  'To update documents, open the KYC Verification screen from your profile.':
    'ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳನ್ನು ನವೀಕರಿಸಲು, ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ನಿಂದ KYC ಪರಿಶೀಲನೆ ಪರದೆಯನ್ನು ತೆರೆಯಿರಿ.',
  'Assigned Fleet Operator': 'ನಿಯೋಜಿಸಲಾದ ಫ್ಲೀಟ್ ಆಪರೇಟರ್',
  'Pickup Facility Incharge': 'ಪಿಕಪ್ ಫೆಸಿಲಿಟಿ ಇಂಚಾರ್ಜ್',
  'Delivery Dock Incharge': 'ಡೆಲಿವರಿ ಡಾಕ್ ಇಂಚಾರ್ಜ್',
  'Emergency Highway SOS': 'ತುರ್ತು ಹೆದ್ದಾರಿ SOS',
  'Failed to retrieve notification feed.': 'ಅಧಿಸೂಚನೆ ಫೀಡ್ ಅನ್ನು ಹಿಂಪಡೆಯಲು ವಿಫಲವಾಗಿದೆ.',
  'Could not load local notifications.':
    'ಸ್ಥಳೀಯ ಅಧಿಸೂಚನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Refresh your alerts.': 'ನಿಮ್ಮ ಎಚ್ಚರಿಕೆಗಳನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  Namaste: 'ನಮಸ್ತೆ',
  'Good morning': 'ಶುಭೋದಯ',
  'Good afternoon': 'ಶುಭ ಮಧ್ಯಾಹ್ನ',
  'Good evening': 'ಶುಭ ಸಂಜೆ',
  'Night shift': 'ರಾತ್ರಿ ಪಾಳಿ',
  'Could not load driver profile.': 'ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Failed to initialize in-cab console.':
    'ಇನ್-ಕ್ಯಾಬ್ ಕನ್ಸೋಲ್ ಅನ್ನು ಪ್ರಾರಂಭಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Failed to update duty status on fleet server.':
    'ಫ್ಲೀಟ್ ಸರ್ವರ್‌ನಲ್ಲಿ ಕರ್ತವ್ಯ ಸ್ಥಿತಿಯನ್ನು ನವೀಕರಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Cannot go On Duty: The fleet server requires an approved KYC before switching to On Duty. Please complete KYC verification first or ask your fleet manager.':
    'ಕರ್ತವ್ಯಕ್ಕೆ ಹೋಗಲು ಸಾಧ್ಯವಿಲ್ಲ: ಆನ್ ಡ್ಯೂಟಿಗೆ ಬದಲಾಯಿಸುವ ಮೊದಲು ಫ್ಲೀಟ್ ಸರ್ವರ್‌ಗೆ ಅನುಮೋದಿತ KYC ಅಗತ್ಯವಿದೆ. ದಯವಿಟ್ಟು ಮೊದಲು KYC ಪರಿಶೀಲನೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ ಅಥವಾ ನಿಮ್ಮ ಫ್ಲೀಟ್ ಮ್ಯಾನೇಜರ್ ಅನ್ನು ಕೇಳಿ.',
  Cancel: 'ರದ್ದುಮಾಡಿ',
  'Sign Out': 'ಸೈನ್ ಔಟ್',
  'Identity unavailable': 'ಗುರುತು ಲಭ್ಯವಿಲ್ಲ',
  'Could not load shipments.': 'ಸಾಗಣೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Failed to load operational help data.':
    'ಕಾರ್ಯಾಚರಣೆಯ ಸಹಾಯ ಡೇಟಾವನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'This contact channel has not been configured by the platform or fleet operator. No unverified numbers are provided.':
    'ಈ ಸಂಪರ್ಕ ಚಾನಲ್ ಅನ್ನು ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಅಥವಾ ಫ್ಲೀಟ್ ಆಪರೇಟರ್‌ನಿಂದ ಕಾನ್ಫಿಗರ್ ಮಾಡಲಾಗಿಲ್ಲ. ಯಾವುದೇ ಪರಿಶೀಲಿಸದ ಸಂಖ್ಯೆಗಳನ್ನು ಒದಗಿಸಲಾಗಿಲ್ಲ.',
  'Call Now': 'ಈಗ ಕರೆ ಮಾಡಿ',
  'Could not submit request.': 'ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Failed to persist support inquiry.': 'ಬೆಂಬಲ ವಿಚಾರಣೆಯನ್ನು ಮುಂದುವರಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Failed to load trip history records.':
    'ಪ್ರವಾಸದ ಇತಿಹಾಸದ ದಾಖಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Failed to retrieve trip history.': 'ಪ್ರವಾಸದ ಇತಿಹಾಸವನ್ನು ಹಿಂಪಡೆಯಲು ವಿಫಲವಾಗಿದೆ.',
  'Trip record not found in fleet storage.':
    'ಫ್ಲೀಟ್ ಸಂಗ್ರಹಣೆಯಲ್ಲಿ ಪ್ರಯಾಣದ ದಾಖಲೆ ಕಂಡುಬಂದಿಲ್ಲ.',
  'Failed to load trip record.': 'ಪ್ರವಾಸದ ದಾಖಲೆಯನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'General Freight': 'ಸಾಮಾನ್ಯ ಸರಕು ಸಾಗಣೆ',
  'Bulk Manifest': 'ಬೃಹತ್ ಮ್ಯಾನಿಫೆಸ್ಟ್',
  'Failed to load trip context for incident reporting.':
    'ಘಟನೆ ವರದಿಗಾಗಿ ಪ್ರವಾಸದ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Incident sent': 'ಘಟನೆ ಕಳುಹಿಸಲಾಗಿದೆ',
  'The operations desk has not received this report yet. Open Sync Queue to track delivery.':
    'ಕಾರ್ಯಾಚರಣೆಯ ಡೆಸ್ಕ್ ಇನ್ನೂ ಈ ವರದಿಯನ್ನು ಸ್ವೀಕರಿಸಿಲ್ಲ. ವಿತರಣೆಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಸಿಂಕ್ ಕ್ಯೂ ತೆರೆಯಿರಿ.',
  'The server confirmed this incident report.': 'ಈ ಘಟನೆ ವರದಿಯನ್ನು ಸರ್ವರ್ ದೃಢಪಡಿಸಿದೆ.',
  'View Sync Queue': 'ಸಿಂಕ್ ಕ್ಯೂ ವೀಕ್ಷಿಸಿ',
  'View Incident Status': 'ಘಟನೆಯ ಸ್ಥಿತಿಯನ್ನು ವೀಕ್ಷಿಸಿ',
  'Failed to submit incident report.': 'ಘಟನೆ ವರದಿಯನ್ನು ಸಲ್ಲಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Failed to load incident report details.':
    'ಘಟನೆ ವರದಿ ವಿವರಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  '48-Hour Operational Triage Target':
    '48-ಗಂಟೆಗಳ ಕಾರ್ಯಾಚರಣೆಯ ಚಿಕಿತ್ಸೆಯ ಸರದಿ ನಿರ್ಧಾರದ ಗುರಿ',
  'Could not check review status.': 'ಪರಿಶೀಲನೆ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Driver approved': 'ಚಾಲಕ ಅನುಮೋದಿಸಿದ್ದಾರೆ',
  'Driver rejected · action required': 'ಚಾಲಕ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ · ಕ್ರಮದ ಅಗತ್ಯವಿದೆ',
  'Document changes required': 'ಡಾಕ್ಯುಮೆಂಟ್ ಬದಲಾವಣೆಗಳು ಅಗತ್ಯವಿದೆ',
  'Documents complete · Awaiting Admin approval':
    'ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳು ಪೂರ್ಣಗೊಂಡಿವೆ · ನಿರ್ವಾಹಕರ ಅನುಮೋದನೆಗೆ ನಿರೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ',
  'Pending Admin Verification': 'ಬಾಕಿ ಉಳಿದಿರುವ ನಿರ್ವಾಹಕ ಪರಿಶೀಲನೆ',
  'Upload required documents': 'ಅಗತ್ಯ ದಾಖಲೆಗಳನ್ನು ಅಪ್ಲೋಡ್ ಮಾಡಿ',
  'Could not upload this document. Please retry.':
    'ಈ ಡಾಕ್ಯುಮೆಂಟ್ ಅನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Aadhaar Card (Front)': 'ಆಧಾರ್ ಕಾರ್ಡ್ (ಮುಂಭಾಗ)',
  'Aadhaar Card (Back)': 'ಆಧಾರ್ ಕಾರ್ಡ್ (ಹಿಂದೆ)',
  'Commercial Driving License': 'ವಾಣಿಜ್ಯ ಚಾಲನಾ ಪರವಾನಗಿ',
  '📸 Take Photo with Camera': '📸 ಕ್ಯಾಮೆರಾದೊಂದಿಗೆ ಫೋಟೋ ತೆಗೆಯಿರಿ',
  '🖼️ Choose from Gallery': '🖼️ ಗ್ಯಾಲರಿಯಿಂದ ಆರಿಸಿ',
  'Primary Account': 'ಪ್ರಾಥಮಿಕ ಖಾತೆ',
  'Fleet Operations': 'ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳು',
  'Pending Assignment': 'ಬಾಕಿ ಇರುವ ನಿಯೋಜನೆ',
  '1. Aadhaar Card (Front Photo)': '1. ಆಧಾರ್ ಕಾರ್ಡ್ (ಮುಂಭಾಗದ ಫೋಟೋ)',
  '2. Aadhaar Card (Back Photo)': '2. ಆಧಾರ್ ಕಾರ್ಡ್ (ಹಿಂದಿನ ಫೋಟೋ)',
  '3. Commercial Driving License': '3. ವಾಣಿಜ್ಯ ಚಾಲನಾ ಪರವಾನಗಿ',
  'Reconnect and retry.': 'ಮರುಸಂಪರ್ಕಿಸಿ ಮತ್ತು ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Aadhaar (Front)': 'ಆಧಾರ್ (ಮುಂಭಾಗ)',
  'Aadhaar (Back)': 'ಆಧಾರ್ (ಹಿಂದೆ)',
  'Could not request permission.': 'ಅನುಮತಿ ಕೋರಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Failed to load consignment details.': 'ರವಾನೆಯ ವಿವರಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Standard Goods': 'ಪ್ರಮಾಣಿತ ಸರಕುಗಳು',
  'Signed-in driver': 'ಸೈನ್ ಇನ್ ಮಾಡಿದ ಚಾಲಕ',
  'Send alert': 'ಎಚ್ಚರಿಕೆಯನ್ನು ಕಳುಹಿಸಿ',
  'Failed to query local sync queue.': 'ಸ್ಥಳೀಯ ಸಿಂಕ್ ಕ್ಯೂ ಅನ್ನು ಪ್ರಶ್ನಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'This action cannot be retried safely. Check the current trip state before taking another action.':
    'ಈ ಕ್ರಿಯೆಯನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಮರುಪ್ರಯತ್ನಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ. ಮತ್ತೊಂದು ಕ್ರಮವನ್ನು ತೆಗೆದುಕೊಳ್ಳುವ ಮೊದಲು ಪ್ರಸ್ತುತ ಪ್ರವಾಸದ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Server confirmed': 'ಸರ್ವರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
  'Not yet confirmed': 'ಇನ್ನೂ ದೃಢಪಟ್ಟಿಲ್ಲ',
  'The server accepted this action.': 'ಸರ್ವರ್ ಈ ಕ್ರಿಯೆಯನ್ನು ಒಪ್ಪಿಕೊಂಡಿದೆ.',
  'Retry later.': 'ನಂತರ ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Retry failed.': 'ಮರುಪ್ರಯತ್ನ ವಿಫಲವಾಗಿದೆ.',
  'Could not retry operation.': 'ಕಾರ್ಯಾಚರಣೆಯನ್ನು ಮರುಪ್ರಯತ್ನಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  Discard: 'ತಿರಸ್ಕರಿಸು',
  'Batch replay failed.': 'ಬ್ಯಾಚ್ ಮರುಪಂದ್ಯ ವಿಫಲವಾಗಿದೆ.',
  'Clear Confirmed': 'ತೆರವುಗೊಳಿಸಿ ದೃಢಪಡಿಸಲಾಗಿದೆ',
  'Pre-load inspection verified and locked':
    'ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ ಮತ್ತು ಲಾಕ್ ಮಾಡಲಾಗಿದೆ',
  'Could not load pooled stops': 'ಪೂಲ್ ಮಾಡಲಾದ ನಿಲ್ದಾಣಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  'GPS saved offline. Fleet cannot use this fix until it uploads.':
    'GPS ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ಫ್ಲೀಟ್ ಅಪ್‌ಲೋಡ್ ಆಗುವವರೆಗೆ ಈ ಫಿಕ್ಸ್ ಅನ್ನು ಬಳಸಲಾಗುವುದಿಲ್ಲ.',
  'GPS upload failed. Try again.': 'GPS ಅಪ್‌ಲೋಡ್ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Could not save this location. Please retry.':
    'ಈ ಸ್ಥಳವನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Error loading pre-load inspection context.':
    'ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡುವಲ್ಲಿ ದೋಷ.',
  'Failed to save checklist draft.': 'ಪರಿಶೀಲನಾಪಟ್ಟಿ ಡ್ರಾಫ್ಟ್ ಅನ್ನು ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Review Checklist': 'ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯನ್ನು ಪರಿಶೀಲಿಸಿ',
  Review: 'ವಿಮರ್ಶೆ',
  'Confirm & Proceed': 'ದೃಢೀಕರಿಸಿ ಮತ್ತು ಮುಂದುವರೆಯಿರಿ',
  'Proceed to Cargo Quantities →': 'ಕಾರ್ಗೋ ಪ್ರಮಾಣಗಳಿಗೆ ಮುಂದುವರಿಯಿರಿ →',
  'Failed to complete checklist.': 'ಪರಿಶೀಲನಾಪಟ್ಟಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Pre-load inspection recorded; checking loading authorization':
    'ಪೂರ್ವ-ಲೋಡ್ ತಪಾಸಣೆ ದಾಖಲಿಸಲಾಗಿದೆ; ಲೋಡಿಂಗ್ ಅಧಿಕಾರವನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ',
  'Failed to load delivery OTP context.':
    'ವಿತರಣಾ OTP ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Consignee OTP verification recorded (Method: OTP)':
    'ರವಾನೆದಾರ OTP ಪರಿಶೀಲನೆಯನ್ನು ದಾಖಲಿಸಲಾಗಿದೆ (ವಿಧಾನ: OTP)',
  'View Trip': 'ಪ್ರವಾಸವನ್ನು ವೀಕ್ಷಿಸಿ',
  'Failed to verify receiver OTP.': 'ರಿಸೀವರ್ OTP ಪರಿಶೀಲಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Could not load packet.': 'ಪ್ಯಾಕೆಟ್ ಅನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'not provided': 'ಒದಗಿಸಿಲ್ಲ',
  'not issued': 'ನೀಡಿಲ್ಲ',
  'PDF unavailable.': 'PDF ಲಭ್ಯವಿಲ್ಲ.',
  'Server tolerance assessment pending.': 'ಸರ್ವರ್ ಟಾಲರೆನ್ಸ್ ಮೌಲ್ಯಮಾಪನ ಬಾಕಿ ಉಳಿದಿದೆ.',
  'Failed to load delivery preparation context.':
    'ವಿತರಣಾ ತಯಾರಿ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'See saved measurement': 'ಉಳಿಸಿದ ಅಳತೆಯನ್ನು ನೋಡಿ',
  'Keep editing': 'ಸಂಪಾದನೆಯನ್ನು ಮುಂದುವರಿಸಿ',
  'Save correction': 'ತಿದ್ದುಪಡಿಯನ್ನು ಉಳಿಸಿ',
  'The correction is audited. Remaining discrepancies still require Fleet review.':
    'ತಿದ್ದುಪಡಿಯನ್ನು ಲೆಕ್ಕಪರಿಶೋಧನೆ ಮಾಡಲಾಗಿದೆ. ಉಳಿದಿರುವ ವ್ಯತ್ಯಾಸಗಳಿಗೆ ಇನ್ನೂ ಫ್ಲೀಟ್ ಪರಿಶೀಲನೆಯ ಅಗತ್ಯವಿದೆ.',
  'The correction is audited. Continue the delivery checks and receiver handover.':
    'ತಿದ್ದುಪಡಿಯನ್ನು ಲೆಕ್ಕಪರಿಶೋಧನೆ ಮಾಡಲಾಗಿದೆ. ವಿತರಣಾ ತಪಾಸಣೆ ಮತ್ತು ರಿಸೀವರ್ ಹಸ್ತಾಂತರವನ್ನು ಮುಂದುವರಿಸಿ.',
  'Check the entered values.': 'ನಮೂದಿಸಿದ ಮೌಲ್ಯಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Check kilograms.': 'ಕಿಲೋಗ್ರಾಂಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  '• Unloaded Cargo at Consignee Dock photo':
    '• Consignee Dock ಫೋಟೋದಲ್ಲಿ ಸರಕು ಇಳಿಸಲಾಗಿದೆ',
  '• Signed Delivery Challan / LR photo': '• ಸಹಿ ಮಾಡಿದ ಡೆಲಿವರಿ ಚಲನ್ / LR ಫೋಟೋ',
  'Attach Photos': 'ಫೋಟೋಗಳನ್ನು ಲಗತ್ತಿಸಿ',
  'Delivery prepared. Unloading and evidence verified. Ready for receiver OTP verification.':
    'ವಿತರಣೆಯನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗಿದೆ. ಇಳಿಸುವಿಕೆ ಮತ್ತು ಸಾಕ್ಷ್ಯವನ್ನು ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ರಿಸೀವರ್ OTP ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾಗಿದೆ.',
  'Proceed to Receiver OTP →': 'ರಿಸೀವರ್ OTP → ಗೆ ಮುಂದುವರಿಯಿರಿ',
  'Failed to prepare delivery.': 'ವಿತರಣೆಯನ್ನು ಸಿದ್ಧಪಡಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Back to edit': 'ಸಂಪಾದನೆಗೆ ಹಿಂತಿರುಗಿ',
  'Confirm & record delivery': 'ವಿತರಣೆಯನ್ನು ದೃಢೀಕರಿಸಿ ಮತ್ತು ರೆಕಾರ್ಡ್ ಮಾಡಿ',
  'Do not submit a replacement or treat this as approval to continue.':
    'ಬದಲಿ ಸಲ್ಲಿಸಬೇಡಿ ಅಥವಾ ಮುಂದುವರೆಯಲು ಇದನ್ನು ಅನುಮೋದನೆ ಎಂದು ಪರಿಗಣಿಸಬೇಡಿ.',
  'Use Correct saved delivery measurements below for a typing mistake. Genuine discrepancies still need Fleet review.':
    'ಟೈಪಿಂಗ್ ತಪ್ಪಿಗಾಗಿ ಕೆಳಗಿನ ಸರಿಯಾದ ಉಳಿಸಿದ ವಿತರಣಾ ಅಳತೆಗಳನ್ನು ಬಳಸಿ. ನಿಜವಾದ ವ್ಯತ್ಯಾಸಗಳಿಗೆ ಇನ್ನೂ ಫ್ಲೀಟ್ ವಿಮರ್ಶೆ ಅಗತ್ಯವಿದೆ.',
  Verified: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  'Evidence unavailable. Reconnect and retry.':
    'ಪುರಾವೆಗಳು ಲಭ್ಯವಿಲ್ಲ. ಮರುಸಂಪರ್ಕಿಸಿ ಮತ್ತು ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Stop unavailable.': 'ಅಲಭ್ಯತೆಯನ್ನು ನಿಲ್ಲಿಸಿ.',
  'Navigation app unavailable.': 'ನ್ಯಾವಿಗೇಷನ್ ಅಪ್ಲಿಕೇಶನ್ ಲಭ್ಯವಿಲ್ಲ.',
  'Failed to load pickup trip context.':
    'ಪಿಕಪ್ ಪ್ರವಾಸದ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Failed to verify the seller pickup code. Try again.':
    'ಮಾರಾಟಗಾರರ ಪಿಕಪ್ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಲು ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Please refresh.': 'ದಯವಿಟ್ಟು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'This trip has no active pooling revision.':
    'ಈ ಪ್ರವಾಸವು ಯಾವುದೇ ಸಕ್ರಿಯ ಪೂಲಿಂಗ್ ಪರಿಷ್ಕರಣೆ ಹೊಂದಿಲ್ಲ.',
  'Could not load route': 'ಮಾರ್ಗವನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
  'Stop action failed': 'ನಿಲ್ಲಿಸುವ ಕ್ರಿಯೆ ವಿಫಲವಾಗಿದೆ',
  'Choose the delivery below before entering its buyer’s code.':
    'ಅದರ ಖರೀದಿದಾರರ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸುವ ಮೊದಲು ಕೆಳಗಿನ ವಿತರಣೆಯನ್ನು ಆರಿಸಿ.',
  'Save this order’s quantities, cargo photo and signed proof, and resolve measurement reviews before entering its receipt code.':
    'ಈ ಆದೇಶದ ಪ್ರಮಾಣಗಳು, ಸರಕು ಫೋಟೋ ಮತ್ತು ಸಹಿ ಮಾಡಿದ ಪುರಾವೆಗಳನ್ನು ಉಳಿಸಿ ಮತ್ತು ಅದರ ರಶೀದಿ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸುವ ಮೊದಲು ಮಾಪನ ವಿಮರ್ಶೆಗಳನ್ನು ಪರಿಹರಿಸಿ.',
  'Delivery proof is unavailable. Refresh the route before verifying this order.':
    'ವಿತರಣಾ ಪುರಾವೆ ಲಭ್ಯವಿಲ್ಲ. ಈ ಆದೇಶವನ್ನು ಪರಿಶೀಲಿಸುವ ಮೊದಲು ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Enter the buyer’s six-digit delivery code to enable verification.':
    'ಪರಿಶೀಲನೆಯನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಲು ಖರೀದಿದಾರರ ಆರು-ಅಂಕಿಯ ವಿತರಣಾ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸಿ.',
  'Booked delivery gate': 'ಬುಕ್ ಮಾಡಿದ ವಿತರಣಾ ಗೇಟ್',
  'Choose a submitted delivery.': 'ಸಲ್ಲಿಸಿದ ವಿತರಣೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Could not verify this buyer’s code.':
    'ಈ ಖರೀದಿದಾರರ ಕೋಡ್ ಅನ್ನು ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'GPS queued': 'GPS ಸರದಿಯಲ್ಲಿದೆ',
  'GPS uploaded': 'GPS ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ',
  'Reconnect before Fleet can match this position.':
    'ಫ್ಲೀಟ್ ಈ ಸ್ಥಾನವನ್ನು ಹೊಂದಿಸುವ ಮೊದಲು ಮರುಸಂಪರ್ಕಿಸಿ.',
  'Fleet can now assess on-route pickups.':
    'ಫ್ಲೀಟ್ ಈಗ ಆನ್-ರೂಟ್ ಪಿಕಪ್‌ಗಳನ್ನು ನಿರ್ಣಯಿಸಬಹುದು.',
  Loading: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ',
  'Buyer confirmation is complete.': 'ಖರೀದಿದಾರರ ದೃಢೀಕರಣ ಪೂರ್ಣಗೊಂಡಿದೆ.',
  'The receipt code was accepted. No second code or upload is needed.':
    'ರಶೀದಿ ಕೋಡ್ ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಎರಡನೇ ಕೋಡ್ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಅಗತ್ಯವಿಲ್ಲ.',
  'Failed to load loading context.': 'ಲೋಡ್ ಮಾಡುವ ಸಂದರ್ಭವನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Could not save quantity draft.': 'ಪ್ರಮಾಣದ ಡ್ರಾಫ್ಟ್ ಅನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Attach Weighbridge Slip': 'ತೂಕದ ಸ್ಲಿಪ್ ಅನ್ನು ಲಗತ್ತಿಸಿ',
  'Load recorded · review pending': 'ಲೋಡ್ ರೆಕಾರ್ಡ್ ಮಾಡಲಾಗಿದೆ · ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ',
  'Load recorded': 'ಲೋಡ್ ಅನ್ನು ದಾಖಲಿಸಲಾಗಿದೆ',
  'Failed to complete cargo quantity entry.':
    'ಸರಕು ಪ್ರಮಾಣದ ನಮೂದನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ವಿಫಲವಾಗಿದೆ.',
  'Confirm & record pickup': 'ಪಿಕಪ್ ಅನ್ನು ದೃಢೀಕರಿಸಿ ಮತ್ತು ರೆಕಾರ್ಡ್ ಮಾಡಿ',
  'Stay at pickup': 'ಪಿಕಪ್‌ನಲ್ಲಿ ಉಳಿಯಿರಿ',
  'Request departure with review pending': 'ಪರಿಶೀಲನೆ ಬಾಕಿ ಉಳಿದಿರುವ ನಿರ್ಗಮನದ ವಿನಂತಿ',
  'The server confirmed trip start. Weight variance remains pending Fleet review.':
    'ಸರ್ವರ್ ಟ್ರಿಪ್ ಆರಂಭವನ್ನು ಖಚಿತಪಡಿಸಿದೆ. ತೂಕದ ವ್ಯತ್ಯಾಸವು ಫ್ಲೀಟ್ ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ ಉಳಿದಿದೆ.',
  'The server confirmed trip start. Loading measurements are recorded.':
    'ಸರ್ವರ್ ಟ್ರಿಪ್ ಆರಂಭವನ್ನು ಖಚಿತಪಡಿಸಿದೆ. ಲೋಡ್ ಅಳತೆಗಳನ್ನು ದಾಖಲಿಸಲಾಗಿದೆ.',
  'View active trip': 'ಸಕ್ರಿಯ ಪ್ರವಾಸವನ್ನು ವೀಕ್ಷಿಸಿ',
  'Refresh pickup readiness and try again.':
    'ಪಿಕಪ್ ಸಿದ್ಧತೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Failed to load delivery summary.': 'ವಿತರಣಾ ಸಾರಾಂಶವನ್ನು ಲೋಡ್ ಮಾಡಲು ವಿಫಲವಾಗಿದೆ.',
  'Unable to process authentication request. Please try again.':
    'ದೃಢೀಕರಣ ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Your Driver profile could not be verified. Retry sign-in or contact your Fleet operator.':
    'ನಿಮ್ಮ ಚಾಲಕ ಪ್ರೊಫೈಲ್ ಅನ್ನು ಪರಿಶೀಲಿಸಲಾಗಲಿಲ್ಲ. ಸೈನ್ ಇನ್ ಮಾಡಲು ಮರುಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  '6-Digit Verification Code': '6-ಅಂಕಿಯ ಪರಿಶೀಲನೆ ಕೋಡ್',
  'Vibration & Safety Interlock': 'ಕಂಪನ ಮತ್ತು ಸುರಕ್ಷತೆ ಇಂಟರ್ಲಾಕ್',
  'Operational Error': 'ಕಾರ್ಯಾಚರಣೆಯ ದೋಷ',
  'pending sync': 'ಸಿಂಕ್ ಬಾಕಿಯಿದೆ',
  'Pickup contact': 'ಪಿಕಪ್ ಸಂಪರ್ಕ',
  'Delivery contact': 'ವಿತರಣಾ ಸಂಪರ್ಕ',
  'Cargo Damage': 'ಸರಕು ಹಾನಿ',
  Roadblock: 'ರಸ್ತೆ ತಡೆ',
  Accident: 'ಅಪಘಾತ',
  'Toll Dispute': 'ಟೋಲ್ ವಿವಾದ',
  Other: 'ಇತರೆ',
  'Could not load trip incidents.': 'ಪ್ರವಾಸದ ಘಟನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'Invalid incident list response.': 'ಅಮಾನ್ಯ ಘಟನೆ ಪಟ್ಟಿ ಪ್ರತಿಕ್ರಿಯೆ.',
  'Pickup unavailable': 'ಪಿಕಪ್ ಲಭ್ಯವಿಲ್ಲ',
  'Delivery unavailable': 'ವಿತರಣೆ ಲಭ್ಯವಿಲ್ಲ',
  Backspace: 'ಬ್ಯಾಕ್‌ಸ್ಪೇಸ್',
  'App language': 'ಅಪ್ಲಿಕೇಶನ್ ಭಾಷೆ',
  'Choose the language for all Driver screens and guidance.':
    'ಎಲ್ಲಾ ಚಾಲಕ ಪರದೆಗಳು ಮತ್ತು ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ಭಾಷೆಯನ್ನು ಆರಿಸಿ.',
  'CONFIRM ACTION': 'ಕ್ರಮವನ್ನು ದೃಢೀಕರಿಸಿ',
  DISMISS: 'ವಜಾಗೊಳಿಸಿ',
  'RETRY OPERATION': 'ಕಾರ್ಯಾಚರಣೆಯನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ',
  'RETRY ACTION': 'ಕ್ರಿಯೆಯನ್ನು ಮರುಪ್ರಯತ್ನಿಸಿ',
  'CANCEL & RETURN': 'ರದ್ದುಮಾಡಿ ಮತ್ತು ಹಿಂತಿರುಗಿ',
  'Unknown status': 'ಅಜ್ಞಾತ ಸ್ಥಿತಿ',
  'Operational notification': 'ಕಾರ್ಯಾಚರಣೆಯ ಅಧಿಸೂಚನೆ',
  'Original notice': 'ಮೂಲ ಸೂಚನೆ',
  'Recorded event: {value0}': 'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಈವೆಂಟ್: {value0}',
  'Start trip': 'ಪ್ರವಾಸವನ್ನು ಪ್ರಾರಂಭಿಸಿ',
  'Trip start saved on this device; awaiting server confirmation.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಪ್ರಯಾಣದ ಪ್ರಾರಂಭವನ್ನು ಉಳಿಸಲಾಗಿದೆ; ಸರ್ವರ್ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ.',
  'Location update': 'ಸ್ಥಳ ನವೀಕರಣ',
  'GPS ping saved on this device; awaiting server confirmation.':
    'GPS ಪಿಂಗ್ ಅನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ; ಸರ್ವರ್ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ.',
  'Pickup arrival': 'ಪಿಕಪ್ ಆಗಮನ',
  'Physical arrival only; no pickup authorization.':
    'ಭೌತಿಕ ಆಗಮನ ಮಾತ್ರ; ಪಿಕಪ್ ಅಧಿಕಾರವಿಲ್ಲ.',
  'Incident report': 'ಘಟನೆ ವರದಿ',
  'LOAD quantity': 'ಲೋಡ್ ಪ್ರಮಾಣ',
  'UNLOAD quantity': 'ಅನ್‌ಲೋಡ್ ಪ್ರಮಾಣ',
  'Quantity event with previously uploaded evidence':
    'ಈ ಹಿಂದೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಪುರಾವೆಗಳೊಂದಿಗೆ ಪ್ರಮಾಣ ಈವೆಂಟ್',
  'Could not complete this action. Refresh and retry. If it continues, contact your fleet operator.':
    'ಈ ಕ್ರಿಯೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತು ಮರುಪ್ರಯತ್ನಿಸಿ. ಇದು ಮುಂದುವರಿದರೆ, ನಿಮ್ಮ ಫ್ಲೀಟ್ ಆಪರೇಟರ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  "All scale weights are kilograms (up to 3 decimals). Gross/tare are optional together; net must equal gross minus tare. This records the selected consignment's complete load/unload, not a partial stop.":
    'ಎಲ್ಲಾ ಪ್ರಮಾಣದ ತೂಕಗಳು ಕಿಲೋಗ್ರಾಂಗಳು (3 ದಶಮಾಂಶಗಳವರೆಗೆ). ಒಟ್ಟು/ಟಾರೆ ಒಟ್ಟಿಗೆ ಐಚ್ಛಿಕವಾಗಿರುತ್ತದೆ; ನಿವ್ವಳ ಒಟ್ಟು ಮೈನಸ್ ಟೇರ್ಗೆ ಸಮನಾಗಿರಬೇಕು. ಇದು ಆಯ್ದ ರವಾನೆಯ ಸಂಪೂರ್ಣ ಲೋಡ್/ಅನ್‌ಲೋಡ್ ಅನ್ನು ದಾಖಲಿಸುತ್ತದೆ, ಭಾಗಶಃ ನಿಲುಗಡೆ ಅಲ್ಲ.',
  ' • Photos: {value0}': '• ಫೋಟೋಗಳು: {value0}',
  'Order placed': 'ಆರ್ಡರ್ ಮಾಡಲಾಗಿದೆ',
  'A new order needs your attention.': 'ಹೊಸ ಆದೇಶಕ್ಕೆ ನಿಮ್ಮ ಗಮನ ಬೇಕು.',
  'Pickup released from your route': 'ನಿಮ್ಮ ಮಾರ್ಗದಿಂದ ಪಿಕಪ್ ಬಿಡುಗಡೆಯಾಗಿದೆ',
  'Fleet released an unpicked load. Refresh the route; do not collect released cargo.':
    'ಫ್ಲೀಟ್ ಆಯ್ಕೆ ಮಾಡದ ಲೋಡ್ ಅನ್ನು ಬಿಡುಗಡೆ ಮಾಡಿದೆ. ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ; ಬಿಡುಗಡೆಯಾದ ಸರಕುಗಳನ್ನು ಸಂಗ್ರಹಿಸಬೇಡಿ.',
  'Remaining route updated': 'ಉಳಿದ ಮಾರ್ಗವನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ',
  'Fleet recalculated your remaining route. Refresh before your next cargo action.':
    'ಫ್ಲೀಟ್ ನಿಮ್ಮ ಉಳಿದ ಮಾರ್ಗವನ್ನು ಮರು ಲೆಕ್ಕಾಚಾರ ಮಾಡಿದೆ. ನಿಮ್ಮ ಮುಂದಿನ ಸರಕು ಕ್ರಮದ ಮೊದಲು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'New pickup added to your route': 'ನಿಮ್ಮ ಮಾರ್ಗಕ್ಕೆ ಹೊಸ ಪಿಕಪ್ ಸೇರಿಸಲಾಗಿದೆ',
  'Fleet added a compatible load. Refresh the route before your next cargo action.':
    'ಫ್ಲೀಟ್ ಹೊಂದಾಣಿಕೆಯ ಲೋಡ್ ಅನ್ನು ಸೇರಿಸಿದೆ. ನಿಮ್ಮ ಮುಂದಿನ ಸರಕು ಕ್ರಮದ ಮೊದಲು ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Your delivery is ready for sign-off': 'ನಿಮ್ಮ ವಿತರಣೆಯು ಸೈನ್-ಆಫ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ',
  'Review this consignment delivery proof and confirm receipt.':
    'ಈ ರವಾನೆಯ ವಿತರಣಾ ಪುರಾವೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ರಶೀದಿಯನ್ನು ದೃಢೀಕರಿಸಿ.',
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
  'The buyer confirmed delivery of this consignment.':
    'ಖರೀದಿದಾರರು ಈ ರವಾನೆಯ ವಿತರಣೆಯನ್ನು ದೃಢಪಡಿಸಿದರು.',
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
  BUSINESS_DEFAULT: 'ವ್ಯವಹಾರದ ಮೂಲ ವಿಳಾಸ',
  BOOKING_OVERRIDE: 'ಬುಕಿಂಗ್‌ಗೆ ಆಯ್ದ ವಿಳಾಸ',
  BOOKING_UPDATE: 'ಬುಕಿಂಗ್ ವಿಳಾಸದ ನವೀಕರಣ',
  MISSING: 'ಕಾಣೆಯಾಗಿದೆ',
  LEGACY_LOCATION: 'ಹಿಂದಿನ ವ್ಯವಸ್ಥೆಯ ವಿಳಾಸ',
  '{value0} records party-issued e-way evidence; it does not issue an official e-way bill.':
    '{value0} ಪಕ್ಷ ನೀಡಿದ ಇ-ವೇ ಸಾಕ್ಷ್ಯವನ್ನು ದಾಖಲಿಸುತ್ತದೆ; ಇದು ಅಧಿಕೃತ ಇ-ವೇ ಬಿಲ್ ಅನ್ನು ನೀಡುವುದಿಲ್ಲ.',
  '{value0} does not generate or officially verify government e-way bills. Use the authorized trip evidence and document packet for supplied records.':
    '{value0} ಸರ್ಕಾರಿ ಇ-ವೇ ಬಿಲ್‌ಗಳನ್ನು ಉತ್ಪಾದಿಸುವುದಿಲ್ಲ ಅಥವಾ ಅಧಿಕೃತವಾಗಿ ಪರಿಶೀಲಿಸುವುದಿಲ್ಲ. ಸರಬರಾಜು ಮಾಡಿದ ದಾಖಲೆಗಳಿಗಾಗಿ ಅಧಿಕೃತ ಪ್ರವಾಸ ಸಾಕ್ಷ್ಯ ಮತ್ತು ಡಾಕ್ಯುಮೆಂಟ್ ಪ್ಯಾಕೆಟ್ ಅನ್ನು ಬಳಸಿ.',
  'Do not use {value0} trip details or a sample document as proof of an issued e-way bill.':
    'ನೀಡಿದ ಇ-ವೇ ಬಿಲ್‌ಗೆ ಪುರಾವೆಯಾಗಿ {value0} ಟ್ರಿಪ್ ವಿವರಗಳನ್ನು ಅಥವಾ ಮಾದರಿ ದಾಖಲೆಯನ್ನು ಬಳಸಬೇಡಿ.',
  'The Sync Queue shows which actions are pending, failed, or confirmed by {value0}.':
    'ಯಾವ ಕ್ರಿಯೆಗಳು ಬಾಕಿ ಉಳಿದಿವೆ, ವಿಫಲವಾಗಿವೆ ಅಥವಾ {value0} ಮೂಲಕ ದೃಢೀಕರಿಸಲಾಗಿದೆ ಎಂಬುದನ್ನು ಸಿಂಕ್ ಕ್ಯೂ ತೋರಿಸುತ್ತದೆ.',
  'An incident report is recorded when {value0} confirms it. Contact fleet operations directly for urgent help; no response time is guaranteed here.':
    '{value0} ಅದನ್ನು ಖಚಿತಪಡಿಸಿದಾಗ ಘಟನೆಯ ವರದಿಯನ್ನು ದಾಖಲಿಸಲಾಗುತ್ತದೆ. ತುರ್ತು ಸಹಾಯಕ್ಕಾಗಿ ನೇರವಾಗಿ ಫ್ಲೀಟ್ ಕಾರ್ಯಾಚರಣೆಗಳನ್ನು ಸಂಪರ್ಕಿಸಿ; ಇಲ್ಲಿ ಯಾವುದೇ ಪ್ರತಿಕ್ರಿಯೆ ಸಮಯವನ್ನು ಖಾತರಿಪಡಿಸುವುದಿಲ್ಲ.',
  'In an immediate emergency, open the 112 dialer and complete the call. The separate {value0} fleet alert requires a connected session and only confirms an inbox record.':
    'ತಕ್ಷಣದ ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ, 112 ಡಯಲರ್ ಅನ್ನು ತೆರೆಯಿರಿ ಮತ್ತು ಕರೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ. ಪ್ರತ್ಯೇಕ {value0} ಫ್ಲೀಟ್ ಎಚ್ಚರಿಕೆಗೆ ಸಂಪರ್ಕಿತ ಸೆಷನ್ ಅಗತ್ಯವಿದೆ ಮತ್ತು ಇನ್‌ಬಾಕ್ಸ್ ದಾಖಲೆಯನ್ನು ಮಾತ್ರ ಖಚಿತಪಡಿಸುತ್ತದೆ.',
  ' • {value0} photo': '• {value0} ಫೋಟೋ',
  ' • {value0} photos': '• {value0} ಫೋಟೋಗಳು',
  'Cargo loading': 'ಸರಕು ಲೋಡ್',
  SUBMITTED: 'ಸಲ್ಲಿಸಲಾಗಿದೆ',
  OPEN: 'ತೆರೆಯಿರಿ',
  RESOLVED: 'ಪರಿಹರಿಸಲಾಗಿದೆ',
  CLOSED: 'ಮುಚ್ಚಲಾಗಿದೆ',
  FAILED: 'ವಿಫಲವಾಗಿದೆ',
  CONFLICT: 'ಸಂಘರ್ಷ',
  APPROVED: 'ಅನುಮೋದಿಸಲಾಗಿದೆ',
  DOCUMENTATION: 'ಡಾಕ್ಯುಮೆಂಟೇಶನ್',
  GENERAL: 'ಸಾಮಾನ್ಯ',
  WEIGHBRIDGE: 'ತೂಕದ ಸೇತುವೆ',
  'Map or tiles unavailable. Retry when online.':
    'ನಕ್ಷೆ ಅಥವಾ ಟೈಲ್‌ಗಳು ಲಭ್ಯವಿಲ್ಲ. ಆನ್‌ಲೈನ್‌ನಲ್ಲಿರುವಾಗ ಮರುಪ್ರಯತ್ನಿಸಿ.',
  'Last GPS fix:': 'ಕೊನೆಯ ಜಿಪಿಎಸ್ ಫಿಕ್ಸ್:',
  'Local console status updated to {value0}. Dispatches and fleet managers are not automatically notified.':
    'ಸ್ಥಳೀಯ ಕನ್ಸೋಲ್ ಸ್ಥಿತಿಯನ್ನು {value0} ಗೆ ನವೀಕರಿಸಲಾಗಿದೆ. ರವಾನೆಗಳು ಮತ್ತು ಫ್ಲೀಟ್ ಮ್ಯಾನೇಜರ್‌ಗಳಿಗೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಸೂಚಿಸಲಾಗುವುದಿಲ್ಲ.',
  'Driver account for {value0} is flagged {value1} by {value2}. Active corridor trips are restricted.':
    '{value0} ಗಾಗಿ ಚಾಲಕ ಖಾತೆಯನ್ನು {value1} ಅನ್ನು {value2} ಮೂಲಕ ಫ್ಲ್ಯಾಗ್ ಮಾಡಲಾಗಿದೆ. ಸಕ್ರಿಯ ಕಾರಿಡಾರ್ ಪ್ರವಾಸಗಳನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ.',
  'Live location sharing requires device permission. The app never fabricates telemetry.':
    'ಲೈವ್ ಸ್ಥಳ ಹಂಚಿಕೆಗೆ ಸಾಧನದ ಅನುಮತಿಯ ಅಗತ್ಯವಿದೆ. ಅಪ್ಲಿಕೇಶನ್ ಎಂದಿಗೂ ಟೆಲಿಮೆಟ್ರಿಯನ್ನು ರೂಪಿಸುವುದಿಲ್ಲ.',
  'If denied, manual check-in and existing paper records remain available. Server readiness and evidence checks still apply.':
    'ನಿರಾಕರಿಸಿದರೆ, ಹಸ್ತಚಾಲಿತ ಚೆಕ್-ಇನ್ ಮತ್ತು ಅಸ್ತಿತ್ವದಲ್ಲಿರುವ ಕಾಗದದ ದಾಖಲೆಗಳು ಲಭ್ಯವಿರುತ್ತವೆ. ಸರ್ವರ್ ಸನ್ನದ್ಧತೆ ಮತ್ತು ಸಾಕ್ಷ್ಯ ಪರಿಶೀಲನೆಗಳು ಇನ್ನೂ ಅನ್ವಯಿಸುತ್ತವೆ.',
  'If denied, required in-app photos remain blocked. Enable access or ask Fleet for the authorized recovery process.':
    'ನಿರಾಕರಿಸಿದರೆ, ಅಗತ್ಯವಿರುವ ಅಪ್ಲಿಕೇಶನ್‌ನಲ್ಲಿನ ಫೋಟೋಗಳನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗುತ್ತದೆ. ಪ್ರವೇಶವನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ ಅಥವಾ ಅಧಿಕೃತ ಮರುಪ್ರಾಪ್ತಿ ಪ್ರಕ್ರಿಯೆಗಾಗಿ ಫ್ಲೀಟ್ ಅನ್ನು ಕೇಳಿ.',
  'If denied, use permitted camera capture or contact Fleet; required evidence and server checks still apply.':
    'ನಿರಾಕರಿಸಿದರೆ, ಅನುಮತಿಸಲಾದ ಕ್ಯಾಮರಾ ಕ್ಯಾಪ್ಚರ್ ಬಳಸಿ ಅಥವಾ ಫ್ಲೀಟ್ ಅನ್ನು ಸಂಪರ್ಕಿಸಿ; ಅಗತ್ಯವಿರುವ ಪುರಾವೆಗಳು ಮತ್ತು ಸರ್ವರ್ ಪರಿಶೀಲನೆಗಳು ಇನ್ನೂ ಅನ್ವಯಿಸುತ್ತವೆ.',
  'Allows enabled trip and dispatch notifications. Permission alone does not configure push delivery.':
    'ಸಕ್ರಿಯಗೊಳಿಸಿದ ಪ್ರವಾಸ ಮತ್ತು ರವಾನೆ ಅಧಿಸೂಚನೆಗಳನ್ನು ಅನುಮತಿಸುತ್ತದೆ. ಅನುಮತಿ ಮಾತ್ರ ಪುಶ್ ವಿತರಣೆಯನ್ನು ಕಾನ್ಫಿಗರ್ ಮಾಡುವುದಿಲ್ಲ.',
  delivery: 'ವಿತರಣೆ',
  pickup: 'ಪಿಕಪ್',
  quantity: 'ಪ್ರಮಾಣ',
  'Verification code': 'ಪರಿಶೀಲನೆ ಕೋಡ್',
  'Booked stop': 'ನಿಲುಗಡೆ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ',
  'accuracy unavailable': 'ನಿಖರತೆ ಲಭ್ಯವಿಲ್ಲ',
  unavailable: 'ಲಭ್ಯವಿಲ್ಲ',
  '✓ SELECTED': '✓ ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ',
  SELECT: 'ಆಯ್ಕೆ ಮಾಡಿ',
  '{value0} Packages': '{value0} ಪ್ಯಾಕೇಜುಗಳು',
  'Supporting photos linked to this report: {value0}':
    'ಈ ವರದಿಗೆ ಲಿಂಕ್ ಮಾಡಲಾದ ಪೋಷಕ ಫೋಟೋಗಳು: {value0}',
  '{value0} consignment action pending sync': '{value0} ರವಾನೆ ಕ್ರಮ ಬಾಕಿ ಸಿಂಕ್ ಆಗಿದೆ',
  '{value0} consignment actions pending sync':
    '{value0} ರವಾನೆ ಕ್ರಮಗಳು ಸಿಂಕ್ ಬಾಕಿ ಉಳಿದಿವೆ',
  'IN PROGRESS': 'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
  'GPS UNAVAILABLE': 'GPS ಲಭ್ಯವಿಲ್ಲ',
  'INVALID TIMESTAMP': 'ಅಮಾನ್ಯವಾದ ಟೈಮ್‌ಸ್ಟ್ಯಾಂಪ್',
  'LIVE ({value0}s ago{value1})': 'ಲೈವ್ ({value0}s ago{value1})',
  'RECENT ({value0}m ago{value1})': 'ಇತ್ತೀಚಿನ ({value0}m ಹಿಂದೆ{value1})',
  'STALE ({value0}h ago)': 'STALE ({value0}h ಹಿಂದೆ)',
  'STALE ({value0}m ago)': 'STALE ({value0}m ಹಿಂದೆ)',
  'SPLIT DELIVERY': 'ಸ್ಪ್ಲಿಟ್ ಡೆಲಿವರಿ',
  'REFRESH DROP AND ROUTE': 'ಡ್ರಾಪ್ ಮತ್ತು ಮಾರ್ಗವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ',
  'DROP {value0}': 'ಡ್ರಾಪ್ {value0}',
  'OPEN THIS SPLIT DROP': 'ಈ ಸ್ಪ್ಲಿಟ್ ಡ್ರಾಪ್ ತೆರೆಯಿರಿ',
  'Actual weight (kg)': 'ನಿಜವಾದ ತೂಕ (ಕೆಜಿ)',
  'Actual package count': 'ನಿಜವಾದ ಪ್ಯಾಕೇಜ್ ಎಣಿಕೆ',
  'Actual quantity · {value0}': 'ನಿಜವಾದ ಪ್ರಮಾಣ · {value0}',
  'REPLACE UNLOADING PHOTO': 'ಅನ್‌ಲೋಡ್ ಮಾಡುವ ಫೋಟೋವನ್ನು ಬದಲಾಯಿಸಿ',
  'CAPTURE UNLOADING PHOTO': 'ಅನ್‌ಲೋಡ್ ಮಾಡುವ ಫೋಟೋವನ್ನು ಸೆರೆಹಿಡಿಯಿರಿ',
  'CORRECT THIS DROP MEASUREMENT': 'ಈ ಡ್ರಾಪ್ ಅಳತೆಯನ್ನು ಸರಿಪಡಿಸಿ',
  'SAVE THIS DROP MEASUREMENT': 'ಈ ಡ್ರಾಪ್ ಅಳತೆಯನ್ನು ಉಳಿಸಿ',
  'REPLACE DELIVERY PHOTO': 'ಡೆಲಿವರಿ ಫೋಟೋವನ್ನು ಬದಲಾಯಿಸಿ',
  'CAPTURE SEPARATE DELIVERY PHOTO': 'ಪ್ರತ್ಯೇಕ ವಿತರಣಾ ಫೋಟೋವನ್ನು ಸೆರೆಹಿಡಿಯಿರಿ',
  'PREPARE THIS DROP RECEIPT': 'ಈ ಡ್ರಾಪ್ ರಶೀದಿಯನ್ನು ತಯಾರಿಸಿ',
  'Receiver code': 'ರಿಸೀವರ್ ಕೋಡ್',
  'VERIFY THIS DROP RECEIPT': 'ಈ ಡ್ರಾಪ್ ರಶೀದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ',
  'RETURN TO CURRENT ROUTE': 'ಪ್ರಸ್ತುತ ಮಾರ್ಗಕ್ಕೆ ಹಿಂತಿರುಗಿ',
  'Variance or correction explanation': 'ವ್ಯತ್ಯಾಸ ಅಥವಾ ತಿದ್ದುಪಡಿ ವಿವರಣೆ',
  'Offline photo drafts remain on this device. Quantity mutations with uploaded evidence use Sync; stale routes require review. A partial receipt never closes the whole consignment.':
    'ಈ ಸಾಧನದಲ್ಲಿ ಆಫ್‌ಲೈನ್ ಫೋಟೋ ಡ್ರಾಫ್ಟ್‌ಗಳು ಉಳಿಯುತ್ತವೆ. ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಪುರಾವೆಗಳೊಂದಿಗೆ ಪ್ರಮಾಣ ರೂಪಾಂತರಗಳು ಸಿಂಕ್ ಅನ್ನು ಬಳಸುತ್ತವೆ; ಹಳೆಯ ಮಾರ್ಗಗಳನ್ನು ಪರಿಶೀಲಿಸುವ ಅಗತ್ಯವಿದೆ. ಭಾಗಶಃ ರಶೀದಿಯು ಸಂಪೂರ್ಣ ರವಾನೆಯನ್ನು ಎಂದಿಗೂ ಮುಚ್ಚುವುದಿಲ್ಲ.',
  'This is not the next route stop. Complete earlier stops in order.':
    'ಇದು ಮುಂದಿನ ಮಾರ್ಗ ನಿಲ್ದಾಣವಲ್ಲ. ಹಿಂದಿನ ನಿಲುಗಡೆಗಳನ್ನು ಕ್ರಮವಾಗಿ ಪೂರ್ಣಗೊಳಿಸಿ.',
  'Buyer must issue this gate’s receipt code. Codes require an online response and are never queued.':
    'ಖರೀದಿದಾರರು ಈ ಗೇಟ್‌ನ ರಶೀದಿ ಕೋಡ್ ಅನ್ನು ನೀಡಬೇಕು. ಕೋಡ್‌ಗಳಿಗೆ ಆನ್‌ಲೈನ್ ಪ್ರತಿಕ್ರಿಯೆಯ ಅಗತ್ಯವಿರುತ್ತದೆ ಮತ್ತು ಎಂದಿಗೂ ಸರತಿ ಸಾಲಿನಲ್ಲಿರುವುದಿಲ್ಲ.',
  'Approved: {value0} kg · {value1} packages':
    'ಅನುಮೋದಿಸಲಾಗಿದೆ: {value0} kg · {value1} ಪ್ಯಾಕೇಜ್‌ಗಳು',
  'Actual loaded: {value0} kg · {value1} packages':
    'ನಿಜವಾದ ಲೋಡ್ ಮಾಡಲಾಗಿದೆ: {value0} kg · {value1} ಪ್ಯಾಕೇಜ್‌ಗಳು',
  'Not yet physically unloaded: {value0} kg · {value1} packages':
    'ಇನ್ನೂ ಭೌತಿಕವಾಗಿ ಇಳಿಸಲಾಗಿಲ್ಲ: {value0} kg · {value1} ಪ್ಯಾಕೇಜ್‌ಗಳು',
  'Fleet-accounted shortage (not unloaded): {value0} kg · {value1} packages':
    'ಫ್ಲೀಟ್-ಖಾತೆಯ ಕೊರತೆ (ಅನ್‌ಲೋಡ್ ಮಾಡಲಾಗಿಲ್ಲ): {value0} kg · {value1} ಪ್ಯಾಕೇಜ್‌ಗಳು',
  'Saved measurement: {value0} kg · {value1} packages':
    'ಉಳಿಸಿದ ಅಳತೆ: {value0} kg · {value1} ಪ್ಯಾಕೇಜ್‌ಗಳು',
  'Receiver signed': 'ಸ್ವೀಕರಿಸುವವರು ಸಹಿ ಮಾಡಿದ್ದಾರೆ',
  'Split delivery plan approved': 'ವಿಭಜಿತ ವಿತರಣಾ ಯೋಜನೆಯನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ',
  'The Buyer approved all delivery allocations before the advance. Refresh the full route and freight before payment.':
    'ಖರೀದಿದಾರರು ಮುಂಚಿತವಾಗಿ ಎಲ್ಲಾ ವಿತರಣಾ ಹಂಚಿಕೆಗಳನ್ನು ಅನುಮೋದಿಸಿದ್ದಾರೆ. ಪಾವತಿ ಮಾಡುವ ಮೊದಲು ಸಂಪೂರ್ಣ ಮಾರ್ಗ ಮತ್ತು ಸರಕು ಸಾಗಣೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  Unknown: 'ಅಜ್ಞಾತ',
  'Split delivery plan removed': 'ವಿಭಜಿತ ವಿತರಣಾ ಯೋಜನೆಯನ್ನು ತೆಗೆದುಹಾಕಲಾಗಿದೆ',
  'The Buyer restored the original single gate before the advance. Recalculate and approve freight before payment.':
    'ಖರೀದಿದಾರನು ಮುಂಗಡಕ್ಕೆ ಮುಂಚಿತವಾಗಿ ಮೂಲ ಸಿಂಗಲ್ ಗೇಟ್ ಅನ್ನು ಪುನಃಸ್ಥಾಪಿಸಿದನು. ಪಾವತಿಯ ಮೊದಲು ಸರಕು ಸಾಗಣೆಯನ್ನು ಮರು ಲೆಕ್ಕಾಚಾರ ಮಾಡಿ ಮತ್ತು ಅನುಮೋದಿಸಿ.',
  'Consignment state: {value0}': 'ರವಾನೆ ಸ್ಥಿತಿ: {value0}',
  'Physical unload total: {value0} kg · {value1} packages':
    'ಭೌತಿಕ ಅನ್‌ಲೋಡ್ ಒಟ್ಟು: {value0} kg · {value1} ಪ್ಯಾಕೇಜ್‌ಗಳು',
  'Receiver receipt pending': 'ಸ್ವೀಕರಿಸುವವರ ರಸೀದಿ ಬಾಕಿ ಉಳಿದಿದೆ',
  'Physical receipt and final Buyer email confirmation are separate. This record does not confirm a bank payment or an official document.':
    'ಭೌತಿಕ ರಸೀದಿ ಮತ್ತು ಅಂತಿಮ ಖರೀದಿದಾರ ಇಮೇಲ್ ದೃಢೀಕರಣವು ಪ್ರತ್ಯೇಕವಾಗಿದೆ. ಈ ದಾಖಲೆಯು ಬ್ಯಾಂಕ್ ಪಾವತಿ ಅಥವಾ ಅಧಿಕೃತ ದಾಖಲೆಯನ್ನು ದೃಢೀಕರಿಸುವುದಿಲ್ಲ.',
  'Remaining item quantities': 'ಉಳಿದ ಐಟಂ ಪ್ರಮಾಣಗಳು',
} satisfies Record<DriverCopyKey, string>;
