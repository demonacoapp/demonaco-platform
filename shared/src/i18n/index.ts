/**
 * i18n entry. ALL user-facing text goes through these message tables
 * (English, French, Spanish). No hard-coded strings in mobile/web/server.
 * The `Record<keyof typeof en, ...>` types on fr/es make a missing key a
 * compile error — EN/FR/ES parity is enforced by the type checker.
 */
import { en } from './en';
import { fr } from './fr';
import { es } from './es';
import type { Locale } from '../enums';

export const messages = { en, fr, es } as const;
export type MessageKey = keyof typeof en;

export function t(locale: Locale, key: MessageKey): string {
  return messages[locale][key] ?? en[key];
}
