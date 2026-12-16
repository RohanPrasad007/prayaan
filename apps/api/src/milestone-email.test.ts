import { expect, it } from 'vitest';
import { milestoneMessage, milestoneSmtpFailure } from './milestone-email.js';

it('renders a per-consignment status without claiming official proof or SMTP delivery', () => {
  const message = milestoneMessage({
    id: '42',
    attempts: 0,
    milestone: 'E_POD_AVAILABLE',
    email: 'test@example.com',
    order_id: '65afddc6-a791-40d7-a11e-b4491dbd900e',
    order_ref: 'ORD-TEST',
    consignment_ref: 'CON-TEST',
    event_at: new Date('2026-12-07T08:00:00Z'),
    email_verified: true,
    membership_active: true,
  });
  expect(message.subject).toContain('CON-TEST');
  expect(message.text).toContain('ORD-TEST');
  expect(message.text).toContain('2026-12-07T08:00:00.000Z');
  expect(message.text).toContain('after signing in');
  expect(message.text).toContain('not a government-issued certificate');
  expect(message.text).not.toContain('test@example.com');
});

it('classifies permanent recipient failures separately from retryable transport failures', () => {
  expect(milestoneSmtpFailure({ responseCode: 550 })).toEqual({
    code: 'SMTP_550',
    permanent: true,
  });
  expect(milestoneSmtpFailure({ responseCode: 421 })).toEqual({
    code: 'SMTP_421',
    permanent: false,
  });
  expect(milestoneSmtpFailure({ responseCode: 535 })).toEqual({
    code: 'SMTP_535',
    permanent: false,
  });
  expect(milestoneSmtpFailure({ code: 'ETIMEDOUT' })).toEqual({
    code: 'ETIMEDOUT',
    permanent: false,
  });
  expect(
    milestoneSmtpFailure(new Error('recipient@example.test rejected')),
  ).toEqual({
    code: 'SMTP_SEND_FAILED',
    permanent: false,
  });
});

it('renders every milestone in the recipient language while preserving source references and evidence disclaimers', () => {
  for (const language of ['en', 'hi', 'kn']) {
    for (const milestone of [
      'ORDER_CONFIRMED',
      'LOAD_RECORDED',
      'IN_TRANSIT',
      'DELIVERED',
      'E_POD_AVAILABLE',
    ]) {
      const row = {
        id: '42',
        attempts: 0,
        milestone,
        email: 'private@example.invalid',
        order_id: '65afddc6-a791-40d7-a11e-b4491dbd900e',
        order_ref: 'ORD-TEST-123',
        consignment_ref: 'CON-TEST-456',
        event_at: new Date('2026-12-07T08:00:00Z'),
        email_verified: true,
        membership_active: true,
        preferred_language: language,
      };
      const message = milestoneMessage(row);
      expect(message.subject).toContain(row.consignment_ref);
      expect(message.text).toContain(row.order_ref);
      expect(message.text).toContain(row.event_at.toISOString());
      expect(message.text).toContain(`/orders/${row.order_id}`);
      expect(message.text).not.toContain(row.email);
      expect(message.text).toContain(
        {
          en: 'not a government-issued certificate',
          hi: 'सरकारी प्रमाणपत्र नहीं',
          kn: 'ಸರ್ಕಾರ ನೀಡಿದ ಪ್ರಮಾಣಪತ್ರವಲ್ಲ',
        }[language],
      );
      if (language !== 'en')
        expect(message.subject).not.toEqual(
          milestoneMessage({ ...row, preferred_language: 'en' }).subject,
        );
    }
  }
});
