# EdgeShield — Inbound API Gateway & Rate-Limit Proxy

EdgeShield is a full-stack B2B reverse proxy, per-IP rate limiter, and inbound API gateway SaaS. Instead of acting as an open outbound proxy, EdgeShield sits in front of your own backend services and APIs at `/r/:slug/*`, enforcing rate limits, monthly quotas, IP blocklists, gateway key checks, and live traffic telemetry before requests ever reach your origin server.

## Key Features

- **Zero-Buffer Streaming Reverse Proxy (`/r/:slug/*`)**: Streams HTTP and HTTPS requests and responses directly between clients and your upstream origin without buffering payloads in memory.
- **Per-IP Sliding-Window Rate Limiting**: Tracks client IP request velocity over 60-second windows and injects standard `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `Retry-After` headers.
- **Origin & DNS-Pinning Safeguards**: Validates `http://` and `https://` targets, rejects private, loopback, CGNAT, and cloud-metadata IP ranges at both route creation and request time, and pins the resolved IP onto the outbound socket lookup.
- **Pro Firewall Controls**: Supports per-route client IP blocklists (`403`) and required `x-gateway-key` authentication headers (`401`), stripping gateway keys and dashboard session cookies before forwarding upstream.
- **Live Traffic Logs & Built-In Probe**: Inspect recent status codes, latencies, client IPs, and outcomes in the Traffic Logs view, or fire single and 5x burst requests directly from the Request Tester.
- **Account Authentication & Stripe Billing**: Includes server-side `scrypt` password hashing, signed `HttpOnly` session cookies with in-memory bearer fallback, Stripe Checkout upgrades, Customer Portal management, and verified Stripe webhooks.
- **Compliance Pages**: Built-in `/terms`, `/privacy`, and `/abuse` routes for Terms of Service, Privacy Policy, and Abuse/DMCA reporting.

## Plans & Limits

| Feature | Free (`$0/mo`) | Pro (`$19/mo`) |
| --- | --- | --- |
| Proxy routes | 1 route | 10 routes |
| Monthly request quota | 10,000 requests | 1,000,000 requests |
| Per-IP rate ceiling | Up to 60 RPM | Up to 1,000 RPM |
| IP blocklist & `x-gateway-key` | — | Included |

## Tech Stack

- **Backend**: Node.js, Express, TypeScript (`tsx` in development, native Node TypeScript execution in production), `stripe`, `cookie-parser`
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, `lucide-react`
- **Persistence**: Local JSON store (`data/db.json`) with batched writes and in-memory rolling request logs

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set values as needed:
   ```env
   APP_URL=http://localhost:3000
   ALLOW_LOCAL_ORIGINS=false

   # Optional: Required only when enabling live Stripe Pro billing
   STRIPE_SECRET_KEY=
   STRIPE_PRICE_ID=
   STRIPE_WEBHOOK_SECRET=
   ```
   *(Optionally set `SESSION_SECRET` in your environment for persistent session signing across server restarts; otherwise a secure random key is generated in memory on startup.)*

3. **Run in development**
   ```bash
   npm run dev
   ```
   Starts the Express gateway and Vite dev middleware on `http://localhost:3000`.

4. **Build and run in production**
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

5. **Type-check**
   ```bash
   npm run lint
   ```

## Main Routes

- `GET /api/health` — Server and Stripe billing configuration status
- `GET /api/auth/session`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` — Account authentication
- `GET /api/routes`, `POST /api/routes`, `PATCH /api/routes/:id`, `DELETE /api/routes/:id` — Proxy route management
- `GET /api/logs` — Aggregated recent telemetry across your routes
- `POST /api/create-checkout-session`, `POST /api/create-portal-session`, `POST /api/webhook` — Stripe billing integration
- `ALL /r/:slug/*` — Inbound streaming reverse proxy endpoint
- `/terms`, `/privacy`, `/abuse` — Terms of Service, Privacy Policy, and Abuse/DMCA notices
