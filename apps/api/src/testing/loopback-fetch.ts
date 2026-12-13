/** Fixtures may replace fetch with deterministic adapters; real test HTTP stays local. */
const request = globalThis.fetch;
export function installTestFetch(allowedProviderOrigin?: string) {
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      url.origin !== allowedProviderOrigin
    )
      return Promise.reject(
        new Error(
          'Test HTTP requires a loopback endpoint or a mocked provider',
        ),
      );
    // Native fetch follows redirects internally; it would bypass this host check.
    // Test servers should expose their intended endpoint directly.
    return request(input, { ...init, redirect: 'error' });
  }) as typeof fetch;
}
installTestFetch();
