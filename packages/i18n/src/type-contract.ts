// Compile-only assertions: never import this module from a running app.
import { getTranslator } from './index.ts';
function verifyTypes() {
  const t = getTranslator('en');
  t('common.save');
  t('scope.currentBusiness', { name: 'Original business name' });
  t('notifications.unread', { count: 2 });
  // @ts-expect-error unknown keys must not silently become English UI
  t('common.notRegistered');
  // @ts-expect-error required interpolation values must be supplied
  t('scope.currentBusiness');
  // @ts-expect-error wrong interpolation name must be rejected
  t('scope.currentBusiness', { email: 'x@example.test' });
  // @ts-expect-error fixed translator must use a supported language
  getTranslator('de');
}
void verifyTypes;
