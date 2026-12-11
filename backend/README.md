# 100Movie API

FastAPI backend for the 100Movie Telegram Mini App.

## Railway deployment

Set the service root directory to `/backend`.
Add a Railway variable reference named `DATABASE_URL`
pointing to the PostgreSQL service's `DATABASE_URL`.

The app listens on Railway's `PORT` environment variable.
Initial database tables are created at startup when DATABASE_URL exists.

## Endpoints

- `GET /healthz` — process health.
- `GET /api/v1/health/db` — database connection health.
- `GET /api/v1/movies` — published movies.
- `GET /api/v1/series` — published series.
- `GET /api/v1/genres` — genres.
- `GET /docs` — API documentation.

Telegram authentication, channel membership verification,
bot delivery, admin write operations, and production migrations
are not implemented in this initial backend foundation.
