import { expect, it } from 'vitest';
import { emailOtpDeliveryContext } from './email-otp-delivery-context.js';
import { checkedEmailOtpResponse } from './email-otp-http.js';

const request = () =>
  new Request(
    'https://prayaan.example/api/auth/email-otp/send-verification-otp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'buyer@example.test', type: 'sign-in' }),
    },
  );

it("reports an awaited SMTP failure instead of Better Auth's success response", async () => {
  const result = await checkedEmailOtpResponse(request(), async () => {
    await Promise.resolve();
    emailOtpDeliveryContext.getStore()!.failed = true;
    return Response.json({ success: true });
  });
  expect(result.status).toBe(503);
  expect(await result.json()).toEqual({
    error: {
      code: 'OTP_DELIVERY_UNAVAILABLE',
      message: 'Verification code could not be sent. Please try again.',
    },
  });
});

it("preserves Better Auth's successful response and cookie", async () => {
  const result = await checkedEmailOtpResponse(
    request(),
    async () =>
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Set-Cookie': 'better-auth.session_token=token; HttpOnly',
        },
      }),
  );
  expect(result.status).toBe(200);
  expect(result.headers.get('set-cookie')).toContain(
    'better-auth.session_token',
  );
  expect(await result.json()).toEqual({ success: true });
});

it('keeps concurrent delivery outcomes separate', async () => {
  const [failed, sent] = await Promise.all([
    checkedEmailOtpResponse(request(), async () => {
      await Promise.resolve();
      emailOtpDeliveryContext.getStore()!.failed = true;
      return Response.json({ success: true });
    }),
    checkedEmailOtpResponse(request(), async () => {
      await Promise.resolve();
      return Response.json({ success: true });
    }),
  ]);
  expect([failed.status, sent.status]).toEqual([503, 200]);
});
