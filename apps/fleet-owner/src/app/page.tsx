'use client';

import { useAuth } from '@/context/AuthContext';
import { InitialSessionLoadingScreen } from '@/components/auth';
import { Navigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';

export default function HomePage() {
  const { isInitializing, isAuthenticated } = useAuth();
  if (isInitializing) return <InitialSessionLoadingScreen />;
  return <Navigate to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN} replace />;
}
