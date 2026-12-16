import { localizeSystemNotification } from '@vt/api-contract/notification-localization';
import {
  notificationCopy,
  poolRouteNotificationVariants,
} from './notificationCopy';
import { hindiCopy } from './catalog';
import { kannadaCopy } from './kannada';

it('localizes every canonical server notification and route variant with the existing reviewed-source identity', () => {
  for (const [kind, content] of [
    ...Object.entries(notificationCopy),
    ...Object.values(poolRouteNotificationVariants).map(
      (value) => ['POOL_ROUTE_UPDATED', value] as const,
    ),
  ]) {
    const source = Object.freeze({ kind, ...content });
    for (const language of ['en', 'hi', 'kn'] as const) {
      const rendered = localizeSystemNotification(source, language);
      const dictionary: Readonly<Record<string, string>> | undefined =
        language === 'hi'
          ? hindiCopy
          : language === 'kn'
            ? kannadaCopy
            : undefined;
      expect(rendered.title).toBe(
        dictionary ? dictionary[content.title] : content.title,
      );
      expect(rendered.body).toBe(
        dictionary ? dictionary[content.body] : content.body,
      );
      expect(rendered.original).toBe(false);
      expect(source.title).toBe(content.title);
    }
  }
});

it('preserves original customer messages and refuses to treat a generic-looking prefix as a full system template', () => {
  const source = {
    kind: 'ORDER_PLACED',
    title: 'Original <customer>',
    body: 'System alert for event ORDER_PLACED — original customer note',
  };
  expect(localizeSystemNotification(source, 'kn')).toEqual({
    title: source.title,
    body: source.body,
    original: true,
  });
  expect(
    localizeSystemNotification(
      { kind: '__proto__', title: source.title, body: source.body },
      'hi',
    ).body,
  ).toBe(source.body);
});
