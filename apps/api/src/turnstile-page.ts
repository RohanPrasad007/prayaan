import { randomBytes } from 'node:crypto';

export function turnstileChallengePage(
  siteKey: string,
  productName = 'VT',
): {
  html: string;
  contentSecurityPolicy: string;
} {
  const nonce = randomBytes(16).toString('base64');
  const encodedSiteKey = JSON.stringify(siteKey).replaceAll('<', '\\u003c');
  const encodedName = JSON.stringify(productName).replaceAll('<', '\\u003c');
  const titleName = productName.replace(
    /[&<>"']/g,
    (value) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        value
      ]!,
  );
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${titleName} sign-in challenge</title>
<style>body{font:16px system-ui,sans-serif;max-width:28rem;margin:3rem auto;padding:0 1.25rem;color:#202020}#status{margin-top:1rem}h1{font-size:1.35rem}</style>
<script nonce="${nonce}">
  window.vtTurnstileLoaded = function () {
    turnstile.render('#challenge', {
      sitekey: ${encodedSiteKey}, action: 'email_otp', size: 'flexible',
      'response-field': false,
      callback: function (token) {
        if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VT_TURNSTILE_TOKEN', token: token }));
          document.getElementById('status').textContent = 'Challenge complete. Return to ' + ${encodedName} + '.';
        } else {
          document.getElementById('status').textContent = 'Open this challenge inside the ' + ${encodedName} + ' driver app.';
        }
      },
      'expired-callback': function () {
        document.getElementById('status').textContent = 'Challenge expired. Complete it again.';
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VT_TURNSTILE_EXPIRED' }));
      },
      'error-callback': function () {
        document.getElementById('status').textContent = 'Challenge unavailable. Try again.';
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'VT_TURNSTILE_ERROR' }));
      }
    });
  };
</script>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&amp;onload=vtTurnstileLoaded" async defer></script>
</head><body><h1>Confirm this sign-in request</h1><p>Complete the security check to request an email sign-in code.</p>
<div id="challenge"></div><p id="status" role="status" aria-live="polite"></p></body></html>`;
  return {
    html,
    contentSecurityPolicy: `default-src 'none'; script-src 'nonce-${nonce}' https://challenges.cloudflare.com; style-src 'unsafe-inline'; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; img-src https://challenges.cloudflare.com data:; base-uri 'none'; form-action 'none'`,
  };
}
