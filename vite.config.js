import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // What rarely changes between releases gets chunks of its own:
        // browsers keep them cached when only the app code changed
        manualChunks(id) {
          const pkg = (names) => new RegExp(`node_modules[\\\\/](${names})[\\\\/]`).test(id);
          if (/[\\/]src[\\/]locales[\\/]/.test(id)) return 'locales';
          if (!id.includes('node_modules')) return undefined;
          if (pkg('react|react-dom|scheduler|react-router|react-router-dom')) return 'vendor-react';
          if (pkg('framer-motion|motion-dom|motion-utils')) return 'vendor-motion';
          if (
            pkg(
              'axios|@tanstack|i18next|react-i18next|i18next-browser-languagedetector|zustand|sonner|tailwind-merge|clsx'
            )
          )
            return 'vendor-core';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: ['src/test/setup.js'],
    restoreMocks: true,
  },
  server: {
    port: 3000,
    proxy: {
      // the user guide (tm-docs: npm run dev, port 5175), served at /docs/ in production too
      '/docs': {
        target: 'http://localhost:5175',
        ws: true,
      },
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/ws': {
        target: 'http://127.0.0.1:8000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
