# Restaurant POS

> **Fully standalone** Android POS application for restaurants.  
> Vue 3 · Nuxt 3 · TypeScript · SQLite · Capacitor — **no backend server required**.

---

## Overview

Restaurant POS is a complete Point-of-Sale system packaged as a single Android APK.  
All business logic, data persistence, and UI run inside a single Capacitor WebView.  
The app works **100% offline**; an optional remote synchronization feature can push/pull data to a compatible REST API server.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Vue 3 Composition API, Nuxt 3 (SPA mode), TypeScript |
| UI | PrimeVue 4, PrimeIcons, SCSS / CSS Variables |
| State | Pinia |
| Mobile | Capacitor 6 — Android APK |
| Database (Android) | SQLite via `@capacitor-community/sqlite` |
| Database (Browser) | IndexedDB via `idb` |
| Auth | Local bcrypt password hashing (`bcrypt-ts`) |
| IDs | UUID v4 |
| Tests | Vitest + Happy DOM |
| CI/CD | GitHub Actions |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Android APK / Browser                 │
│  ┌─────────────────────────────────────────────────┐    │
│  │            Presentation Layer                   │    │
│  │   Nuxt Pages · Vue Components · Pinia Stores    │    │
│  └───────────────────┬─────────────────────────────┘    │
│                      │  (service calls only)            │
│  ┌───────────────────▼─────────────────────────────┐    │
│  │            Application Layer                    │    │
│  │   AuthService · OrderService · PaymentService   │    │
│  │   ReportingService · SyncService · ...          │    │
│  └───────────────────┬─────────────────────────────┘    │
│                      │  (via Repository interfaces)     │
│  ┌───────────────────▼─────────────────────────────┐    │
│  │            Infrastructure Layer                 │    │
│  │   SQLiteAdapter │ IndexedDbAdapter               │    │
│  │   Repositories · Adapters · MigrationRunner     │    │
│  └───────────────────┬─────────────────────────────┘    │
│                      │                                  │
│  ┌───────────────────▼─────────────────────────────┐    │
│  │   SQLite (Android native)   IndexedDB (browser) │    │
│  └─────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
```

**Key principles:**
- Vue components never access the database directly.
- All business logic lives in Application Services.
- Platform differences (SQLite vs IndexedDB) are isolated in the Infrastructure layer.
- The app never requires a Node.js server or Nitro server runtime to operate.

---

## Project Structure

```
restaurant-pos/
├── assets/scss/            # Design tokens, mixins, global styles
├── components/common/      # Shared UI components (PageHeader, StatusBadge, EmptyState)
├── composables/            # Vue composables (usePos, useOrders, useProducts, …)
├── domain/
│   ├── entities/           # TypeScript interfaces (User, Order, Product, …)
│   ├── interfaces/         # Repository & adapter contracts
│   ├── errors/             # Domain error types
│   └── rules/              # Business rules (calculateOrderTotals, applyStockMovement, …)
├── application/
│   ├── dto/                # Data Transfer Objects
│   └── services/           # Application services (local backend)
├── infrastructure/
│   ├── container/          # ServiceContainer (manual DI)
│   ├── database/
│   │   ├── sqlite/         # Capacitor SQLite adapter
│   │   ├── indexeddb/      # IndexedDB adapter (browser)
│   │   └── migrations/     # Schema migrations (versioned, idempotent)
│   ├── repositories/       # Repository implementations
│   └── adapters/           # StaticQrisAdapter, NetworkAdapter, RemoteApiAdapter
├── layouts/                # default.vue (admin), cashier.vue
├── middleware/             # auth.ts
├── pages/                  # Nuxt file-based routing
│   ├── dashboard/
│   ├── pos/
│   ├── orders/, payments/
│   ├── inventory/
│   ├── users/, roles/, menus/, access-matrix/
│   ├── sessions/, audit/
│   ├── stores/
│   └── settings/
├── plugins/
│   ├── container.client.ts # DI wiring (runs once at startup)
│   ├── primevue.ts         # PrimeVue + ConfirmationService + ToastService
│   └── sqlite-web.client.ts# jeep-sqlite polyfill for browser
├── stores/                 # Pinia stores (authStore)
├── tests/
│   ├── utils/InMemoryAdapter.ts  # SQL emulator for unit tests
│   └── unit/                     # 248+ tests across all modules
├── capacitor.config.ts
├── nuxt.config.ts
└── package.json
```

---

## Getting Started

### Prerequisites

- Node.js 20+ (LTS)
- npm 10+
- Android Studio (for APK builds) with Android SDK 34+
- Java 17+

### Install

```bash
npm install
```

### Development (Browser)

```bash
npm run dev
```

Opens at `http://localhost:3000`. Uses **IndexedDB** for data persistence.

Default credentials: **username** `admin` / **password** `Admin123`

### Production Build

```bash
npm run build      # Nuxt server build
npm run generate   # Static output for Capacitor (outputs to .output/public)
```

### Android APK

```bash
# 1. Generate static output
npm run generate

# 2. Sync web assets into the Android project
npm run cap:sync

# 3. Open Android Studio to build / run on device
npm run cap:android

# Or build debug APK from CLI (requires Android SDK on PATH):
npm run cap:build:android
```

The debug APK is output to:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

### Tests

```bash
npm test                # Run all tests once
npm run test:watch      # Watch mode
npm run test:coverage   # Coverage report
```

### Lint

```bash
npm run lint
npm run lint:fix
```

---

## Modules

| Module | Description |
|---|---|
| **Dashboard** | Live KPIs (today's sales, orders, avg transaction, low stock), 7-day bar chart, recent transactions |
| **POS Terminal** | Category panel, product grid, cart, discount, tax, service charge, cash & QRIS payment |
| **Order Management** | Order list, detail, cancel with reason, history |
| **Payment Management** | Cash payments, QRIS (static), payment history |
| **Receipt** | Text receipt (58mm/80mm thermal), HTML receipt, browser print, reprint |
| **Inventory** | Products, categories, stock movements, low stock alerts |
| **Store Management** | Multi-outlet support, active store switching |
| **User Management** | CRUD, roles, password management, activate/deactivate |
| **Role & Access** | RBAC, per-role menu permissions (view/create/edit/delete/configure) |
| **Menu Configuration** | Manage sidebar navigation items, groups, icons, sort order |
| **Session Management** | Active sessions, force logout, session history |
| **Audit Log** | Append-only log for all create/update/delete/payment/sync events |
| **Synchronization** | Optional remote sync, conflict detection & resolution, retry queue |
| **Settings** | General, receipt, payment methods (QRIS config, QR preview), database, sync |

---

## Payment Methods

| Method | Support |
|---|---|
| Cash | ✅ Full — with change calculation |
| QRIS (Static) | ✅ Full — QR display, manual cashier confirmation |
| QRIS (Dynamic) | 🔌 Interface ready (`IQrisPaymentAdapter`) — requires provider integration |
| EDC (Debit/Credit) | 🔌 Interface ready (`IEdcPaymentAdapter`) — requires terminal plugin |
| Bank Transfer | 🔌 Interface ready (`ITransferPaymentAdapter`) — requires provider integration |

---

## Database

SQLite is the primary database on Android.  
IndexedDB is used in the browser via a compatible adapter.

### Schema (16 tables)

`users` · `roles` · `menus` · `role_permissions` · `user_sessions` · `audit_logs` ·  
`stores` · `products` · `product_categories` · `stock_movements` ·  
`orders` · `order_items` · `payments` ·  
`system_settings` · `sync_queue` · `sync_logs`

### Migrations

Located in `infrastructure/database/migrations/`. Versioned and idempotent — safe to run multiple times.

### Money / Pricing

All monetary values are stored and calculated as **integer Rupiah** (no floating-point arithmetic). Price snapshots are taken at the time of order creation so historical transactions are immutable.

---

## Synchronization

Synchronization is **optional** and operates independently of local POS operations:

1. Local changes are queued in `sync_queue` with an idempotency key.
2. `SyncService.runSync(adapter)` uploads pending items in batches.
3. Failed items are retried up to 5 times before being marked as permanently failed.
4. Conflicts are stored and surfaced to administrators for manual resolution.
5. Queue items are **never deleted** until the server confirms receipt.
6. Sync is skipped cleanly if the device is offline or sync is disabled.

Configure the remote API URL in **Settings → Synchronization**.

---

## Security Notes

### What is protected

| Control | Implementation |
|---|---|
| Password hashing | `bcrypt-ts`, cost factor 10 — plaintext never stored |
| SQL injection | Parameterized queries throughout — no string interpolation in SQL |
| Session management | `user_sessions` table, expiry enforced on every restore |
| RBAC | Checked in **Application Service layer** (not just UI visibility) via `PermissionGuard` |
| Brute-force throttle | 5 failed login attempts → 15-minute lockout (per `AuthService` instance) |
| Duplicate usernames | Explicit service-layer check before INSERT |
| Self-deactivation | Prevented in `UserService.setStatus` |
| Password reset guard | `actorId` required — prevents anonymous calls |
| Audit log | Append-only. Services use INSERT-only API — no UPDATE/DELETE path exposed |
| Remote credentials | MySQL/DB passwords **never** stored in APK — only the API base URL |
| Data immutability | Price and quantity snapshots taken at order creation — historical records are immutable |

### Password requirements

Passwords must meet **all** of the following (validated in `domain/rules/businessRules.ts`):
- At least 8 characters
- At least one uppercase letter (A–Z)
- At least one digit (0–9)

Validation reports **all** failing rules at once — not just the first.

### Session storage

| Platform | Remember Me = off | Remember Me = on |
|---|---|---|
| Android | Capacitor Preferences (always persisted) | Capacitor Preferences |
| Browser | `sessionStorage` (tab lifetime) | `localStorage` (browser restart survives) |

### Known limitations

> **This is a fully local application.** Security controls protect against casual misuse and unauthorized UI access. They do not constitute tamper-proof protection.
>
> - A user with physical device access and root privileges can read the SQLite database directly.
> - The in-memory login throttle resets when the app is closed or memory is cleared.
> - Local RBAC is enforced by the same code that runs in the WebView — it cannot prevent access by a determined device owner.
>
> **For enterprise-grade security** (e.g., preventing transaction manipulation, binding payments to a central ledger), the synchronization engine must push to a **remote trusted backend** that independently verifies and records all transactions.

---

## CI/CD

GitHub Actions workflow (`.github/workflows/build-apk.yml`):

1. Checkout repository
2. Setup Node.js 20 + Java 17 + Android SDK
3. `npm ci` — install dependencies
4. `npm run lint` — lint check
5. `npm test` — run all unit tests
6. `npm run generate` — static Nuxt output
7. `npx cap sync android` — sync web assets into Android project
8. `./gradlew assembleDebug` — build debug APK
9. Upload `app-debug.apk` as GitHub Actions artifact (retained 30 days)

Triggered on: push to `main`/`develop`, pull requests to `main`, manual dispatch.

---

## Environment Scripts

| Script | Description |
|---|---|
| `npm run dev` | Development server (browser + IndexedDB) |
| `npm run build` | Production Nuxt build |
| `npm run generate` | Static output for Capacitor (`--preset static`) |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run Vitest unit tests |
| `npm run lint` | ESLint check |
| `npm run cap:sync` | Sync Capacitor web assets |
| `npm run cap:android` | Open Android Studio |
| `npm run cap:build:android` | Full CLI build: generate → cap sync → Gradle assemble |

---

## License

Private — All rights reserved.
