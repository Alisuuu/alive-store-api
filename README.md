# Alive Store & Live Avatar — Public API

Standalone, sanitized, CORS-enabled REST API v1 for consuming and publishing **Themes** and **Live Avatars** from the Alive Store — without exposing internal tokens, bot data, backups, or admin routes.

## Quick Start

```bash
node server.js
```

Server starts at `http://localhost:3000/api/v1` (configurable via `PORT` and `UPSTREAM_URL`).

## Run Tests

```bash
npm test
```

## Endpoints

See [PUBLIC_API.md](./PUBLIC_API.md) for the complete endpoint reference and examples.
