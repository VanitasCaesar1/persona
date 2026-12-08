import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Served from https://vanitascaesar1.github.io/persona/. The package builds from source, so the
// site never needs `bun run build` first.
export default defineConfig({
  base: '/persona/',
  plugins: [react()],
  // Two pages: the landing page and the studio (studio/), each its own entry.
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        studio: fileURLToPath(new URL('./studio/index.html', import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      'persona-avatar/web': fileURLToPath(
        new URL('../packages/persona-avatar/src/web.ts', import.meta.url),
      ),
    },
  },
});
