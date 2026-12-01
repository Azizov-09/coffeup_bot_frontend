import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __CONTRACT__: JSON.stringify({
      available: false,
      version: null,
      sha256: null,
    }),
  },
  resolve: {
    alias: {
      '/src/main.tsx': fileURLToPath(new URL('./src/test/e2eMain.tsx', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
  },
});
