export function safeVendorRedirect(value: string | null): string {
  try {
    if (!value?.startsWith('/')) return '/dashboard';
    const target = new URL(value, 'https://vt.invalid');
    if (
      target.origin !== 'https://vt.invalid' ||
      ['/', '/login', '/register', '/onboarding'].includes(target.pathname)
    )
      return '/dashboard';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/dashboard';
  }
}
