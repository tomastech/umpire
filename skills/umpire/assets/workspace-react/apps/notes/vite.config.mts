import { nxReadySignal } from '@nx/vite/plugins/nx-ready-signal.plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/notes',
  server: { host: '127.0.0.1', port: 4302, strictPort: true },
  plugins: [react(), nxReadySignal()],
  build: { outDir: 'dist/app' },
  test: { name: 'notes', environment: 'jsdom', include: ['src/**/*.spec.tsx'] },
});
