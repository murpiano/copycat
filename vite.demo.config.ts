import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Separate from electron.vite.config.ts on purpose: that config builds the
// Electron app (main/preload/renderer); this builds a plain static site for
// GitHub Pages, with no Electron-specific plugins or externals at all.
export default defineConfig({
  root: 'src/demo',
  base: '/copycat/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Copycat — демо',
        short_name: 'Copycat',
        description: 'Менеджер истории буфера обмена — браузерная демо-версия',
        start_url: '/copycat/',
        scope: '/copycat/',
        display: 'standalone',
        theme_color: '#0e1930',
        background_color: '#080e1d',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
    },
  },
  build: {
    outDir: '../../out-demo',
    emptyOutDir: true,
    sourcemap: false,
  },
});
