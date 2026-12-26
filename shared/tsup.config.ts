import { defineConfig } from 'tsup';

// Builds the publishable @demonacoapp/shared package. Emits both ESM (for Metro /
// Next / modern Node) and CJS (for anything still on require), plus .d.ts types.
// The extensionless internal imports in src/ are resolved here at build time,
// so consumers only ever import the package entry ('@demonacoapp/shared').
export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  target: 'es2022',
  outDir: 'dist',
  dts: true,
  clean: true,
  sourcemap: true,
  treeshake: true,
});
