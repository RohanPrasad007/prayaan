import { z } from 'zod';
import type { RequestHandler } from 'express';
import { AsyncLocalStorage } from 'node:async_hooks';

/** Public presentation only; never an identity, permission or business selector. */
export const presentationLanguage = z.enum(['en', 'hi', 'kn']);
export type PresentationLanguage = z.infer<typeof presentationLanguage>;
export const requestPresentationLanguage =
  new AsyncLocalStorage<PresentationLanguage>();
export const languagePreferenceInput = z
  .object({ language: presentationLanguage })
  .strict();
export const presentationLocales = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
} as const;
export function resolvePresentationLanguage(
  value: unknown,
): PresentationLanguage {
  if (typeof value !== 'string') return 'en';
  const normalized = value.trim().toLowerCase();
  for (const language of presentationLanguage.options)
    if (
      normalized === language ||
      normalized === presentationLocales[language].toLowerCase()
    )
      return language;
  return 'en';
}

export const presentationLanguageMiddleware: RequestHandler = (
  request,
  _response,
  next,
) =>
  requestPresentationLanguage.run(
    resolvePresentationLanguage(request.header('X-VT-Language')),
    next,
  );

const en = {
  signInSubject: 'Your {{brand}} sign-in code',
  actionSubject: 'Confirm your {{brand}} action',
  signInText:
    'Your {{brand}} sign-in code is {{code}}. It expires in 5 minutes. If you did not request this code, ignore this email.',
  actionText:
    'Your {{brand}} action confirmation code is {{code}}. It expires in 5 minutes. If you did not request this code, ignore this email.',
  heading: '{{brand}} verification',
  signInInstruction: 'Use this code to sign in:',
  actionInstruction: 'Use this code to confirm your action:',
  expiry:
    'The code expires in 5 minutes. If you did not request it, ignore this email.',
};
type Copy = { [K in keyof typeof en]: string };
const hi: Copy = {
  signInSubject: 'आपका {{brand}} साइन-इन कोड',
  actionSubject: 'अपनी {{brand}} कार्रवाई की पुष्टि करें',
  signInText:
    'आपका {{brand}} साइन-इन कोड {{code}} है। यह 5 मिनट में समाप्त हो जाएगा। यदि आपने यह कोड नहीं माँगा, तो इस ईमेल को अनदेखा करें।',
  actionText:
    'आपकी {{brand}} कार्रवाई की पुष्टि का कोड {{code}} है। यह 5 मिनट में समाप्त हो जाएगा। यदि आपने यह कोड नहीं माँगा, तो इस ईमेल को अनदेखा करें।',
  heading: '{{brand}} सत्यापन',
  signInInstruction: 'साइन इन करने के लिए इस कोड का उपयोग करें:',
  actionInstruction: 'अपनी कार्रवाई की पुष्टि के लिए इस कोड का उपयोग करें:',
  expiry:
    'यह कोड 5 मिनट में समाप्त हो जाएगा। यदि आपने इसे नहीं माँगा, तो इस ईमेल को अनदेखा करें।',
};
const kn: Copy = {
  signInSubject: 'ನಿಮ್ಮ {{brand}} ಸೈನ್-ಇನ್ ಕೋಡ್',
  actionSubject: 'ನಿಮ್ಮ {{brand}} ಕ್ರಿಯೆಯನ್ನು ದೃಢೀಕರಿಸಿ',
  signInText:
    'ನಿಮ್ಮ {{brand}} ಸೈನ್-ಇನ್ ಕೋಡ್ {{code}}. ಇದು 5 ನಿಮಿಷಗಳಲ್ಲಿ ಅವಧಿ ಮೀರುತ್ತದೆ. ನೀವು ಈ ಕೋಡ್ ಕೇಳದಿದ್ದರೆ, ಈ ಇಮೇಲ್ ಅನ್ನು ನಿರ್ಲಕ್ಷಿಸಿ.',
  actionText:
    'ನಿಮ್ಮ {{brand}} ಕ್ರಿಯೆಯ ದೃಢೀಕರಣ ಕೋಡ್ {{code}}. ಇದು 5 ನಿಮಿಷಗಳಲ್ಲಿ ಅವಧಿ ಮೀರುತ್ತದೆ. ನೀವು ಈ ಕೋಡ್ ಕೇಳದಿದ್ದರೆ, ಈ ಇಮೇಲ್ ಅನ್ನು ನಿರ್ಲಕ್ಷಿಸಿ.',
  heading: '{{brand}} ಪರಿಶೀಲನೆ',
  signInInstruction: 'ಸೈನ್ ಇನ್ ಮಾಡಲು ಈ ಕೋಡ್ ಬಳಸಿ:',
  actionInstruction: 'ನಿಮ್ಮ ಕ್ರಿಯೆಯನ್ನು ದೃಢೀಕರಿಸಲು ಈ ಕೋಡ್ ಬಳಸಿ:',
  expiry:
    'ಈ ಕೋಡ್ 5 ನಿಮಿಷಗಳಲ್ಲಿ ಅವಧಿ ಮೀರುತ್ತದೆ. ನೀವು ಇದನ್ನು ಕೇಳದಿದ್ದರೆ, ಈ ಇಮೇಲ್ ಅನ್ನು ನಿರ್ಲಕ್ಷಿಸಿ.',
};
/** Bundled draft copy; fluent review is required before language acceptance. */
export const otpLanguageCopy = { en, hi, kn };
export function otpMessageCopy(language: unknown, brand: string, code: string) {
  const resolved = resolvePresentationLanguage(language);
  const values: Record<string, string> = { brand, code };
  return Object.fromEntries(
    Object.entries(otpLanguageCopy[resolved]).map(([key, value]) => [
      key,
      value.replace(
        /\{\{(brand|code)\}\}/g,
        (_, name: string) => values[name]!,
      ),
    ]),
  ) as Copy;
}
