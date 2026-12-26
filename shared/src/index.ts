/**
 * @demonacoapp/shared — the single source of truth for DeMonaco's domain enums
 * (the app↔server contract) and the EN/FR/ES i18n catalog.
 *
 * Framework-agnostic: no DB, Express, React or React Native imports here, so the
 * published package stays safe to install in mobile, server and web alike.
 *
 * Built by tsup into dist/ (ESM + CJS + types) and published to GitHub Packages;
 * the three app repos install it as @demonacoapp/shared. Imports here are
 * EXTENSIONLESS — tsup resolves them at build time. Keep it that way.
 */
export * from './enums';
export * from './i18n/index';
