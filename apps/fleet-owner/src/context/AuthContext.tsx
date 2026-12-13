import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import { AuthSession } from '@/repositories';
import { authService } from '@/services';
import { fleetIdentityKey } from '@/api/fleet-session-identity';
import {
  createSessionRefreshGate,
  throttleSeconds,
  SessionThrottleError,
} from '@vt/ui/lib/session-refresh';

export interface AuthContextType {
  isInitializing: boolean;
  isAuthenticated: boolean;
  isExpired: boolean;
  session: AuthSession | null;
  error: string | null;
  canRetrySession: boolean;
  isSessionThrottled?: boolean;
  sessionRetryAt?: number;
  isSigningOut: boolean;
  signOutError: string | null;
  resolveSession: (preferredBusinessId?: string) => Promise<boolean>;
  setSession: (session: AuthSession) => void;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

export const AuthProvider: React.FC<{
  children: React.ReactNode;
  onSessionBoundary?: () => void;
}> = ({ children, onSessionBoundary }) => {
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [session, setSessionState] = useState<AuthSession | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isExpired, setIsExpired] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [privateBoundary, setPrivateBoundary] = useState(0);
  const generation = useRef(0);
  const currentSession = useRef<AuthSession | null>(null);
  const activeResolution = useRef<number | null>(null);
  const logoutRequested = useRef(false);
  const logoutInFlight = useRef(false);
  const refreshGate = useRef(createSessionRefreshGate());
  const throttled = useRef(false);
  const [isSessionThrottled, setIsSessionThrottled] = useState(false);
  const [sessionRetryAt, setSessionRetryAt] = useState(0);
  useEffect(() => {
    if (!sessionRetryAt) return;
    const timer = setTimeout(
      () => setSessionRetryAt(0),
      Math.max(0, sessionRetryAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [sessionRetryAt]);
  const [canRetrySession, setCanRetrySession] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const runResolution = useCallback(
    async (
      preferredBusinessId?: string,
      background = false,
    ): Promise<boolean> => {
      if (logoutInFlight.current || logoutRequested.current) return false;
      if (activeResolution.current !== null && !preferredBusinessId)
        return false;
      if (!refreshGate.current.begin(background)) return false;
      const current = ++generation.current;
      activeResolution.current = current;
      const previous = currentSession.current;
      const preserve = background || throttled.current;
      if (!preserve) {
        setIsInitializing(true);
        currentSession.current = null;
        setSessionState(null);
        setIsAuthenticated(false);
        onSessionBoundary?.();
      }
      const clearResolvedIdentity = () => {
        throttled.current = false;
        setIsSessionThrottled(false);
        currentSession.current = null;
        setSessionState(null);
        setIsAuthenticated(false);
        if (preserve && previous) onSessionBoundary?.();
      };
      const pause = (reason: unknown) => {
        const seconds = throttleSeconds(reason);
        if (seconds === null) return false;
        throttled.current = true;
        setIsSessionThrottled(true);
        setSessionRetryAt(refreshGate.current.throttle(reason));
        setIsAuthenticated(false);
        setIsExpired(false);
        setCanRetrySession(true);
        setError(new SessionThrottleError(seconds).message);
        return true;
      };
      try {
        const res = await authService.resolveSession(preferredBusinessId, {
          background: preserve,
        });
        if (current !== generation.current) return false;
        if (res.success && res.data) {
          if (
            preserve &&
            fleetIdentityKey(previous) !== fleetIdentityKey(res.data)
          ) {
            if (previous) setPrivateBoundary((value) => value + 1);
            onSessionBoundary?.();
          }
          currentSession.current = res.data;
          throttled.current = false;
          setIsSessionThrottled(false);
          setSessionRetryAt(0);
          setSessionState(res.data);
          setIsAuthenticated(true);
          setIsExpired(false);
          setError(null);
          setCanRetrySession(false);
          return true;
        }
        if (pause(res)) return false;
        clearResolvedIdentity();
        setIsExpired(Boolean(res.isExpired));
        setError(res.error || null);
        setCanRetrySession(res.retryable === true);
        return false;
      } catch (err: unknown) {
        if (current !== generation.current) return false;
        if (pause(err)) return false;
        clearResolvedIdentity();
        setIsExpired(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to resolve Fleet identity',
        );
        setCanRetrySession(true);
        return false;
      } finally {
        if (current === generation.current) {
          activeResolution.current = null;
          setIsInitializing(false);
        }
      }
    },
    [onSessionBoundary],
  );
  const resolveSession = useCallback(
    (preferredBusinessId?: string) => runResolution(preferredBusinessId),
    [runResolution],
  );

  const retireResolution = useCallback(() => {
    generation.current++;
    activeResolution.current = null;
  }, []);
  useEffect(() => {
    void resolveSession();
    const refresh = () => {
      if (document.visibilityState !== 'hidden')
        void runResolution(undefined, true);
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      retireResolution();
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [resolveSession, runResolution, retireResolution]);

  const setSession = useCallback(
    (newSession: AuthSession) => {
      refreshGate.current.reset();
      throttled.current = false;
      setIsSessionThrottled(false);
      setSessionRetryAt(0);
      logoutRequested.current = false;
      generation.current++;
      activeResolution.current = null;
      if (
        currentSession.current &&
        fleetIdentityKey(currentSession.current) !==
          fleetIdentityKey(newSession)
      )
        setPrivateBoundary((value) => value + 1);
      currentSession.current = newSession;
      onSessionBoundary?.();
      setIsInitializing(false);
      setIsSigningOut(false);
      setSessionState(newSession);
      setIsAuthenticated(true);
      setIsExpired(false);
      setError(null);
      setSignOutError(null);
      setCanRetrySession(false);
    },
    [onSessionBoundary],
  );

  const signOut = useCallback(async () => {
    if (logoutInFlight.current) return;
    throttled.current = false;
    setIsSessionThrottled(false);
    setSessionRetryAt(0);
    logoutInFlight.current = true;
    logoutRequested.current = true;
    setIsSigningOut(true);
    setSignOutError(null);
    const current = ++generation.current;
    activeResolution.current = null;
    currentSession.current = null;
    onSessionBoundary?.();
    setSessionState(null);
    setIsAuthenticated(false);
    setIsInitializing(false);
    try {
      await authService.signOut();
      if (current !== generation.current) return;
      setSessionState(null);
      setIsAuthenticated(false);
      setIsExpired(false);
      setError(null);
    } catch (err: any) {
      if (current !== generation.current) throw err;
      setError(err?.message || 'Failed to sign out');
      setCanRetrySession(true);
      setSignOutError(
        'Fleet sign-out could not be confirmed. Private local data is cleared; retry to revoke the server session.',
      );
      throw err;
    } finally {
      logoutInFlight.current = false;
      if (current === generation.current) setIsSigningOut(false);
    }
  }, [onSessionBoundary]);

  const value = useMemo(
    () => ({
      isInitializing,
      isAuthenticated,
      isExpired,
      session,
      error,
      canRetrySession,
      isSessionThrottled,
      sessionRetryAt,
      isSigningOut,
      signOutError,
      resolveSession,
      setSession,
      signOut,
    }),
    [
      isInitializing,
      isAuthenticated,
      isExpired,
      session,
      error,
      canRetrySession,
      isSessionThrottled,
      sessionRetryAt,
      isSigningOut,
      signOutError,
      resolveSession,
      setSession,
      signOut,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      <React.Fragment key={privateBoundary}>{children}</React.Fragment>
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    // Fallback for tests rendering components outside of AuthProvider
    return {
      isInitializing: false,
      isAuthenticated: authService.isAuthenticated(),
      isExpired: false,
      session: null,
      error: null,
      canRetrySession: false,
      isSigningOut: false,
      signOutError: null,
      resolveSession: async () => authService.isAuthenticated(),
      setSession: () => {},
      signOut: () => authService.signOut(),
    };
  }
  return context;
};
