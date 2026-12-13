import path from 'node:path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

const legacy = process.env.COPYCAT_LEGACY === '1';
const diagnosticsAlias = legacy
  ? [
      {
        find: /^\.\.?\/sentry$/,
        replacement: path.resolve('src/shared/diagnostics-disabled.ts'),
      },
    ]
  : [];

export default defineConfig({
  main: {
    resolve: { alias: diagnosticsAlias },
    plugins: [externalizeDepsPlugin()],
    build: {
      target: process.env.COPYCAT_LEGACY === '1' ? 'node16' : undefined,
      // Generated, never deployed alongside the bundle: uploaded to Sentry
      // in CI instead, so a stack trace can be unminified without the
      // public build itself exposing original source.
      sourcemap: 'hidden',
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      target: process.env.COPYCAT_LEGACY === '1' ? 'node16' : undefined,
      sourcemap: 'hidden',
    },
  },
  renderer: {
    resolve: { alias: diagnosticsAlias },
    define: { __COPYCAT_LEGACY__: JSON.stringify(legacy) },
    root: 'src/renderer',
    plugins: [react()],
    css: {
      modules: {
        localsConvention: 'camelCaseOnly',
      },
    },
    build: {
      target: process.env.COPYCAT_LEGACY === '1' ? 'chrome108' : undefined,
      sourcemap: 'hidden',
      rollupOptions: {
        input: 'src/renderer/index.html',
      },
    },
  },
});
