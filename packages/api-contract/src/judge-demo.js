/** Fixed synthetic identities only. The API independently verifies provisioning,
 * scope, installation expiry and account status before issuing a session. */
export function isJudgeDemoEmail(value) {
  return /^(buyer-a|buyer-b|seller-a|seller-b|fleet|driver|admin)@judge\.prayaan\.invalid$/.test(
    value.trim().toLowerCase(),
  );
}
