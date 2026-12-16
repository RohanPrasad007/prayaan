'use client';
import { BRAND_NAME } from '@/config/brand';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
  useSyncExternalStore,
} from 'react';
import {
  LayoutDashboard,
  LifeBuoy,
  Search,
  ScrollText,
  Users,
  LogOut,
  FileCheck,
} from 'lucide-react';
import {
  adminLogoutPending,
  beginAdminLogout,
  retireAdminSession,
  subscribeAdminSession,
} from '@/lib/admin-session';
import { Button } from '@vt/ui/components/button';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales, feedbackCopy } from '@vt/i18n';
import { platformFetch, type Staff } from '@/lib/platform';

const links = [
  { href: '/dashboard', name: 'overview', icon: LayoutDashboard },
  { href: '/records', name: 'records', icon: Search },
  { href: '/review-desk', name: 'review', icon: FileCheck },
  { href: '/cases', name: 'cases', icon: LifeBuoy },
  { href: '/feedback', name: 'feedback', icon: LifeBuoy },
  { href: '/operations', name: 'operations', icon: ScrollText },
  { href: '/audit', name: 'audit', icon: ScrollText },
  { href: '/staff', name: 'staff', icon: Users },
] as const;
const StaffContext = createContext<Staff | null>(null);
export function usePlatformStaff() {
  const staff = useContext(StaffContext);
  if (!staff) throw new Error('Staff access is required');
  return staff;
}
export function PlatformShell({ children }: { children: React.ReactNode }) {
  const { t, language } = useVtNamespace('vtAdminShell');
  const locale = indianLocales[language];
  const router = useRouter();
  const path = usePathname();
  const [staff, setStaff] = useState<Staff | null>(null);
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'denied' | 'error'
  >('loading');
  const identity = useRef<Staff | null>(null);
  const checking = useRef(false);
  const sequence = useRef(0);
  const logoutBusy = useRef(false);
  const [boundary, setBoundary] = useState(0);
  const [logoutError, setLogoutError] = useState(false);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const signedOut = useSyncExternalStore(
    subscribeAdminSession,
    adminLogoutPending,
    () => false,
  );
  const resolve = useCallback(async () => {
    if (checking.current || adminLogoutPending()) return;
    checking.current = true;
    const current = sequence.current;
    setDeniedEmail(null);
    if (!identity.current) setStatus('loading');
    try {
      const { data } = await platformFetch<{ data: Staff }>('/me');
      if (current !== sequence.current) return;
      if (!data?.userId || !['ADMIN', 'SUPER_ADMIN'].includes(data.role))
        throw new Error('Invalid staff identity');
      if (
        identity.current &&
        (identity.current.userId !== data.userId ||
          identity.current.role !== data.role)
      ) {
        retireAdminSession('changed', false);
        setBoundary((value) => value + 1);
      }
      identity.current = data;
      setStaff(data);
      setStatus('ready');
    } catch (error) {
      if (current !== sequence.current) return;
      identity.current = null;
      setStaff(null);
      retireAdminSession('unavailable', false);
      const code = (error as { status?: number }).status;
      if (code === 401) {
        router.replace('/login');
        setStatus('loading');
      } else {
        setStatus(code === 403 ? 'denied' : 'error');
        if (code === 403) {
          // The denied platform response must never echo a prior staff identity.
          // Read only the currently authenticated account's own session email.
          try {
            const response = await fetch('/api/auth/get-session', {
              credentials: 'include',
              cache: 'no-store',
              signal: AbortSignal.timeout(30000),
            });
            const session = response.ok ? await response.json() : null;
            if (current !== sequence.current || adminLogoutPending()) return;
            if (typeof session?.user?.email === 'string')
              setDeniedEmail(session.user.email);
          } catch {
            /* An unavailable identity never grants access. */
          }
        }
      }
    } finally {
      checking.current = false;
    }
  }, [router]);
  const retireResolution = useCallback(() => {
    sequence.current++;
  }, []);
  useEffect(() => {
    const unsubscribe = subscribeAdminSession((reason) => {
      sequence.current++;
      identity.current = null;
      setDeniedEmail(null);
      setStaff(null);
      if (reason !== 'logout') {
        setStatus('loading');
        router.replace('/login');
      }
    });
    let mounted = true;
    void Promise.resolve().then(() => {
      if (mounted) void resolve();
    });
    const focus = () => {
      if (document.visibilityState !== 'hidden') void resolve();
    };
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      mounted = false;
      retireResolution();
      unsubscribe();
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [resolve, router, retireResolution]);
  async function signOut() {
    if (logoutBusy.current) return;
    logoutBusy.current = true;
    beginAdminLogout();
    setLogoutError(false);
    try {
      const response = await fetch('/api/auth/sign-out', {
        method: 'POST',
        credentials: 'include',
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error('Revocation failed');
      router.replace('/login');
    } catch {
      setLogoutError(true);
    } finally {
      logoutBusy.current = false;
    }
  }
  if (signedOut)
    return (
      <main lang={locale} className="mx-auto max-w-lg space-y-4 p-8">
        <LanguageSelector />
        <h1 className="text-2xl font-bold">{t('closed')}</h1>
        <p role={logoutError ? 'alert' : 'status'}>
          {logoutError ? t('logoutFailed') : t('confirming')}
        </p>
        <Button
          onClick={() => {
            void signOut();
          }}
        >
          {t('retryLogout')}
        </Button>
        <Link href="/login">{t('returnLogin')}</Link>
      </main>
    );
  if (status === 'loading')
    return (
      <div lang={locale} className="p-10" role="status">
        <LanguageSelector />
        {t('checking')}
      </div>
    );
  if (status === 'denied')
    return (
      <div
        lang={locale}
        className="mx-auto my-12 w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:my-24 sm:p-10"
      >
        <LanguageSelector />
        <h1 className="text-2xl font-bold">{t('denied')}</h1>
        <p className="mt-3 text-slate-600">
          {t('deniedHelp', { brand: BRAND_NAME })}
        </p>
        <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm break-words">
          {deniedEmail
            ? t('signedInAs', { email: deniedEmail })
            : t('identityUnavailable')}
        </p>
        <Button
          className="bg-forest mt-6 min-h-12 w-full rounded-xl px-4 py-3 text-white"
          onClick={signOut}
        >
          {t('switchAccount')}
        </Button>
      </div>
    );
  if (status === 'error')
    return (
      <div lang={locale} className="p-10">
        <LanguageSelector />
        <p role="alert">{t('unavailable')}</p>
        <Button
          onClick={() => {
            void resolve();
          }}
        >
          {t('retryAccess')}
        </Button>
      </div>
    );
  if (staff?.role !== 'SUPER_ADMIN' && (path === '/audit' || path === '/staff'))
    return (
      <div
        lang={locale}
        className="mx-auto mt-24 max-w-lg rounded-2xl border bg-white p-8"
      >
        <LanguageSelector />
        <h1 className="text-2xl font-bold">{t('superRequired')}</h1>
        <p className="mt-3 text-slate-600">
          {t('superHelp', { brand: BRAND_NAME })}
        </p>
        <Link
          href="/dashboard"
          className="text-forest mt-6 inline-block font-semibold"
        >
          {t('returnOverview')}
        </Link>
      </div>
    );
  return (
    <div className="min-h-screen lg:flex">
      <a
        href="#admin-main"
        lang={locale}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-4"
      >
        {t('skip')}
      </a>
      <aside
        lang={locale}
        className="border-b border-slate-200 bg-white lg:min-h-screen lg:w-64 lg:border-r lg:border-b-0"
      >
        <div className="flex items-center justify-between gap-3 p-5 lg:block">
          <Link
            href="/dashboard"
            className="text-forest min-w-0 text-xl font-extrabold tracking-tight break-words"
          >
            {BRAND_NAME}{' '}
            <span className="text-ink font-normal">{t('operations')}</span>
          </Link>
          <span className="text-forest rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold tracking-wider uppercase">
            {t('internal')}
          </span>
        </div>
        <nav
          aria-label={t('navigation')}
          className="grid grid-cols-2 gap-1 px-3 pb-3 sm:grid-cols-3 lg:block lg:space-y-1"
        >
          {links
            .filter(
              (item) =>
                !['/audit', '/staff'].includes(item.href) ||
                staff?.role === 'SUPER_ADMIN',
            )
            .map(({ href, name, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={
                  path === href ||
                  path.startsWith(`${href}/`) ||
                  (href === '/review-desk' &&
                    (path.startsWith('/document-reviews') ||
                      path.startsWith('/verifications')))
                    ? 'page'
                    : undefined
                }
                className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${path === href || path.startsWith(`${href}/`) || (href === '/review-desk' && (path.startsWith('/document-reviews') || path.startsWith('/verifications'))) ? 'text-forest bg-emerald-50' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <Icon size={17} className="shrink-0" />
                <span className="min-w-0 break-words">
                  {href === '/feedback'
                    ? feedbackCopy(language).title
                    : t(`nav.${name}`)}
                </span>
              </Link>
            ))}
        </nav>
        <div className="border-t p-4 text-xs text-slate-500 lg:mt-10">
          <div className="text-ink truncate font-semibold">
            {staff?.email || staff?.userId}
          </div>
          <div className="mt-1">
            {staff?.role === 'SUPER_ADMIN' ? t('superAdmin') : t('admin')}
          </div>
          <div className="mt-3">
            <LanguageSelector />
            <p className="mt-2">{t('coverage')}</p>
          </div>
          <Button
            onClick={signOut}
            className="text-forest mt-4 flex items-center gap-2 text-sm font-semibold"
          >
            <LogOut size={15} /> {t('signOut')}
          </Button>
        </div>
      </aside>
      <main
        id="admin-main"
        tabIndex={-1}
        className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12"
      >
        <StaffContext.Provider value={staff}>
          <div key={boundary} className="mx-auto max-w-6xl">
            {children}
          </div>
        </StaffContext.Provider>
      </main>
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="mb-8">
      <p className="text-forest text-xs font-bold tracking-[.2em] uppercase">
        {eyebrow}
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-slate-600">{description}</p>
    </header>
  );
}
export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}
