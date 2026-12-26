/**
 * DeMonaco domain value-lists — the single source of truth.
 * Mirror of doc 03 §3.1 "Current value lists (consolidated, v3.11)".
 *
 * ⚠️ Edit ONLY here, in demonaco-platform. This ships as the @demonacoapp/shared
 * package; the app repos install it (never hand-edit the installed copy).
 * These string unions are the API contract between app and server — keeping
 * one source prevents drift on the alert path.
 */

export const LOCALES = ['en', 'fr', 'es'] as const;
export type Locale = (typeof LOCALES)[number];

export const MEMBER_STATUS = [
  'onboarding',
  'active',
  'away',
  'paused_payment',
  'paused_member',
  'paused_admin',
  'passed_away',
  'deleted',
] as const;
export type MemberStatus = (typeof MEMBER_STATUS)[number];

export const WINDOW_STATUS = [
  'scheduled',
  'reminded',
  'second_reminded',
  'satisfied',
  'missed',
  'skipped_away',
] as const;
export type WindowStatus = (typeof WINDOW_STATUS)[number];

export const ALERT_TYPE = [
  'missed',
  'sos',
  'silent_help',
  'lone_worker',
  'wellness_missed_day',
] as const;
export type AlertType = (typeof ALERT_TYPE)[number];

export const ALERT_STATUS = [
  'open',
  'contact_checking',
  'reached',
  'reached_by_safety_team',
  'member_checked_in',
  'handled_by_contact',
  'resolved_in_person',
  'closed_support',
  'disputed',
] as const;
export type AlertStatus = (typeof ALERT_STATUS)[number];

export const MESSAGE_CHANNEL = ['push', 'sms', 'whatsapp', 'voice', 'email'] as const;
export type MessageChannel = (typeof MESSAGE_CHANNEL)[number];

export const ENTITLEMENT = ['standard', 'backup', 'work', 'rate_a'] as const;
export type Entitlement = (typeof ENTITLEMENT)[number];

/** Customer-facing name for the `backup` entitlement (internal code name stays `backup`). */
export const SAFETY_TEAM_DISPLAY_NAME = 'DeMonaco 24/7 Safety Team';
