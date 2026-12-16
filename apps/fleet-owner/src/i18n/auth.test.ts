import { describe, it, expect, vi, afterEach } from 'vitest';
import { createTextI18n, languages } from '@vt/i18n';
import { authErrorKey, authFailure, fleetAuthResources } from './auth';
import { authDiagnostic } from '../lib/auth-diagnostic';
import { AuthService } from '@/services/auth.service';
import { apiAuthRepository } from '@/api/repositories/apiAuth.repository';

afterEach(() => vi.restoreAllMocks());
function compileOnlyContract() {
  const t = createTextI18n('en', fleetAuthResources).getFixedT(
    'en',
    'vtFleetAuth',
  );
  // @ts-expect-error unknown Fleet message keys cannot silently fall back
  t('notRegistered');
  // @ts-expect-error a resend notice requires its original recipient
  t('resent');
  // @ts-expect-error a digit label requires the declared position placeholder
  t('digit', { index: 1 });
}
void compileOnlyContract;
describe('actual Fleet auth catalogue and protocol error presentation', () => {
  it('has complete locale/interpolation parity and preserves original brand/email and ASCII code semantics', () => {
    const titles = new Set();
    for (const language of languages) {
      const t = createTextI18n(language, fleetAuthResources).getFixedT(
        language,
        'vtFleetAuth',
      );
      titles.add(t('signIn'));
      expect(t('resent', { email: 'Original_name@example.test' })).toContain(
        'Original_name@example.test',
      );
      expect(t('footer', { brand: 'Original_Brand' })).toContain(
        'Original_Brand',
      );
      expect(t('digit', { position: 3 })).toContain('3');
      expect(t('errors.rateLimited')).not.toBe('errors.rateLimited');
    }
    expect(titles.size).toBe(3);
  });
  it('maps bounded protocol identities, rejects untrusted message text and safely defaults unknown keys', () => {
    expect(
      authFailure(
        { code: 'RATE_LIMIT_EXCEEDED', error: 'secret' },
        'sendFailed',
      ),
    ).toEqual({ key: 'rateLimited', code: 'RATE_LIMIT_EXCEEDED' });
    expect(authFailure({ code: 'INVALID_OTP' }, 'verifyFailed').key).toBe(
      'otpRejected',
    );
    expect(
      authFailure(
        {
          error: 'OTP expired but untrusted prose',
          code: 'SECRET user@example.test',
        },
        'verifyFailed',
      ),
    ).toEqual({ key: 'verifyFailed', code: 'AUTH_REQUEST_FAILED' });
    expect(
      authDiagnostic({ backendCode: 'BACKEND_CODE', code: 'SERVER_ERROR' }),
    ).toBe('BACKEND_CODE');
    expect(authErrorKey('__proto__')).toBe('verifyFailed');
    expect(authErrorKey('emailRequired')).toBe('emailRequired');
  });
  it('preserves original service failure messages while adding only safe code metadata', async () => {
    vi.spyOn(apiAuthRepository, 'sendCode').mockRejectedValue(
      Object.assign(new Error('Original send failure'), {
        code: 'RATE_LIMIT_EXCEEDED',
      }),
    );
    vi.spyOn(apiAuthRepository, 'verifyOtp').mockRejectedValue(
      Object.assign(new Error('Original verify failure'), {
        code: 'INVALID_OTP',
      }),
    );
    const service = new AuthService(apiAuthRepository);
    expect(
      await service.sendVerificationCode('original@example.test'),
    ).toMatchObject({
      success: false,
      error: 'Original send failure',
      code: 'RATE_LIMIT_EXCEEDED',
    });
    expect(
      await service.verifyOtp('123456', 'original@example.test'),
    ).toMatchObject({
      success: false,
      error: 'Original verify failure',
      code: 'INVALID_OTP',
    });
  });
});
