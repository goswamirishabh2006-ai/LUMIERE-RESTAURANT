# LUMIÈRE — Fine Dining

A restaurant website built with React, Vite, Tailwind CSS, React Router, and Framer Motion. The frontend connects to the Express and MongoDB API for orders and payments, reservations, contact messages, newsletter subscriptions, reviews, customer accounts, menu management, and site content.

## Requirements

- Node.js 20.19 or newer
- npm
- MongoDB connection strings for production (local development can use the persistent local fallback)

## Local setup

1. Install the frontend and backend dependencies:

   ```powershell
   npm install
   npm install --prefix backend
   ```

2. Create the backend environment file and edit it with your development and production MongoDB URIs, JWT secret, and administrator details:

   ```powershell
   if (-not (Test-Path .\backend\.env)) { Copy-Item .\backend\.env.example .\backend\.env }
   ```

   `MONGODB_URI_DEVELOPMENT` can point to your development cluster; when it is missing or unavailable, development uses a persistent local database in `backend\.data\mongodb`. `MONGODB_URI_PRODUCTION` must point to the production cluster. The app selects the URI using `NODE_ENV`, and production never falls back to a local or development database. `JWT_SECRET` must be at least 32 characters. Keep `backend\.env` private and never commit it.

3. Seed the development database and provision its administrator account:

   ```powershell
   $env:NODE_ENV = "development"
   npm run seed:site-content
   npm run admin:create
   ```

   The site-content seed is safe to repeat. It inserts the restaurant details, gallery, testimonials, and categories only when the site-content record is missing; menu entries are inserted by slug only when they are missing. Existing database content and menu edits are never overwritten.

   To seed the production cluster separately, run these commands from PowerShell after configuring its URI and network access:

   ```powershell
   $env:NODE_ENV = "production"
   npm run seed:site-content
   npm run admin:create
   Remove-Item Env:\NODE_ENV
   ```

4. Start the frontend and API together:

   ```powershell
   npm run dev
   ```

   Open the Vite URL it prints (normally `http://localhost:5173`). Vite proxies `/api` requests to the Express API on port `5000`.

The protected admin portal is at `/admin`. It requires the account provisioned in step 3 and includes the dashboard, menu, orders, reservations, contact messages, reviews, payments, customers, newsletter subscribers, and a site-content editor. Status changes and content updates are saved to MongoDB. Only verified Stripe Test Mode payments can be refunded. Automated email delivery is not configured by default.
The public `GET /api/site-content` endpoint returns database-backed restaurant details, gallery, testimonials, categories, and available menu items. The frontend displays an explicit loading state and an actionable error if this content cannot be loaded; it does not silently substitute the source modules. Initial site content is seeded from `src/data/`; subsequent edits use the admin editor.
Signed-in customers can see orders placed while signed in, cancel eligible orders, and submit reviews for administrator approval. Guests can still check out without an account, but those orders are not associated with a customer profile.

Reservations and menu orders both use Stripe's official hosted Checkout in **Test Mode only**. The server computes fixed reservation prices, menu item prices, and configured taxes, then stores the pending payment and its booking/order association in MongoDB. Stripe payment details are never collected by this site. Only `sk_test_` secret keys are accepted; live Stripe keys and live webhook events are rejected. Payment methods are dynamically filtered to eligible `card`, `link`, and `upi` options, so Stripe displays only methods enabled for your account and region.

To configure local test payments, add these values to `backend\\.env` without replacing any existing database or application settings:

```dotenv
STRIPE_SECRET_KEY=sk_test_your_test_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_test_webhook_secret
FRONTEND_URL=http://localhost:5173
```

Create test keys in the Stripe Dashboard (Test mode) and never put secret values in frontend variables. Use `STRIPE_SECRET_KEY` only in the backend. `STRIPE_WEBHOOK_SECRET` is the signing secret for the Stripe CLI forwarding session or your Test mode webhook endpoint. Set the test webhook endpoint to `http://localhost:5000/api/payment/webhook` and subscribe to `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, and `payment_intent.payment_failed`.

For local webhook testing, run the Stripe CLI in a second terminal:

```powershell
stripe listen --forward-to localhost:5000/api/payment/webhook
```

Copy the CLI's **test** signing secret (`whsec_...`) into `backend\\.env`, restart the backend, then use the website. Stripe's successful test card is `4242 4242 4242 4242` with any future expiry, any 3-digit CVC, and a valid test postal code. Stripe documents additional test cards for declines and authentication scenarios at https://docs.stripe.com/testing. Cancel the hosted Checkout page to test cancellation. The site verifies payment status with Stripe on return; the webhook independently updates MongoDB and ignores duplicate event delivery. Live mode is intentionally unsupported.

## Production deployment (Vercel + Render Free + MongoDB Atlas — ₹0/month)

LUMIÈRE uses a ₹0/month split cloud architecture:

- **Frontend (Vercel Free):** React + Vite + Tailwind CSS SPA (`dist/`, configured in `vercel.json`), connecting to the Render backend via `VITE_API_URL`.
- **Backend API (Render Free Web Service):** Node.js + Express REST API (`backend/server.js`, root directory `backend`, build `npm install`, start `npm start`, health check `/api/health`). Note: Render Free sleeps after 15 minutes without inbound traffic and wakes up automatically on the next request (~30–60s cold start).
- **Database (MongoDB Atlas M0):** Always-on persistent cloud storage in `lumiere_restaurant` via `MONGODB_URI_PRODUCTION`.
- **Payments (Stripe Sandbox):** Hosted Stripe Checkout in Test Mode (`sk_test_...`) with server-side verification and webhooks (`/api/payment/webhook`).

### Environment variables

**Vercel (Frontend):**

- `VITE_API_URL` — Public HTTPS URL of your Render backend (e.g. `https://lumiere-backend.onrender.com`, no trailing slash)

**Render Free (Backend):**

- `NODE_ENV=production`
- `MONGODB_URI_PRODUCTION` — MongoDB Atlas connection string (ensure Atlas Network Access allows Render outbound connections)
- `JWT_SECRET` — Random secret string of at least 32 characters
- `CLIENT_URL` — Public HTTPS URL of your Vercel site (e.g. `https://lumiere-restaurant-liard.vercel.app`)
- `FRONTEND_URL` — Public HTTPS URL of your Vercel site (used for Stripe Checkout success/cancel redirects)
- `STRIPE_SECRET_KEY` — Stripe Test Mode secret key (`sk_test_...`)
- `STRIPE_WEBHOOK_SECRET` — Optional Stripe Test Mode webhook signing secret (`whsec_...`)
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` — Initial administrator credentials (seeded automatically if no admin exists yet)
- `TAX_PERCENT=5`, `JWT_EXPIRES_IN=7d`, `BCRYPT_ROUNDS=12`

### Single-origin Node deployment (optional)

You can also build the frontend and run the Express server together from the project root:

```powershell
npm run build
npm start
```

Set `NODE_ENV=production`, `CLIENT_URL` to the deployed site origin, and `MONGODB_URI_PRODUCTION`, `JWT_SECRET`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your environment.

Run `npm run seed:site-content` once against a fresh database if needed (the server also seeds missing initial site content, categories, tables, offers, and menu items automatically on startup without overwriting existing edits).

Stripe Test Mode and Cloudinary credentials are only needed if those API features are enabled. Never commit `.env` files or put secret keys in frontend environment variables.

## Customise

| What | Where |
| --- | --- |
| Restaurant details seed | `src/data/restaurant.js` |
| Initial menu and categories seed | `src/data/menu.js` |
| Gallery seed | `src/data/gallery.js` |
| Testimonial seed | `src/data/testimonials.js` |

These source modules remain the initial seed data; runtime site content is read from MongoDB. Menu and site-content changes made at `/admin` are stored in MongoDB. Re-run `npm run seed:site-content` after manually clearing the relevant collections.

## Photographs

The site uses photographs from Unsplash under the [Unsplash License](https://unsplash.com/license). They are not pictures of a real LUMIÈRE restaurant.

## Pages

Home, About, menu, menu category, dish details, gallery, reservations, contact, checkout, customer account, privacy, terms, and the protected admin portal.
