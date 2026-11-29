import { flushSync } from 'react-dom';
import i18n from '@/lib/i18n';

/**
 * Switch VI <-> EN with a cross-fade (View Transitions API) instead of the text
 * snapping, like the theme switch. Without the API, or with animations off in
 * Settings, the language just changes.
 */
export function switchLanguage(motionEnabled = true) {
  const next = i18n.language === 'vi' ? 'en' : 'vi';
  if (!document.startViewTransition || !motionEnabled) {
    i18n.changeLanguage(next);
    return;
  }
  document.documentElement.classList.add('is-transitioning');
  const transition = document.startViewTransition(() => {
    flushSync(() => i18n.changeLanguage(next));
  });
  transition.finished.finally(() => {
    document.documentElement.classList.remove('is-transitioning');
  });
}
