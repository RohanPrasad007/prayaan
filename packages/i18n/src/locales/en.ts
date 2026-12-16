export const en = {
  judge: {
    badge: 'Judge testing access',
    title: 'Explore as a judge',
    description:
      'Choose a judge account. No sign-in OTP is needed. Pickup and delivery PINs still apply. Use Judge-labelled businesses and listings for testing.',
    adminStaging:
      'This Admin account can view and manage all staging records, including records outside the judge test accounts.',
    unavailable:
      'Judge access is unavailable or expired. Retry later or contact the demo organiser.',
    normalLogin: 'Use normal sign-in',
    open: 'Judge demo · no login OTP',
  },
  common: {
    save: 'Save',
    cancel: 'Cancel',
    continue: 'Continue',
    back: 'Back',
    close: 'Close',
    retry: 'Try again',
    refresh: 'Refresh',
    search: 'Search',
    clear: 'Clear',
    loading: 'Loading…',
    saving: 'Saving…',
    saved: 'Saved',
    noResults: 'No results found',
    unavailable: 'Unavailable',
    optional: 'Optional',
  },
  counts: {
    suppliers_one: '{{count}} Supplier',
    suppliers_other: '{{count}} Suppliers',
    items_one: '{{count}} Item',
    items_other: '{{count}} Items',
    events_one: '{{count}} Event',
    events_other: '{{count}} Events',
    incidents_one: '{{count}} Incident',
    incidents_other: '{{count}} Incidents',
    submittedQuotes_one: '{{count}} Submitted Quote',
    submittedQuotes_other: '{{count}} Submitted Quotes',
    quotes_one: '{{count}} Quote',
    quotes_other: '{{count}} Quotes',
    records_one: '{{count}} Record',
    records_other: '{{count}} Records',
    notices_one: '{{count}} Notice',
    notices_other: '{{count}} Notices',
    lots_one: '{{count}} lot',
    lots_other: '{{count}} lots',
  },
  language: {
    adminLanguageCoverage:
      'Interface text follows this language. Original records and external services keep their source language.',
    label: 'App language',
    help: 'Choose your language.',
    saveError: 'Language could not be saved. Select it again to retry.',
  },
  auth: {
    steps: 'Staff sign-in steps',
    staffAccess: 'Staff access',
    otpHelp:
      'Enter the six-digit code. Verifying your email does not grant staff permissions.',
    sending: 'Sending code…',
    verifying: 'Verifying email…',
    challengeWaiting: 'Complete the security check before requesting a code.',
    challengeReady: 'Security check completed. You can request a code.',
    challengeFailed:
      'The security check expired or could not load. Retry it before requesting a code.',
    retryChallenge: 'Retry security check',
    codeFailed:
      'This code could not be verified. Check the latest email or request a new code after the cooldown.',
    rateLimited:
      'Too many attempts. Wait before trying again; your email is retained.',
    operations: 'Operations',
    staffSignIn: 'Staff sign in',
    welcome: 'Welcome back',
    accountHelp:
      'Use your existing {{brand}} account. Platform access is granted separately.',
    pleaseWait: 'Please wait…',
    resend: 'Resend code',
    resendWait: 'Resend code in {{seconds}}s',
    anotherEmail: 'Use another email',
    failed: 'Sign-in failed. Check your details and try again.',
    email: 'Email',
    notApproved: 'This email is not approved for {{brand}} Operations',
    sendCode: 'Send code',
    verifyCode: 'Verify code',
    code: 'Verification code',
    signIn: 'Sign in',
    signOut: 'Sign out',
    sent: 'A verification code was sent to {{email}}.',
    expired: 'Your session expired. Sign in again to continue.',
  },
  scope: {
    business: 'Selected business',
    account: 'Your account',
    currentBusiness: 'Business: {{name}}',
  },
  recovery: {
    failed: 'This action could not be completed. Refresh and try again.',
    offline: 'You are offline. Check your connection before trying again.',
    originalRecord: 'Original record',
  },
  notifications: {
    title: 'Notifications',
    markAllRead: 'Mark all read',
    unread_one: '{{count}} unread notification',
    unread_other: '{{count}} unread notifications',
  },
} as const;

export type LocaleCatalog<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : LocaleCatalog<T[K]>;
};
