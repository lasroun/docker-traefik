## Docker + Traefik with api / app / dashboard

This README explains how to:

- Run a **Traefik** reverse proxy in Docker (no Nginx).
- Expose three Node-based projects behind Traefik:
  - `api` → pure Node/Express (e.g. `api.domain.com`)
  - `app` → Nuxt SSR app (e.g. `app.domain.com`)
  - `dashboard` → Next.js app (e.g. `dashboard.domain.com`)
- Use **one docker‑compose per project** plus one compose for Traefik.
- Handle **.env and secrets safely**.

All runnable examples (including the Traefik stack) live under `docker-traefik/examples/`. At the root of `docker-traefik/` you only have this README for the course.

---

## High-level architecture

At a high level:

- Each project (`api`, `app`, `dashboard`) runs in **its own container**.
- **Traefik** is the single entry point from the internet:
  - Listens on **80** (`web`) and **443** (`websecure`).
  - Uses the **Host header** to decide where to route:
    - `api.domain.com` → Express API
    - `app.domain.com` → Nuxt SSR app
    - `dashboard.domain.com` → Next.js app
- All these containers share a **common Docker network** called `traefik-public`.

---

## Environments: local vs production

Traefik is **not** used in local or dev; it is for **production** only.

| Environment     | Traefik | Compose file                  | Env file     | Access                                   |
| --------------- | ------- | ----------------------------- | ------------ | ---------------------------------------- |
| **Local / dev** | No      | `compose.dev.yml`             | `.env.local` | localhost:4000, :3000, :3001             |
| **Production**  | Yes     | `compose.yml` + Traefik stack | `.env.prod`  | HTTPS via Traefik (api.domain.com, etc.) |

- **Local**: use `compose.dev.yml` and `.env.local`; ports are exposed directly, no reverse proxy.
- **Production**: use `compose.yml` and `.env.prod`; start the Traefik stack first, then api/app/dashboard; access via your domain names.

---

## Docker & Traefik concepts (short course)

- **Image**: a built snapshot of your app + its runtime (Node, dependencies, etc.).
- **Container**: a running instance of an image.
- **Network**: a virtual network where containers can talk to each other by **service name**.
- **Multi-stage build**:
  - Stage 1: build / compile (e.g. `npm run build`).
  - Stage 2: minimal runtime (only what is needed to run).

For Traefik:

- **EntryPoints**: ports Traefik listens on (`web` = 80, `websecure` = 443).
- **Routers**: rules like `Host("api.domain.com")` → send to a **service**.
- **Services**: internal load balancer to one or more containers (e.g. your `api` container).
- **Middlewares**: optional filters (redirect HTTP→HTTPS, headers, auth, etc.).
- **Docker provider**: Traefik reads labels from Docker containers to auto-configure routers/services.

---

## Folder layout in this repo

At the root of `docker-traefik/` there is only this README (the course). All runnable content is under `examples/`:

```text
docker-traefik/
├── README.md                 # This file (course only)
└── examples/
    ├── traefik/              # Traefik stack (compose + config, production only)
    │   ├── docker-compose.yml
    │   ├── traefik.yml       # static config (same level as compose)
    │   ├── .env.example
    │   └── .gitignore
    ├── api/                  # Express example
    │   ├── compose.yml       # production (Traefik)
    │   ├── compose.dev.yml   # local (no Traefik)
    │   ├── .env.local.example
    │   └── .env.prod.example
    ├── app/                  # Nuxt example (same pattern)
    └── dashboard/            # Next.js example (same pattern)
```

Your **real** api/app/dashboard projects will live elsewhere (e.g. `../api`, `../app`, `../dashboard`), but the examples here provide a working reference.

---

## .env and secrets strategy

Each project uses **environment-specific env files**, and secrets are **never baked into images**.

### Two env templates per project (api, app, dashboard)

- **`.env.local.example`** – for local/dev: copy to `.env.local`. Used by `compose.dev.yml`.
- **`.env.prod.example`** – for production: copy to `.env.prod`. Used by `compose.yml`.

Copy the right one for the environment you are running:

```bash
# Local
cp .env.local.example .env.local

# Production
cp .env.prod.example .env.prod
```

Compose files reference them as:

- `compose.dev.yml` → `env_file: .env.local`
- `compose.yml` → `env_file: .env.prod`

Every `.dockerignore` includes `.env` and `.env.*`, so `.env.local` and `.env.prod` never enter the build context or images.

### Template contents (reference)

**api** – `.env.local.example` / `.env.prod.example`:

- `PORT=4000`, `NODE_ENV=development` (local) or `NODE_ENV=production` (prod), `MONGO_URI=mongodb://mongo:27017/example-api`

**app** – `.env.local.example`:

- `PORT=3000`, `NODE_ENV=development`, `API_URL=http://localhost:4000`  
  **app** – `.env.prod.example`:
- `PORT=3000`, `NODE_ENV=production`, `API_URL=https://api.domain.com`

**dashboard** – `.env.local.example`:

- `PORT=3000`, `NODE_ENV=development`, `NEXT_PUBLIC_API_URL=http://localhost:4000`  
  **dashboard** – `.env.prod.example`:
- `PORT=3000`, `NODE_ENV=production`, `NEXT_PUBLIC_API_URL=https://api.domain.com`

**traefik** (production only): keep `.env.example` with `ACME_EMAIL=...`; copy to `.env` in that folder when running Traefik.

---

## 1. Traefik stack (examples/traefik/)

Traefik runs in its own compose file inside `examples/traefik/` and creates the shared network.

### Files

- `examples/traefik/docker-compose.yml` – runs Traefik, exposes ports 80/443, mounts Docker socket and config, and creates `traefik-public` network.
- `examples/traefik/traefik.yml` – static Traefik config (entrypoints, Docker provider, certificate resolver), same level as `docker-compose.yml`.
- `examples/traefik/.env.example` – contains `ACME_EMAIL` for Let’s Encrypt; copy it to `.env` in that folder.
- `examples/traefik/.gitignore` – ignores `acme.json` (certificates) and `.env`.

### How it works

- Traefik listens on **80** and **443** and watches the Docker socket.
- Any container that has labels like:

```yaml
labels:
  - "traefik.enable=true"
  - "traefik.http.routers.api.rule=Host(`api.domain.com`)"
  - "traefik.http.routers.api.entrypoints=websecure"
  - "traefik.http.routers.api.tls.certresolver=letsencrypt"
  - "traefik.http.services.api.loadbalancer.server.port=4000"
```

and that is attached to the `traefik-public` network becomes reachable at `https://api.domain.com`.

**HTTP → HTTPS redirect**: Each example also adds a router on the `web` (port 80) entrypoint with a redirect middleware. Requests to `http://api.domain.com` (or app/dashboard) receive a **301** to the same URL in HTTPS, so all traffic is forced over TLS.

The **examples** below show how to do that for api / app / dashboard.

---

## 2. Example: api (Express + Mongo)

Location: `docker-traefik/examples/api/`

Goal: minimal Express API reachable at `https://api.domain.com`.

### Structure

```text
examples/api/
├── compose.yml       # api + mongo, joins traefik-public, labels for api.domain.com
├── Dockerfile        # multi-stage Node 22 Alpine
├── .dockerignore     # excludes node_modules, .env, etc.
├── .env.example      # PORT, NODE_ENV, MONGO_URI (copy to .env)
├── package.json      # express dependency, start script
└── server.mjs        # minimal Express server
```

Key points:

- `compose.yml`:
  - Service `mongo` on an internal `backend` network.
  - Service `api` on both `backend` and `traefik-public`.
  - `env_file: .env` for the `api` service.
  - Traefik labels with rule `Host("api.domain.com")`, entrypoint `websecure`, TLS resolver `letsencrypt`, and backend port `4000`.
- `Dockerfile`:
  - Multi‑stage build.
  - `npm ci --omit=dev` to install only prod dependencies.
  - `USER node` in the final stage.
  - `EXPOSE 4000`.
  - App listens on `0.0.0.0` using `process.env.PORT`.

---

## 3. Example: app (Nuxt, SSR)

Location: `docker-traefik/examples/app/`

Goal: minimal Nuxt SSR app reachable at `https://app.domain.com`.

### Structure

```text
examples/app/
├── compose.yml       # app service, joins traefik-public, labels for app.domain.com
├── Dockerfile        # multi-stage Nuxt build (builder + runner)
├── .dockerignore     # node_modules, .nuxt, .output, .env, ...
├── .env.example      # e.g. API_URL
├── package.json      # nuxt dependency + scripts
├── nuxt.config.ts    # minimal Nuxt config
└── app.vue           # simple root component
```

Key points:

- `compose.yml`:
  - Single service `app`.
  - `env_file: .env` to inject runtime config (e.g. `API_URL`).
  - Connected to `traefik-public`.
  - Traefik labels for `Host("app.domain.com")` and backend port `3000`.
- `Dockerfile`:
  - Builder runs `npm ci` then `npm run build`.
  - Runner copies only `.output` and `package*.json`, installs prod deps with `npm ci --omit=dev --ignore-scripts`.
  - `USER node`; `CMD ["node", ".output/server/index.mjs"]`.

---

## 4. Example: dashboard (Next.js)

Location: `docker-traefik/examples/dashboard/`

Goal: minimal Next.js app reachable at `https://dashboard.domain.com`.

### Structure

```text
examples/dashboard/
├── compose.yml       # dashboard service, joins traefik-public, labels for dashboard.domain.com
├── Dockerfile        # multi-stage Next.js standalone build
├── .dockerignore     # node_modules, .next, .env, ...
├── .env.example      # e.g. NEXT_PUBLIC_API_URL
├── package.json      # next, react, react-dom + scripts
├── next.config.js    # output: 'standalone'
├── public/           # static assets (optional; can stay empty)
└── pages/
    └── index.js      # simple dashboard page
```

Key points:

- `compose.yml`:
  - Single service `dashboard`.
  - `env_file: .env` for Next.js env (`NEXT_PUBLIC_*` vars).
  - Connected to `traefik-public`.
  - Traefik labels with `Host("dashboard.domain.com")` and backend port `3000`.
- `Dockerfile`:
  - Multi‑stage build:
    - deps stage: install dependencies with `npm ci`.
    - builder: run `npm run build` with `output: 'standalone'`.
    - runner: copy `.next/standalone`, `.next/static`, `public` and run `node server.js`.
- The `public/` folder is used for static assets in Next.js; it can stay empty (e.g. with a `.gitkeep`) so the Dockerfile copy succeeds.

---

## 5. Commands to run

### 5.1. Local / dev (no Traefik)

**First-time setup**

```bash
# API
cd docker-traefik/examples/api
cp .env.local.example .env.local
docker compose -f compose.dev.yml up -d
# → http://localhost:4000

# App
cd docker-traefik/examples/app
cp .env.local.example .env.local
docker compose -f compose.dev.yml up -d
# → http://localhost:3000

# Dashboard
cd docker-traefik/examples/dashboard
cp .env.local.example .env.local
docker compose -f compose.dev.yml up -d
# → http://localhost:3001
```

**Daily start**

```bash
cd docker-traefik/examples/api && docker compose -f compose.dev.yml up -d
cd docker-traefik/examples/app && docker compose -f compose.dev.yml up -d
cd docker-traefik/examples/dashboard && docker compose -f compose.dev.yml up -d
```

**Stop**

```bash
cd docker-traefik/examples/api && docker compose -f compose.dev.yml down
cd docker-traefik/examples/app && docker compose -f compose.dev.yml down
cd docker-traefik/examples/dashboard && docker compose -f compose.dev.yml down
```

**One-liner (per project):** `cp .env.local.example .env.local && docker compose -f compose.dev.yml up -d`

---

### 5.2. Production (with Traefik)

**First-time setup**

```bash
# 1. Traefik
cd docker-traefik/examples/traefik
cp .env.example .env
# Edit .env: set ACME_EMAIL=your@email.com
touch acme.json && chmod 600 acme.json
docker compose up -d

# 2. API
cd docker-traefik/examples/api
cp .env.prod.example .env.prod
docker compose -f compose.yml up -d

# 3. App
cd docker-traefik/examples/app
cp .env.prod.example .env.prod
docker compose -f compose.yml up -d

# 4. Dashboard
cd docker-traefik/examples/dashboard
cp .env.prod.example .env.prod
docker compose -f compose.yml up -d
```

If your DNS (or `/etc/hosts`) points `api.domain.com`, `app.domain.com`, and `dashboard.domain.com` to your Docker host, the apps will be reachable via Traefik over HTTPS.

**Daily start** (Traefik first, then services)

```bash
cd docker-traefik/examples/traefik && docker compose up -d
cd docker-traefik/examples/api && docker compose -f compose.yml up -d
cd docker-traefik/examples/app && docker compose -f compose.yml up -d
cd docker-traefik/examples/dashboard && docker compose -f compose.yml up -d
```

**Stop** (services first, then Traefik)

```bash
cd docker-traefik/examples/api && docker compose -f compose.yml down
cd docker-traefik/examples/app && docker compose -f compose.yml down
cd docker-traefik/examples/dashboard && docker compose -f compose.yml down
cd docker-traefik/examples/traefik && docker compose down
```

**One-liner (prod):** After Traefik is running, in each of api/app/dashboard: `cp .env.prod.example .env.prod && docker compose -f compose.yml up -d`

---

## 6. Mapping from examples to your real projects

To adapt this to your real `api`, `app`, and `dashboard`:

- Reuse the **Traefik stack** as-is (`docker-traefik/examples/traefik/docker-compose.yml` and `examples/traefik/traefik.yml`).
- For each real project:
  - Keep its own compose file in its folder (e.g. `compose.yml`, as in the examples).
  - Join the **`traefik-public`** network (declared as `external: true`).
  - Add **Traefik labels** to the main web service (HTTPS router, and HTTP→HTTPS redirect):
    - `traefik.enable=true`
    - `traefik.http.routers.<name>.rule=Host(\`your-subdomain.domain.com\`)`
    - `traefik.http.routers.<name>.entrypoints=websecure`
    - `traefik.http.routers.<name>.tls.certresolver=letsencrypt`
    - `traefik.http.services.<name>.loadbalancer.server.port=<internal-port>`
    - `traefik.http.middlewares.<name>-redirect.redirectscheme.scheme=https`
    - `traefik.http.middlewares.<name>-redirect.redirectscheme.permanent=true`
    - `traefik.http.routers.<name>-http.rule=Host(\`your-subdomain.domain.com\`)`
    - `traefik.http.routers.<name>-http.entrypoints=web`
    - `traefik.http.routers.<name>-http.middlewares=<name>-redirect`
    - `traefik.http.routers.<name>-http.service=<name>`
  - Use `env_file: .env.prod` for production and provide `.env.local.example` / `.env.prod.example` as in the examples.
  - Make sure the app listens on `0.0.0.0` and the correct `PORT`.

Follow the patterns in `docker-traefik/examples/` and you will have a clean, secure, and reproducible Docker + Traefik setup for your Express API, Nuxt app, and Next.js dashboard.
