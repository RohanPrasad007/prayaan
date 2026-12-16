import { isJudgeDemoEmail } from '@vt/api-contract/judge-demo';
export { isJudgeDemoEmail };

/** Returns false for ordinary accounts so their existing OTP flow can continue.
 * Demo failures throw: never send an OTP or pretend a session was established. */
export async function signInJudgeEmail(
  prefix: string,
  email: string,
): Promise<boolean> {
  if (!isJudgeDemoEmail(email)) return false;
  const response = await fetch(`${prefix}/judge-sign-in`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
    signal: AbortSignal.timeout(30000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.user?.id || body.synthetic !== true)
    throw new Error(
      body.message || body.error?.message || 'Demo sign-in is not available.',
    );
  return true;
}
