# 100Movie Mini App — UI starter

This is the first frontend prototype for the Telegram film/series archive. It is an independently implemented, responsive interface inspired by the page structure and navigation patterns of 100Movie. It does not copy the site's logo, text, or proprietary artwork.

## Included in this starter

- Persian RTL interface
- Responsive header and navigation
- Home page with featured title, ranking strip, filters, movie and series sections
- Separate movie and series catalog screens
- Search by sample Persian/English titles with Arabic/Persian character and numeral normalization
- Genre, year (including ranges), rating, content-type, and sort filters
- Detail view with story, cast, poster, trailer, download, and series episode tabs
- Favorites saved locally in the current browser for this preview (not account-synced)
- Initial admin screen placeholder (visible in preview; not an authenticated admin panel)
- Telegram WebApp SDK bootstrap, `ready()` / `expand()` calls, and native Telegram BackButton handling (navigation UX only; not authentication)
- Keyboard skip link, focus styles, reduced-motion support, and safe-area spacing for mobile devices
- Dockerfile and Nginx template with Railway's dynamic `PORT` support, basic security headers, and a `/healthz` endpoint

## Important limitations

This is a **frontend-only prototype**. Sample titles and all interactions use local demo data. There is no Telegram authentication, membership check, bot connection, persistent database, real file delivery, or secured admin access yet. Favorites are saved in the current browser's local storage for preview convenience; they are not synchronized across a user's devices or accounts and must move to the backend for production. The Top 250 page is also a placeholder and only displays the small sample catalog. Those will be implemented in later phases with FastAPI, PostgreSQL, and the Telegram Bot API. Only publish media that you are authorized to distribute.

## Run locally

Requires Node.js 22.12 or newer. The Docker build stage uses the Node.js 24 LTS line.

```bash
npm install
npm run dev
```

Open the local address printed by Vite.

## Build

```bash
npm test
npm run build
npm run preview
```

## Automated tests

Run the 16 catalog tests (search normalization, Persian/Arabic numerals, alternate titles and structured people entries, ongoing year ranges, sorting, incomplete records, rating filters, and per-season episode counts):

```bash
npm test
```

## Docker

```bash
docker build -t 100movie-ui .
docker run --rm -p 8080:8080 100movie-ui
```

Then open `http://localhost:8080`. The health endpoint is available at `http://localhost:8080/healthz`.

The container listens on the `PORT` environment variable (default `8080`) so Railway can inject its assigned port. For VPS deployment, map the host port to the container's configured port.

## Review notes and remaining work

- Telegram BackButton integration and `WebApp.ready()` / `expand()` are user-interface conveniences only. The backend must still validate Telegram `initData` cryptographically and verify channel membership before granting access. The Nginx Content-Security-Policy allows the Telegram SDK and inline style updates used for Telegram theme variables; it does not allow inline JavaScript.
- The current 100Movie preview still uses local sample data and CSS-generated poster artwork. It is not yet a production archive.
- The people directory and admin screen are placeholders; the admin screen is not authenticated and must not be used for real administration.
- The cast, poster gallery, trailer, comments, Telegram authentication, channel membership checks, Bot API delivery, and PostgreSQL are not connected yet.
- A dependency lockfile has not been generated because the package registry could not be resolved from this environment. After registry access is available, run `npm install`, commit `package-lock.json`, and switch the Docker build to `npm ci` for fully repeatable builds. The project currently pins Vite 6.4.6 and `@vitejs/plugin-react` 4.7.0 to stay on the Vite 6 line. The Vite 6.4 branch still receives security backports; plan a tested migration to the current Vite major before a long-lived production release.

## Next implementation stages

1. Review the mobile UI against reference screenshots from the 100Movie site; current poster artwork is CSS mock artwork.
2. Add Telegram Mini App `initData` validation in the backend.
3. Add channel membership validation and bot `/start` onboarding.
4. Add PostgreSQL schema and API endpoints.
5. Add admin permissions enforced on the server.
6. Add message references for authorized media and bot-based delivery.
7. Verify Docker deployment on Railway, then move the same containers and database to VPS.

## Branding

The project name and interface brand are **100Movie**. The project is independently implemented; it uses the site as a reference for information architecture and interaction patterns, without copying proprietary logos, text, or artwork.


## Project identity

- Display name: `100Movie`
- Repository/project folder: `100movie`
- NPM package name: `100movie-miniapp`
- Docker image tag: `100movie-ui`
