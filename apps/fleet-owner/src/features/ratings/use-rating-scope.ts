import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
export function useRatingScope() {
  const { session } = useAuth();
  return {
    userId: session?.user?.userId ?? session?.userId ?? '',
    businessId: apiOwnerRepository.getActiveBusinessId() || '',
  };
}
