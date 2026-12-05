# COFFEEUP.UZ — Staff Dashboard Frontend

Single React + TypeScript application serving **Administrator (`ADMIN`)**, **Operator (`OPERATOR`)**, **Barista (`BARISTA`)**, and **Ofitsiant (`WAITER`)** panels in Uzbek (`uz-UZ`, `Asia/Tashkent`, `UZS`), synchronized with backend OpenAPI `v1.1.0`.

## Tech Stack
- React 19, TypeScript (strict), Vite 8, Tailwind CSS v4
- React Router v7, TanStack Query v5, React Hook Form + Zod
- Lucide React, Recharts, OpenAPI TypeScript (`openapi-typescript`)
- Vitest + Testing Library, Playwright

## Development Startup
```bash
npm install
npm run dev
```
Local development URL: `http://127.0.0.1:5173`

The Vite dev server proxies `/api/v1` requests on the same origin to `http://127.0.0.1:8000`.

## OpenAPI Contract & Type Generation
When the backend publishes `openapi.json` into `D:/COFFEEUP/frontend/openapi.json`:
```bash
npm run api:generate
npm run api:check
```

## Verification & Quality Gates
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
```

## Production Serving
1. Build production assets into `dist/`:
   ```bash
   npm ci && npm run build
   ```
2. Preview locally on port `5173`:
   ```bash
   npm run preview
   ```
3. **Vercel** (`vercel.json`):
   - Framework Preset: `Vite`, Production Branch: `master`, Install Command: `npm ci`, Build Command: `npm run build`, Output Directory: `dist`, Node.js Version: `24.x` (no custom domain required)
   - No `VITE_*` API URL variable is required (`src/lib/http.ts` enforces same-origin `/api/v1/*` paths for `HttpOnly` + `SameSite=Strict` cookies and `X-CSRF-Token`)
   - Rewrites & Cache Headers (`vercel.json`):
     1. `/api/v1/:path*` -> `https://coffeup-bot-backend.onrender.com/api/v1/:path*` (with `x-vercel-enable-rewrite-caching: 0` and `no-store` headers so private API responses, sessions, QR files, and receipts are never cached)
     2. `/((?!api/v1|assets/).*)` -> `/index.html` (SPA fallback)
   - On the Render backend (`https://coffeup-bot-backend.onrender.com`), include the deployed Vercel origin (`https://<YOUR-PROJECT>.vercel.app`) in `ALLOWED_ORIGINS` and `PUBLIC_FRONTEND_URL`.
4. Alternatively, serve behind Nginx with same-origin `/api/v1/` proxying and SPA fallback using `nginx.conf`.
