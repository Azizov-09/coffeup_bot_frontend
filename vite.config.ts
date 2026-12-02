import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const contractFile = new URL('./openapi.json', import.meta.url);
const contract = existsSync(contractFile) ? readFileSync(contractFile, 'utf8') : null;
const version: unknown = contract ? JSON.parse(contract).info?.version : null;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __CONTRACT__: JSON.stringify({
      available: contract !== null,
      version: typeof version === 'string' ? version : null,
      sha256: contract ? createHash('sha256').update(contract).digest('hex') : null,
    }),
  },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/@tanstack')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/zod') || id.includes('node_modules/lucide-react')) {
            return 'vendor-ui';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/v1': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: false,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/v1': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: false,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    maxWorkers: 1,
    restoreMocks: true,
    clearMocks: true,
  },
});
