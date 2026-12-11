# ShelfSync

Full-stack ES-module MERN Point of Sale (POS), **FEFO (First-Expired, First-Out)** inventory management, `.xlsx` / `.xls` Excel pipeline, and financial analytics platform.

---

## Features

- **Point of Sale (`/pos`)** — Product search grid, checkout cart, atomic MongoDB transactions (`session.withTransaction()`) with FEFO batch deduction (dated batches ordered first, expired batches rejected), `58mm`/`80mm` thermal receipt printing, and PDF invoice export (`jspdf`).
- **FEFO Inventory & Stock Audit (`/inventory`)** — Product and batch/expiry management, owner stock adjustments, and per-product stock movement logs.
- **Financial & Inventory Analytics (`/dashboard`, Owner)** — Overview KPIs, `7d` / `30d` / `12m` revenue and profit trends, top-selling products, category breakdown, and configurable dead-stock analysis.
- **Excel Pipeline (`/excel-pipeline`, Owner)** — Download `.xlsx` import templates, bulk import products (`INSERT_ONLY` or `UPSERT`, up to 10 MB `.xlsx`/`.xls`), and export inventory, low-stock alerts, and date-filtered sales.
- **Sales History, Suppliers & Staff (`/sales`, `/suppliers`, `/staff`)** — Role-scoped sales history (`costPrice` / `unitCost` stripped for `CASHIER`), supplier CRUD (Owner), and staff account management (Owner).
- **Authentication & RBAC** — `OWNER` and `CASHIER` roles, registration with Firebase Auth + email OTP verification, Google OAuth, OTP password reset, in-memory JWT access tokens with HTTP-only refresh cookie rotation, Helmet, CORS, and rate limiting.
- **Theme Support** — Light and dark mode with pre-paint theme initialization.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 4, Tailwind CSS 3, React Router 7, TanStack React Query 5, Axios, Firebase Web SDK, Recharts, Lucide React, `react-hot-toast`, `jspdf`, `jspdf-autotable`, `xlsx` |
| **Backend** | Node.js (ESM), Express 4, MongoDB & Mongoose 8, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, Firebase Admin SDK, Nodemailer, ExcelJS, Multer, Helmet, CORS, `express-rate-limit`, Morgan |

---

## Project Structure

```text
ShelfSync/
├── client/                 # Vite + React frontend (port 5173, proxies /api -> :5000)
│   ├── .env.example        # Client Firebase env template
│   ├── index.html          # Pre-paint dark/light theme script
│   ├── vite.config.js
│   └── src/
│       ├── api/            # Axios client with JWT refresh queue
│       ├── components/     # Auth, layout, POS, inventory, and common UI
│       ├── config/         # Firebase web initialization
│       ├── context/        # AuthContext & ThemeContext
│       ├── pages/          # Route pages (POS, Inventory, Dashboard, Excel, Sales, Suppliers, Staff)
│       └── utils/          # Formatters and PDF invoice generator
└── server/                 # Express + Mongoose ESM API (port 5000)
    ├── seed.js             # Idempotent demo data seeder
    └── src/
        ├── app.js          # Middleware, rate limiters, and /api route mounts
        ├── server.js       # Bootstrap (DB, SMTP check, HTTP listener)
        ├── config/         # MongoDB connection & Firebase Admin SDK
        ├── controllers/    # Route handlers
        ├── middleware/     # JWT auth, RBAC, Zod validation, error handling
        ├── models/         # User, Product, Sale, StockLog, Supplier, Otp
        ├── routes/         # API routers
        ├── utils/          # Nodemailer email service
        └── validators/     # Zod request schemas
```

---

## Prerequisites

- **Node.js** (v18+ recommended for native ESM) and **npm**
- **MongoDB** (replica set required for `session.withTransaction()` during POS checkout and stock adjustments, e.g., MongoDB Atlas)
- **Firebase project** with Authentication enabled (required for registration and Google Sign-In)
- **SMTP credentials** (required for email verification and password-reset OTP delivery)

---

## Environment Configuration

### 1. Server (`server/.env`)

Create `server/.env` with the following variables (refer to `server/src/config/db.js`, `server/src/config/firebaseAdmin.js`, and `server/src/utils/emailService.js`):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MongoDB (defaults to "shelfsync" dbName if no database path is in the URI)
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/shelfsync

# JWT Secrets
JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret

# Email / OTP (Nodemailer)
OTP_EXPIRY_MINUTES=10
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your_smtp_user
SMTP_PASS=your_smtp_password

# Firebase Admin SDK
FIREBASE_PROJECT_ID=your_firebase_project_id
FIREBASE_CLIENT_EMAIL=your_firebase_client_email
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

### 2. Client (`client/.env`)

Copy [client/.env.example](client/.env.example) to `client/.env` and fill in your Firebase Web App credentials:

```env
VITE_FIREBASE_API_KEY=""
VITE_FIREBASE_AUTH_DOMAIN=""
VITE_FIREBASE_PROJECT_ID=""
VITE_FIREBASE_STORAGE_BUCKET=""
VITE_FIREBASE_MESSAGING_SENDER_ID=""
VITE_FIREBASE_APP_ID=""
VITE_FIREBASE_MEASUREMENT_ID=""
```

---

## Getting Started

### 1. Clone and install dependencies

```bash
git clone <repository-url>
cd ShelfSync

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 2. Seed demo data (optional)

From `server/`, populate sample suppliers, products/batches, sales, and stock logs:

```bash
cd server
npm run seed
```

Seeded demo accounts (from `server/seed.js`):

| Role | Email | Password |
| --- | --- | --- |
| `OWNER` | `owner@shelfsync.local` | `Owner@123` |
| `CASHIER` | `cashier@shelfsync.local` | `Cashier@123` |

### 3. Run in development

Start the backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) in separate terminals:

```bash
# Terminal 1 — API server
cd server
npm run dev

# Terminal 2 — Vite dev server
cd client
npm run dev
```

### 4. Production build

```bash
# Build frontend static bundle into client/dist
cd client
npm run build

# Start API server
cd ../server
npm start
```

---

## API Overview

All API routes are mounted under `/api` in `server/src/app.js`:

| Prefix | Access | Purpose |
| --- | --- | --- |
| `/api/health` | Public | Health check (`{ success, status, service }`) |
| `/api/auth` | Public / Protected | Registration, OTP verification, login, Google OAuth, password reset, token refresh, logout, `/me` |
| `/api/users` | `OWNER` | Staff account CRUD and status toggles |
| `/api/products` | Authenticated (`OWNER` for writes) | Product & FEFO batch CRUD, stock adjustment, stock audit logs |
| `/api/sales` | Authenticated | POS checkout (`POST /`), sales listing, and sale receipt lookup |
| `/api/excel` | `OWNER` | `.xlsx` template download, bulk import, and inventory/low-stock/sales exports |
| `/api/analytics` | `OWNER` | Overview KPIs, trends (`7d`/`30d`/`12m`), top products, categories, dead stock |
| `/api/suppliers` | `OWNER` | Supplier CRUD |
