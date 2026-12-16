export type NotificationLanguage = 'en' | 'hi' | 'kn';
export declare function localizeSystemNotification(
  input: {
    kind?: string;
    title: string;
    body: string;
  },
  language: NotificationLanguage,
): { title: string; body: string; original: boolean };
export declare function pushNotificationFallback(
  language: NotificationLanguage,
  brand: string,
): { title: string; body: string };
