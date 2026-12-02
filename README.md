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
   npm run build
   ```
2. Preview locally on port `5173`:
   ```bash
   npm run preview
   ```
3. Serve behind Nginx with same-origin `/api/v1/` proxying to `127.0.0.1:8000` and SPA fallback using `nginx.conf`.
