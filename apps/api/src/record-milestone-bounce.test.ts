import { expect, it } from 'vitest';
import {
  legacyMilestoneDeliveryId,
  recordMilestoneBounce,
} from './record-milestone-bounce.js';

it('accepts only a matching VT Message-ID and verified hard-bounce input', async () => {
  expect(
    legacyMilestoneDeliveryId('<vt-milestone-42@vt.example>', 'vt.example'),
  ).toBe('42');
  expect(
    legacyMilestoneDeliveryId('<vt-milestone-42@other.example>', 'vt.example'),
  ).toBeNull();
  expect(
    legacyMilestoneDeliveryId('user@example.test', 'vt.example'),
  ).toBeNull();
  await expect(
    recordMilestoneBounce({
      messageId: '<vt-milestone-42@example.test>',
      smtpCode: 450,
      evidenceRef: 'dsn-1',
    }),
  ).rejects.toThrow('PERMANENT_DELIVERY_STATUS_REQUIRED');
  await expect(
    recordMilestoneBounce({
      messageId: '<vt-milestone-42@example.test>',
      smtpCode: '4.1.2',
      evidenceRef: 'dsn-1',
    }),
  ).rejects.toThrow('PERMANENT_DELIVERY_STATUS_REQUIRED');
  await expect(
    recordMilestoneBounce({
      messageId: '<vt-milestone-42@example.test>',
      smtpCode: 550,
      evidenceRef: 'invalid\nreference',
    }),
  ).rejects.toThrow('BOUNCE_EVIDENCE_REQUIRED');
});
