import { defineAppMessages } from '@vt/i18n';
import { authDiagnostic } from '../lib/auth-diagnostic';

const en = {
  portal: 'Fleet Owner Portal',
  signIn: 'Sign In',
  signInHelp:
    'Enter your registered email address. We will send you a verification code.',
  email: 'Email address',
  emailHint: 'name@example.com',
  expired: 'Your session has expired. Please sign in again.',
  sending: 'Sending code...',
  send: 'Send code',
  continue: 'Continue',
  agreement: 'By continuing you agree to the',
  terms: 'Terms',
  and: 'and',
  privacy: 'Privacy Policy',
  footer: '© 2026 {{brand}} · Terms · Privacy',
  coverage:
    'Sign-in and verification use this language. Other Fleet workflows are still in English. Original records and external services keep their source language.',
  otpRegion: 'OTP verification form',
  verifyEmail: 'Verify Your Email',
  sentTo: 'Enter the 6-digit verification code sent to',
  emailFallback: 'your email address',
  resent: 'A new verification code was sent to {{email}}.',
  codeLabel: 'Verification Code (6 Digits)',
  codeGroup: 'Verification code input slots',
  digit: 'Digit {{position}} of 6',
  resendWait: 'Resend available in:',
  resend: 'Resend Code',
  verifying: 'Verifying...',
  verify: 'Verify & Confirm →',
  changeEmail: '← Change email address',
  verified: 'VERIFIED',
  verifiedTitle: 'OTP Verified',
  verifiedBefore: 'Your email address',
  verifiedAfter: 'has been verified successfully. Entering your workspace...',
  onboarding: 'COMPLETE ONBOARDING →',
  dashboard: 'GO TO DASHBOARD →',
  returnPage: 'RETURN TO PAGE →',
  initializing: 'Checking Fleet session…',
  sessionRegion: 'Fleet session verification',
  sessionThrottled:
    'Session verification is temporarily rate limited. Your pending email and entered code are kept. Wait before retrying.',
  retryIdentity: 'Retry Fleet identity',
  signOutFailed:
    'Server sign-out could not be confirmed. Private content stays hidden. Retry to finish signing out.',
  retrySignOut: 'Retry Fleet sign-out',
  errors: {
    emailRequired: 'Email address is required',
    emailInvalid: 'Please enter a valid email address',
    otpInvalid: 'Enter the complete 6-digit verification code.',
    emailMissing:
      'Email address is missing. Please return to the sign-in page.',
    sendFailed:
      'Failed to dispatch verification code. Please check your connection and try again.',
    resendFailed: 'Failed to resend verification code. Please try again.',
    verifyFailed: 'Failed to verify verification code. Please try again.',
    otpRejected: 'Invalid or expired verification code. Please try again.',
    rateLimited: 'Too many requests. Please wait before trying again.',
  },
} as const;
const hi = {
  portal: 'फ़्लीट मालिक पोर्टल',
  signIn: 'साइन इन करें',
  signInHelp: 'अपना पंजीकृत ईमेल पता दर्ज करें। हम आपको सत्यापन कोड भेजेंगे।',
  email: 'ईमेल पता',
  emailHint: 'name@example.com',
  expired: 'आपका सत्र समाप्त हो गया है। कृपया फिर साइन इन करें।',
  sending: 'कोड भेजा जा रहा है…',
  send: 'कोड भेजें',
  continue: 'जारी रखें',
  agreement: 'आगे बढ़ने पर आप सहमत होते हैं',
  terms: 'शर्तों',
  and: 'और',
  privacy: 'गोपनीयता नीति से',
  footer: '© 2026 {{brand}} · शर्तें · गोपनीयता',
  coverage:
    'साइन इन और सत्यापन इस भाषा में हैं। फ़्लीट के अन्य कार्य अभी अंग्रेज़ी में हैं। मूल रिकॉर्ड और बाहरी सेवाएँ अपनी स्रोत भाषा रखते हैं।',
  otpRegion: 'ओटीपी सत्यापन फ़ॉर्म',
  verifyEmail: 'अपना ईमेल सत्यापित करें',
  sentTo: 'यहाँ भेजा गया 6 अंकों का सत्यापन कोड दर्ज करें',
  emailFallback: 'आपका ईमेल पता',
  resent: '{{email}} पर नया सत्यापन कोड भेजा गया है।',
  codeLabel: 'सत्यापन कोड (6 अंक)',
  codeGroup: 'सत्यापन कोड के अंक',
  digit: '6 में से अंक {{position}}',
  resendWait: 'दोबारा भेजने में बाकी समय:',
  resend: 'कोड दोबारा भेजें',
  verifying: 'सत्यापन हो रहा है…',
  verify: 'सत्यापित और पुष्टि करें →',
  changeEmail: '← ईमेल पता बदलें',
  verified: 'सत्यापित',
  verifiedTitle: 'ओटीपी सत्यापित',
  verifiedBefore: 'आपका ईमेल पता',
  verifiedAfter: 'सफलतापूर्वक सत्यापित हो गया है। आपके कार्यक्षेत्र में जा रहे हैं…',
  onboarding: 'परिचय प्रक्रिया पूरी करें →',
  dashboard: 'डैशबोर्ड पर जाएँ →',
  returnPage: 'पृष्ठ पर लौटें →',
  initializing: 'फ़्लीट सत्र की जाँच हो रही है…',
  sessionRegion: 'फ़्लीट सत्र सत्यापन',
  sessionThrottled:
    'सत्र सत्यापन पर अस्थायी अनुरोध सीमा लगी है। आपका लंबित ईमेल और दर्ज कोड सुरक्षित हैं। दोबारा कोशिश से पहले प्रतीक्षा करें।',
  retryIdentity: 'फ़्लीट पहचान दोबारा जाँचें',
  signOutFailed:
    'सर्वर पर साइन आउट की पुष्टि नहीं हो सकी। निजी सामग्री छिपी रहेगी। साइन आउट पूरा करने के लिए फिर कोशिश करें।',
  retrySignOut: 'फ़्लीट साइन आउट दोबारा करें',
  errors: {
    emailRequired: 'ईमेल पता आवश्यक है',
    emailInvalid: 'कृपया सही ईमेल पता दर्ज करें',
    otpInvalid: 'पूरा 6 अंकों का सत्यापन कोड दर्ज करें।',
    emailMissing: 'ईमेल पता नहीं मिला। कृपया साइन इन पृष्ठ पर लौटें।',
    sendFailed: 'सत्यापन कोड नहीं भेजा जा सका। कनेक्शन जाँचकर फिर कोशिश करें।',
    resendFailed: 'सत्यापन कोड दोबारा नहीं भेजा जा सका। फिर कोशिश करें।',
    verifyFailed: 'सत्यापन कोड की जाँच नहीं हो सकी। फिर कोशिश करें।',
    otpRejected: 'सत्यापन कोड अमान्य है या समाप्त हो गया है। फिर कोशिश करें।',
    rateLimited: 'बहुत अधिक अनुरोध हैं। फिर कोशिश से पहले प्रतीक्षा करें।',
  },
} as const;
const kn = {
  portal: 'ಫ್ಲೀಟ್ ಮಾಲೀಕರ ಪೋರ್ಟಲ್',
  signIn: 'ಸೈನ್ ಇನ್ ಮಾಡಿ',
  signInHelp: 'ನಿಮ್ಮ ನೋಂದಾಯಿತ ಇಮೇಲ್ ವಿಳಾಸ ನಮೂದಿಸಿ. ನಾವು ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸುತ್ತೇವೆ.',
  email: 'ಇಮೇಲ್ ವಿಳಾಸ',
  emailHint: 'name@example.com',
  expired: 'ನಿಮ್ಮ ಸೆಷನ್ ಅವಧಿ ಮುಗಿದಿದೆ. ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.',
  sending: 'ಕೋಡ್ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…',
  send: 'ಕೋಡ್ ಕಳುಹಿಸಿ',
  continue: 'ಮುಂದುವರಿಸಿ',
  agreement: 'ಮುಂದುವರಿಯುವ ಮೂಲಕ ನೀವು ಒಪ್ಪುತ್ತೀರಿ',
  terms: 'ನಿಯಮಗಳನ್ನು',
  and: 'ಮತ್ತು',
  privacy: 'ಗೌಪ್ಯತಾ ನೀತಿಯನ್ನು',
  footer: '© 2026 {{brand}} · ನಿಯಮಗಳು · ಗೌಪ್ಯತೆ',
  coverage:
    'ಸೈನ್ ಇನ್ ಮತ್ತು ಪರಿಶೀಲನೆ ಈ ಭಾಷೆಯಲ್ಲಿವೆ. ಇತರ ಫ್ಲೀಟ್ ಕಾರ್ಯಗಳು ಇನ್ನೂ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿವೆ. ಮೂಲ ದಾಖಲೆಗಳು ಮತ್ತು ಹೊರಗಿನ ಸೇವೆಗಳು ತಮ್ಮ ಮೂಲ ಭಾಷೆಯನ್ನು ಉಳಿಸಿಕೊಳ್ಳುತ್ತವೆ.',
  otpRegion: 'ಒಟಿಪಿ ಪರಿಶೀಲನಾ ಫಾರ್ಮ್',
  verifyEmail: 'ನಿಮ್ಮ ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ',
  sentTo: 'ಈ ವಿಳಾಸಕ್ಕೆ ಕಳುಹಿಸಿದ 6 ಅಂಕಿಗಳ ಪರಿಶೀಲನಾ ಕೋಡ್ ನಮೂದಿಸಿ',
  emailFallback: 'ನಿಮ್ಮ ಇಮೇಲ್ ವಿಳಾಸ',
  resent: '{{email}} ಗೆ ಹೊಸ ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ.',
  codeLabel: 'ಪರಿಶೀಲನಾ ಕೋಡ್ (6 ಅಂಕಿಗಳು)',
  codeGroup: 'ಪರಿಶೀಲನಾ ಕೋಡ್ ಅಂಕಿಗಳು',
  digit: '6 ರಲ್ಲಿ ಅಂಕಿ {{position}}',
  resendWait: 'ಮತ್ತೆ ಕಳುಹಿಸಲು ಬಾಕಿ ಸಮಯ:',
  resend: 'ಕೋಡ್ ಮತ್ತೆ ಕಳುಹಿಸಿ',
  verifying: 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  verify: 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ →',
  changeEmail: '← ಇಮೇಲ್ ವಿಳಾಸ ಬದಲಿಸಿ',
  verified: 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  verifiedTitle: 'ಒಟಿಪಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  verifiedBefore: 'ನಿಮ್ಮ ಇಮೇಲ್ ವಿಳಾಸ',
  verifiedAfter: 'ಯಶಸ್ವಿಯಾಗಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಕಾರ್ಯಸ್ಥಳಕ್ಕೆ ಹೋಗಲಾಗುತ್ತಿದೆ…',
  onboarding: 'ನೋಂದಣಿ ಪ್ರಕ್ರಿಯೆ ಪೂರ್ಣಗೊಳಿಸಿ →',
  dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹೋಗಿ →',
  returnPage: 'ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ →',
  initializing: 'ಫ್ಲೀಟ್ ಸೆಷನ್ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  sessionRegion: 'ಫ್ಲೀಟ್ ಸೆಷನ್ ಪರಿಶೀಲನೆ',
  sessionThrottled:
    'ಸೆಷನ್ ಪರಿಶೀಲನೆಗೆ ತಾತ್ಕಾಲಿಕ ವಿನಂತಿ ಮಿತಿ ಇದೆ. ಬಾಕಿ ಇಮೇಲ್ ಮತ್ತು ನಮೂದಿಸಿದ ಕೋಡ್ ಉಳಿದಿವೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಕಾಯಿರಿ.',
  retryIdentity: 'ಫ್ಲೀಟ್ ಗುರುತನ್ನು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ',
  signOutFailed:
    'ಸರ್ವರ್ ಸೈನ್ ಔಟ್ ದೃಢಪಡಿಸಲಾಗಲಿಲ್ಲ. ಖಾಸಗಿ ವಿಷಯ ಮರೆಮಾಡಿರುತ್ತದೆ. ಸೈನ್ ಔಟ್ ಪೂರ್ಣಗೊಳಿಸಲು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  retrySignOut: 'ಫ್ಲೀಟ್ ಸೈನ್ ಔಟ್ ಮತ್ತೆ ಮಾಡಿ',
  errors: {
    emailRequired: 'ಇಮೇಲ್ ವಿಳಾಸ ಅಗತ್ಯ',
    emailInvalid: 'ಸರಿಯಾದ ಇಮೇಲ್ ವಿಳಾಸ ನಮೂದಿಸಿ',
    otpInvalid: 'ಪೂರ್ಣ 6 ಅಂಕಿಗಳ ಪರಿಶೀಲನಾ ಕೋಡ್ ನಮೂದಿಸಿ.',
    emailMissing: 'ಇಮೇಲ್ ವಿಳಾಸ ಇಲ್ಲ. ಸೈನ್ ಇನ್ ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ.',
    sendFailed: 'ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    resendFailed: 'ಪರಿಶೀಲನಾ ಕೋಡ್ ಮತ್ತೆ ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    verifyFailed: 'ಪರಿಶೀಲನಾ ಕೋಡ್ ಪರಿಶೀಲಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    otpRejected: 'ಪರಿಶೀಲನಾ ಕೋಡ್ ತಪ್ಪಾಗಿದೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    rateLimited: 'ಹೆಚ್ಚು ವಿನಂತಿಗಳಿವೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುವ ಮೊದಲು ಕಾಯಿರಿ.',
  },
} as const;
declare module '@vt/i18n' {
  interface AppMessageNamespaces {
    vtFleetAuth: typeof en;
  }
}
export const fleetAuthResources = defineAppMessages('vtFleetAuth', {
  en,
  hi,
  kn,
});
export type FleetAuthErrorKey = keyof typeof en.errors;
export function authErrorKey(key: unknown): FleetAuthErrorKey {
  return typeof key === 'string' &&
    Object.prototype.hasOwnProperty.call(en.errors, key)
    ? (key as FleetAuthErrorKey)
    : 'verifyFailed';
}
export function authFailure(
  error: unknown,
  fallback: FleetAuthErrorKey,
): { key: FleetAuthErrorKey; code: string } {
  const code = authDiagnostic(error);
  const key =
    code &&
    ['TOO_MANY_REQUESTS', 'RATE_LIMIT_EXCEEDED', 'RATE_LIMITED'].includes(code)
      ? 'rateLimited'
      : code &&
          [
            'INVALID_OTP',
            'OTP_EXPIRED',
            'INVALID_EMAIL_OTP',
            'INVALID_OTP_CODE',
          ].includes(code)
        ? 'otpRejected'
        : fallback;
  return { key, code: code ?? 'AUTH_REQUEST_FAILED' };
}
