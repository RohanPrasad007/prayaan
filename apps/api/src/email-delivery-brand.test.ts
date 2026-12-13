import { afterEach, expect, it, vi } from 'vitest';

const { sendMail, createTransport } = vi.hoisted(() => ({
  sendMail: vi.fn(),
  createTransport: vi.fn(),
}));
vi.mock('nodemailer', () => ({ default: { createTransport } }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

it('uses the email override for both OTP purposes and every milestone while preserving the mailbox and Message-ID domain', async () => {
  vi.stubEnv('APP_NAME', 'Application');
  vi.stubEnv('BRAND_NAME', 'Business');
  vi.stubEnv('EMAIL_PRODUCT_NAME', 'Mail, Product & Co');
  vi.stubEnv('SMTP_HOST', 'smtp.example.test');
  vi.stubEnv('SMTP_PORT', '587');
  vi.stubEnv('SMTP_USER', 'sender@example.test');
  vi.stubEnv('SMTP_PASSWORD', 'fixture-password');
  vi.stubEnv('SMTP_FROM', 'sender@example.test');
  vi.stubEnv('VENDOR_WEB_ORIGIN', 'https://vendor.example.test');
  vi.resetModules();
  sendMail.mockResolvedValue({
    accepted: ['recipient@example.test'],
    messageId: 'fixture-id',
  });
  createTransport.mockReturnValue({ sendMail });
  const { sendEmailOtp } = await import('./email-otp-delivery.js');
  const { sendMilestoneEmail } = await import('./milestone-email.js');
  for (const purpose of ['sign-in', 'action confirmation'] as const) {
    await sendEmailOtp(
      'recipient@example.test',
      '123456',
      {
        host: 'smtp.example.test',
        port: 587,
        user: 'sender@example.test',
        password: 'fixture-password',
        from: 'sender@example.test',
      },
      purpose,
    );
    const mail = sendMail.mock.lastCall![0];
    expect(mail.from).toEqual({
      address: 'sender@example.test',
      name: 'Mail, Product & Co',
    });
    expect(mail.subject).toBe(
      purpose === 'sign-in'
        ? 'Your Mail, Product & Co sign-in code'
        : 'Confirm your Mail, Product & Co action',
    );
    expect(mail.text).toContain(`Mail, Product & Co ${purpose} code`);
    expect(mail.html).toContain('Mail, Product &amp; Co verification');
  }
  for (const milestone of [
    'ORDER_CONFIRMED',
    'LOAD_RECORDED',
    'IN_TRANSIT',
    'DELIVERED',
    'E_POD_AVAILABLE',
  ]) {
    await sendMilestoneEmail({
      id: '42',
      attempts: 0,
      milestone,
      email: 'recipient@example.test',
      order_id: 'fixture-order',
      order_ref: 'ORD-FIXTURE',
      consignment_ref: 'CON-FIXTURE',
      event_at: new Date('2026-12-12T00:00:00Z'),
      email_verified: true,
      membership_active: true,
    });
    const mail = sendMail.mock.lastCall![0];
    expect(mail.from).toEqual({
      address: 'sender@example.test',
      name: 'Mail, Product & Co',
    });
    expect(mail.subject).toMatch(/^Mail, Product & Co:/);
    expect(mail.text).toContain('a Mail, Product & Co status record');
    expect(mail.text).not.toContain('Application');
    expect(mail.text).toContain(
      'https://vendor.example.test/orders/fixture-order',
    );
    expect(mail.messageId).toBe('<vt-milestone-42@example.test>');
  }
  expect(createTransport).toHaveBeenCalledWith(
    expect.objectContaining({
      requireTLS: true,
      auth: { user: 'sender@example.test', pass: 'fixture-password' },
    }),
  );
});
