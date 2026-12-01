import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      // Generated, never deployed alongside the bundle: uploaded to Sentry
      // in CI instead, so a stack trace can be unminified without the
      // public build itself exposing original source.
      sourcemap: 'hidden',
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      sourcemap: 'hidden',
    },
  },
  renderer: {
    root: 'src/renderer',
    plugins: [react()],
    css: {
      modules: {
        localsConvention: 'camelCaseOnly',
      },
    },
    build: {
      sourcemap: 'hidden',
      rollupOptions: {
        input: 'src/renderer/index.html',
      },
    },
  },
});
