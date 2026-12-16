import { isJudgeDemoEmail } from '@vt/api-contract/judge-demo';
import { mobileApi } from './apiClient';
import {
  isCredentialStorageAvailable,
  SECURE_STORAGE_UPDATE_MESSAGE,
} from './credentialStorage';
import { useAuthStore } from '@/src/stores/useAuthStore';

/** Native and web both use real Driver credentials and the normal session resolver. */
export async function signInJudgeDriver(email: string) {
  if (!isJudgeDemoEmail(email))
    throw new Error('Use the designated demo email');
  if (!isCredentialStorageAvailable())
    throw new Error(SECURE_STORAGE_UPDATE_MESSAGE);
  useAuthStore.getState().beginSignIn();
  await mobileApi.clearCookie();
  const generation = mobileApi.getSessionGeneration();
  await mobileApi.post('/api/auth/driver/judge-sign-in', {
    email: email.trim().toLowerCase(),
  });
  mobileApi.assertSessionGeneration(generation);
  await mobileApi.post('/api/v1/driver/session', {});
  mobileApi.assertSessionGeneration(generation);
  const resolved = await useAuthStore.getState().resolveSession();
  if (
    !resolved.targetRoute ||
    resolved.status === 'error' ||
    resolved.status === 'signed_out'
  )
    throw new Error(
      resolved.error?.message || 'Judge Driver session could not be restored',
    );
  return resolved.targetRoute;
}
