/** French messages. Native-speaker review required before release (G-268). */
import type { en } from './en';

export const fr: Record<keyof typeof en, string> = {
  'app.name': 'DeMonaco',
  'checkin.button': 'Je vais bien',
  'checkin.reminder.title': "C'est l'heure de confirmer",
  'checkin.reminder.body': 'Appuyez sur « Je vais bien » pour nous rassurer.',
  'alert.allClear': '{name} a confirmé. Tout va bien.',
  'onboarding.welcome': 'Bienvenue sur DeMonaco',
};
