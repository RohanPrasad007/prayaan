/** Better Auth 1.7 emits X-Retry-After. Supply the standard header as well. */
export function withAuthRetryHeader(
  handler: (request: Request) => Promise<Response>,
) {
  return async (request: Request) => {
    const response = await handler(request);
    if (response.status !== 429) return response;
    const headers = new Headers(response.headers);
    const seconds = headers.get('Retry-After') ?? headers.get('X-Retry-After');
    if (seconds && /^\d+$/.test(seconds)) headers.set('Retry-After', seconds);
    headers.set('Cache-Control', 'no-store');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}
