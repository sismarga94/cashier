// ============================================================
// Migration 001 — Initial Schema
// Creates all core tables for Restaurant POS
// ============================================================
import type { Migration } from '../MigrationRunner'

export const migration001: Migration = {
  version: 1,
  description: 'Initial schema — all core tables',
  up: [
    // ---------------------------------------------------------
    // Roles
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS roles (
      id          TEXT PRIMARY KEY NOT NULL,
      name        TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL
    )`,

    // ---------------------------------------------------------
    // Users
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS users (
      id            TEXT PRIMARY KEY NOT NULL,
      username      TEXT NOT NULL UNIQUE,
      fullname      TEXT NOT NULL,
      email         TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role_id       TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at    TEXT NOT NULL,
      updated_at    TEXT NOT NULL,
      deleted_at    TEXT,
      FOREIGN KEY (role_id) REFERENCES roles(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_users_username  ON users(username)`,
    `CREATE INDEX IF NOT EXISTS idx_users_role_id   ON users(role_id)`,
    `CREATE INDEX IF NOT EXISTS idx_users_status    ON users(status)`,

    // ---------------------------------------------------------
    // Menus
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS menus (
      id          TEXT PRIMARY KEY NOT NULL,
      code        TEXT NOT NULL UNIQUE,
      name        TEXT NOT NULL,
      route       TEXT NOT NULL DEFAULT '',
      icon        TEXT NOT NULL DEFAULT '',
      "group"     TEXT NOT NULL DEFAULT '',
      sort_order  INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      is_enabled  INTEGER NOT NULL DEFAULT 1 CHECK(is_enabled IN (0,1)),
      is_public   INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1)),
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL
    )`,

    `CREATE INDEX IF NOT EXISTS idx_menus_group ON menus("group")`,

    // ---------------------------------------------------------
    // Role Permissions
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS role_permissions (
      id            TEXT PRIMARY KEY NOT NULL,
      role_id       TEXT NOT NULL,
      menu_code     TEXT NOT NULL,
      can_view      INTEGER NOT NULL DEFAULT 0 CHECK(can_view IN (0,1)),
      can_create    INTEGER NOT NULL DEFAULT 0 CHECK(can_create IN (0,1)),
      can_edit      INTEGER NOT NULL DEFAULT 0 CHECK(can_edit IN (0,1)),
      can_delete    INTEGER NOT NULL DEFAULT 0 CHECK(can_delete IN (0,1)),
      can_configure INTEGER NOT NULL DEFAULT 0 CHECK(can_configure IN (0,1)),
      updated_at    TEXT NOT NULL,
      UNIQUE(role_id, menu_code),
      FOREIGN KEY (role_id) REFERENCES roles(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id   ON role_permissions(role_id)`,
    `CREATE INDEX IF NOT EXISTS idx_role_permissions_menu_code ON role_permissions(menu_code)`,

    // ---------------------------------------------------------
    // User Sessions
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS user_sessions (
      id           TEXT PRIMARY KEY NOT NULL,
      user_id      TEXT NOT NULL,
      device_info  TEXT NOT NULL DEFAULT '',
      created_at   TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      is_active    INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
      expires_at   TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id   ON user_sessions(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active)`,

    // ---------------------------------------------------------
    // Audit Logs (append-only)
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id           TEXT PRIMARY KEY NOT NULL,
      timestamp    TEXT NOT NULL,
      source       TEXT NOT NULL DEFAULT 'app',
      user_id      TEXT,
      user_name    TEXT,
      entity       TEXT NOT NULL,
      action       TEXT NOT NULL,
      description  TEXT NOT NULL,
      entity_id    TEXT,
      before_value TEXT,
      after_value  TEXT
    )`,

    `CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id   ON audit_logs(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_entity    ON audit_logs(entity)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_action    ON audit_logs(action)`,

    // ---------------------------------------------------------
    // Stores
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS stores (
      id         TEXT PRIMARY KEY NOT NULL,
      code       TEXT NOT NULL UNIQUE,
      name       TEXT NOT NULL,
      address    TEXT NOT NULL DEFAULT '',
      phone      TEXT NOT NULL DEFAULT '',
      email      TEXT NOT NULL DEFAULT '',
      status     TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    // ---------------------------------------------------------
    // Product Categories
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS product_categories (
      id          TEXT PRIMARY KEY NOT NULL,
      name        TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      color       TEXT NOT NULL DEFAULT '#4f6ef7',
      icon        TEXT NOT NULL DEFAULT 'pi pi-tag',
      sort_order  INTEGER NOT NULL DEFAULT 0,
      is_active   INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL
    )`,

    // ---------------------------------------------------------
    // Products
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS products (
      id             TEXT PRIMARY KEY NOT NULL,
      code           TEXT NOT NULL UNIQUE,
      name           TEXT NOT NULL,
      category_id    TEXT NOT NULL,
      description    TEXT NOT NULL DEFAULT '',
      unit           TEXT NOT NULL DEFAULT 'pcs',
      purchase_price INTEGER NOT NULL DEFAULT 0,
      selling_price  INTEGER NOT NULL DEFAULT 0,
      stock          INTEGER NOT NULL DEFAULT 0,
      minimum_stock  INTEGER NOT NULL DEFAULT 0,
      is_active      INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
      image_url      TEXT,
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL,
      deleted_at     TEXT,
      FOREIGN KEY (category_id) REFERENCES product_categories(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id)`,
    `CREATE INDEX IF NOT EXISTS idx_products_is_active   ON products(is_active)`,
    `CREATE INDEX IF NOT EXISTS idx_products_stock       ON products(stock)`,

    // ---------------------------------------------------------
    // Stock Movements
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS stock_movements (
      id               TEXT PRIMARY KEY NOT NULL,
      store_id         TEXT NOT NULL,
      product_id       TEXT NOT NULL,
      movement_type    TEXT NOT NULL CHECK(movement_type IN ('opening','in','out','adjustment','sales_deduction','return')),
      quantity         INTEGER NOT NULL,
      previous_stock   INTEGER NOT NULL,
      current_stock    INTEGER NOT NULL,
      reference_number TEXT,
      notes            TEXT,
      created_by       TEXT NOT NULL,
      created_at       TEXT NOT NULL,
      FOREIGN KEY (store_id)   REFERENCES stores(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_stock_movements_product_id ON stock_movements(product_id)`,
    `CREATE INDEX IF NOT EXISTS idx_stock_movements_store_id   ON stock_movements(store_id)`,
    `CREATE INDEX IF NOT EXISTS idx_stock_movements_created_at ON stock_movements(created_at)`,

    // ---------------------------------------------------------
    // Orders
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS orders (
      id                     TEXT PRIMARY KEY NOT NULL,
      order_number           TEXT NOT NULL UNIQUE,
      store_id               TEXT NOT NULL,
      order_type             TEXT NOT NULL CHECK(order_type IN ('dine_in','take_away')),
      table_number           TEXT,
      customer_name          TEXT,
      order_date             TEXT NOT NULL,
      cashier_id             TEXT NOT NULL,
      subtotal               INTEGER NOT NULL DEFAULT 0,
      discount_amount        INTEGER NOT NULL DEFAULT 0,
      discount_percent       REAL    NOT NULL DEFAULT 0,
      tax_amount             INTEGER NOT NULL DEFAULT 0,
      tax_percent            REAL    NOT NULL DEFAULT 0,
      service_charge_amount  INTEGER NOT NULL DEFAULT 0,
      service_charge_percent REAL    NOT NULL DEFAULT 0,
      grand_total            INTEGER NOT NULL DEFAULT 0,
      payment_status         TEXT NOT NULL DEFAULT 'unpaid'    CHECK(payment_status IN ('unpaid','partial','paid','refunded','voided')),
      order_status           TEXT NOT NULL DEFAULT 'draft'     CHECK(order_status   IN ('draft','pending','processing','completed','cancelled')),
      cancel_reason          TEXT,
      notes                  TEXT,
      sync_status            TEXT NOT NULL DEFAULT 'pending'   CHECK(sync_status    IN ('pending','syncing','synced','failed','conflict')),
      created_at             TEXT NOT NULL,
      updated_at             TEXT NOT NULL,
      FOREIGN KEY (store_id)   REFERENCES stores(id),
      FOREIGN KEY (cashier_id) REFERENCES users(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_orders_store_id       ON orders(store_id)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_cashier_id     ON orders(cashier_id)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_order_date     ON orders(order_date)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_order_status   ON orders(order_status)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_sync_status    ON orders(sync_status)`,

    // ---------------------------------------------------------
    // Order Items
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS order_items (
      id              TEXT PRIMARY KEY NOT NULL,
      order_id        TEXT NOT NULL,
      product_id      TEXT NOT NULL,
      product_code    TEXT NOT NULL,
      product_name    TEXT NOT NULL,
      quantity        INTEGER NOT NULL DEFAULT 1,
      unit_price      INTEGER NOT NULL DEFAULT 0,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      subtotal        INTEGER NOT NULL DEFAULT 0,
      notes           TEXT,
      created_at      TEXT NOT NULL,
      FOREIGN KEY (order_id)   REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_order_items_order_id   ON order_items(order_id)`,
    `CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id)`,

    // ---------------------------------------------------------
    // Payments
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS payments (
      id                       TEXT PRIMARY KEY NOT NULL,
      order_id                 TEXT NOT NULL,
      store_id                 TEXT NOT NULL,
      payment_method           TEXT NOT NULL CHECK(payment_method IN ('cash','qris','edc_debit','edc_credit','transfer')),
      amount                   INTEGER NOT NULL DEFAULT 0,
      received_amount          INTEGER,
      change_amount            INTEGER,
      qris_reference_number    TEXT,
      qris_qr_string           TEXT,
      qris_qr_image_base64     TEXT,
      qris_provider_name       TEXT,
      qris_expires_at          TEXT,
      qris_payment_status      TEXT CHECK(qris_payment_status IN ('pending','paid','expired','cancelled','failed')),
      edc_terminal_id          TEXT,
      edc_terminal_name        TEXT,
      edc_card_type            TEXT CHECK(edc_card_type IN ('debit','credit')),
      edc_approval_code        TEXT,
      edc_trace_number         TEXT,
      edc_bank_name            TEXT,
      transfer_virtual_account TEXT,
      transfer_bank_code       TEXT,
      transfer_bank_name       TEXT,
      transfer_expires_at      TEXT,
      provider_transaction_id  TEXT,
      provider_raw_response    TEXT,
      payment_status           TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','partial','paid','refunded','voided')),
      paid_at                  TEXT,
      confirmed_by             TEXT,
      cashier_id               TEXT NOT NULL,
      sync_status              TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending','syncing','synced','failed','conflict')),
      created_at               TEXT NOT NULL,
      updated_at               TEXT NOT NULL,
      FOREIGN KEY (order_id)   REFERENCES orders(id),
      FOREIGN KEY (store_id)   REFERENCES stores(id),
      FOREIGN KEY (cashier_id) REFERENCES users(id)
    )`,

    `CREATE INDEX IF NOT EXISTS idx_payments_order_id       ON payments(order_id)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_cashier_id     ON payments(cashier_id)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_payment_method ON payments(payment_method)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_payment_status ON payments(payment_status)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_sync_status    ON payments(sync_status)`,

    // ---------------------------------------------------------
    // System Settings
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS system_settings (
      key        TEXT PRIMARY KEY NOT NULL,
      value      TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    )`,

    // ---------------------------------------------------------
    // Sync Queue
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS sync_queue (
      id              TEXT PRIMARY KEY NOT NULL,
      entity          TEXT NOT NULL,
      entity_id       TEXT NOT NULL,
      action          TEXT NOT NULL CHECK(action IN ('create','update','delete')),
      payload         TEXT NOT NULL,
      idempotency_key TEXT NOT NULL UNIQUE,
      sync_status     TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending','syncing','synced','failed','conflict')),
      retry_count     INTEGER NOT NULL DEFAULT 0,
      last_error      TEXT,
      created_at      TEXT NOT NULL,
      updated_at      TEXT NOT NULL
    )`,

    `CREATE INDEX IF NOT EXISTS idx_sync_queue_sync_status ON sync_queue(sync_status)`,
    `CREATE INDEX IF NOT EXISTS idx_sync_queue_entity      ON sync_queue(entity)`,

    // ---------------------------------------------------------
    // Sync Logs
    // ---------------------------------------------------------
    `CREATE TABLE IF NOT EXISTS sync_logs (
      id          TEXT PRIMARY KEY NOT NULL,
      started_at  TEXT NOT NULL,
      finished_at TEXT,
      status      TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running','success','failed','partial')),
      uploaded    INTEGER NOT NULL DEFAULT 0,
      downloaded  INTEGER NOT NULL DEFAULT 0,
      errors      INTEGER NOT NULL DEFAULT 0,
      message     TEXT,
      created_at  TEXT NOT NULL
    )`,

    // =========================================================
    // SEED DATA
    // =========================================================

    // ---------------------------------------------------------
    // Default Roles
    // ---------------------------------------------------------
    `INSERT OR IGNORE INTO roles (id, name, description, created_at, updated_at) VALUES
      ('role-super-admin', 'Super Admin',     'Full system access',          datetime('now'), datetime('now')),
      ('role-admin',       'Admin',           'Administrative access',       datetime('now'), datetime('now')),
      ('role-manager',     'Manager',         'Store manager access',        datetime('now'), datetime('now')),
      ('role-cashier',     'Cashier',         'POS terminal access',         datetime('now'), datetime('now')),
      ('role-inventory',   'Inventory Staff', 'Inventory management access', datetime('now'), datetime('now'))`,

    // ---------------------------------------------------------
    // Default Store
    // ---------------------------------------------------------
    `INSERT OR IGNORE INTO stores (id, code, name, address, phone, email, status, created_at, updated_at) VALUES
      ('store-default', 'MAIN', 'Main Store', '', '', '', 'active', datetime('now'), datetime('now'))`,

    // ---------------------------------------------------------
    // Menu Entries
    // Every page in the app has a menu entry. The sidebar and
    // permission engine are both driven by this table — if a
    // menu entry is missing, the page will be inaccessible.
    //
    // Groups:
    //   Dashboard | POS | Administration | Inventory | Reports | Settings
    //
    // Columns: id, code, name, route, icon, group, sort_order,
    //          description, is_enabled, is_public, created_at, updated_at
    // ---------------------------------------------------------
    `INSERT OR IGNORE INTO menus
      (id, code, name, route, icon, "group", sort_order, description, is_enabled, is_public, created_at, updated_at)
     VALUES
      -- ── Dashboard ───────────────────────────────────────────
      ('menu-dashboard',      'DASHBOARD',      'Dashboard',        '/dashboard',              'pi pi-home',           'Dashboard',      10,  'Main dashboard overview',               1, 0, datetime('now'), datetime('now')),

      -- ── POS ─────────────────────────────────────────────────
      ('menu-pos',            'POS',            'Cashier',          '/pos',                    'pi pi-shopping-cart',  'POS',            20,  'POS terminal / cashier interface',      1, 0, datetime('now'), datetime('now')),
      ('menu-orders',         'ORDERS',         'Orders',           '/orders',                 'pi pi-list',           'POS',            21,  'Order list and history',                1, 0, datetime('now'), datetime('now')),
      ('menu-payments',       'PAYMENTS',       'Payments',         '/payments',               'pi pi-credit-card',    'POS',            22,  'Payment history',                       1, 0, datetime('now'), datetime('now')),

      -- ── Inventory ───────────────────────────────────────────
      ('menu-products',       'PRODUCTS',       'Products',         '/inventory/products',     'pi pi-box',            'Inventory',      30,  'Product catalog management',            1, 0, datetime('now'), datetime('now')),
      ('menu-categories',     'CATEGORIES',     'Categories',       '/inventory/categories',   'pi pi-tags',           'Inventory',      31,  'Product category management',           1, 0, datetime('now'), datetime('now')),
      ('menu-stock',          'STOCK',          'Stock',            '/inventory/stock',        'pi pi-warehouse',      'Inventory',      32,  'Stock movements and adjustments',       1, 0, datetime('now'), datetime('now')),

      -- ── Administration ──────────────────────────────────────
      ('menu-users',          'USERS',          'Users',            '/users',                  'pi pi-users',          'Administration', 40,  'User account management',               1, 0, datetime('now'), datetime('now')),
      ('menu-roles',          'ROLES',          'Roles',            '/roles',                  'pi pi-shield',         'Administration', 41,  'Role management',                       1, 0, datetime('now'), datetime('now')),
      ('menu-menus',          'MENUS',          'Menu Config',      '/menus',                  'pi pi-sitemap',        'Administration', 42,  'Application menu configuration',        1, 0, datetime('now'), datetime('now')),
      ('menu-access-matrix',  'ACCESS_MATRIX',  'Access Matrix',    '/access-matrix',          'pi pi-lock',           'Administration', 43,  'Role permission matrix',                1, 0, datetime('now'), datetime('now')),
      ('menu-stores',         'STORES',         'Stores',           '/stores',                 'pi pi-building',       'Administration', 44,  'Outlet / store management',             1, 0, datetime('now'), datetime('now')),
      ('menu-sessions',       'SESSIONS',       'Sessions',         '/sessions',               'pi pi-desktop',        'Administration', 45,  'Active session management',             1, 0, datetime('now'), datetime('now')),
      ('menu-audit',          'AUDIT',          'Audit Log',        '/audit',                  'pi pi-history',        'Administration', 46,  'System audit trail',                    1, 0, datetime('now'), datetime('now')),

      -- ── Reports ─────────────────────────────────────────────
      ('menu-report-sales',   'REPORT_SALES',   'Sales Report',     '/reports/sales',          'pi pi-chart-bar',      'Reports',        50,  'Daily / monthly sales report',          1, 0, datetime('now'), datetime('now')),
      ('menu-report-stock',   'REPORT_STOCK',   'Stock Report',     '/reports/stock',          'pi pi-chart-line',     'Reports',        51,  'Stock movement report',                 1, 0, datetime('now'), datetime('now')),
      ('menu-report-payment', 'REPORT_PAYMENT', 'Payment Report',   '/reports/payments',       'pi pi-chart-pie',      'Reports',        52,  'Payment method breakdown report',       1, 0, datetime('now'), datetime('now')),

      -- ── Settings ────────────────────────────────────────────
      ('menu-settings-general',  'SETTINGS_GENERAL',  'General Settings',  '/settings/general',   'pi pi-cog',          'Settings',       60,  'Application and restaurant settings',   1, 0, datetime('now'), datetime('now')),
      ('menu-settings-database', 'SETTINGS_DATABASE', 'Database',          '/settings/database',  'pi pi-database',     'Settings',       61,  'Database status and backup',            1, 0, datetime('now'), datetime('now')),
      ('menu-settings-sync',     'SETTINGS_SYNC',     'Synchronization',   '/settings/sync',      'pi pi-sync',         'Settings',       62,  'Remote sync configuration',             1, 0, datetime('now'), datetime('now')),
      ('menu-settings-receipt',  'SETTINGS_RECEIPT',  'Receipt',           '/settings/receipt',   'pi pi-print',        'Settings',       63,  'Receipt and printer configuration',     1, 0, datetime('now'), datetime('now')),
      ('menu-settings-payment',  'SETTINGS_PAYMENT',  'Payment Methods',   '/settings/payment',   'pi pi-wallet',       'Settings',       64,  'Payment method configuration (QRIS, EDC, Transfer)', 1, 0, datetime('now'), datetime('now'))`,

    // ---------------------------------------------------------
    // Default Role Permissions
    // Super Admin gets full access to every menu.
    // Other roles get a sensible restricted default that admins
    // can then adjust via the Access Matrix page.
    // ---------------------------------------------------------

    // Super Admin — full access to all menus
    `INSERT OR IGNORE INTO role_permissions
      (id, role_id, menu_code, can_view, can_create, can_edit, can_delete, can_configure, updated_at)
     SELECT
       'rp-super-' || code,
       'role-super-admin',
       code,
       1, 1, 1, 1, 1,
       datetime('now')
     FROM menus`,

    // Cashier — POS, orders, payments (view+create), dashboard (view only)
    `INSERT OR IGNORE INTO role_permissions
      (id, role_id, menu_code, can_view, can_create, can_edit, can_delete, can_configure, updated_at)
     VALUES
      ('rp-cashier-DASHBOARD',  'role-cashier', 'DASHBOARD',  1, 0, 0, 0, 0, datetime('now')),
      ('rp-cashier-POS',        'role-cashier', 'POS',        1, 1, 1, 0, 0, datetime('now')),
      ('rp-cashier-ORDERS',     'role-cashier', 'ORDERS',     1, 1, 1, 0, 0, datetime('now')),
      ('rp-cashier-PAYMENTS',   'role-cashier', 'PAYMENTS',   1, 1, 0, 0, 0, datetime('now')),
      ('rp-cashier-PRODUCTS',   'role-cashier', 'PRODUCTS',   1, 0, 0, 0, 0, datetime('now')),
      ('rp-cashier-CATEGORIES', 'role-cashier', 'CATEGORIES', 1, 0, 0, 0, 0, datetime('now'))`,

    // Inventory Staff — inventory pages full, POS read-only
    `INSERT OR IGNORE INTO role_permissions
      (id, role_id, menu_code, can_view, can_create, can_edit, can_delete, can_configure, updated_at)
     VALUES
      ('rp-inv-DASHBOARD',  'role-inventory', 'DASHBOARD',  1, 0, 0, 0, 0, datetime('now')),
      ('rp-inv-PRODUCTS',   'role-inventory', 'PRODUCTS',   1, 1, 1, 1, 0, datetime('now')),
      ('rp-inv-CATEGORIES', 'role-inventory', 'CATEGORIES', 1, 1, 1, 1, 0, datetime('now')),
      ('rp-inv-STOCK',      'role-inventory', 'STOCK',      1, 1, 1, 0, 0, datetime('now')),
      ('rp-inv-ORDERS',     'role-inventory', 'ORDERS',     1, 0, 0, 0, 0, datetime('now'))`,

    // Manager — everything except user/role/menu admin and system settings
    `INSERT OR IGNORE INTO role_permissions
      (id, role_id, menu_code, can_view, can_create, can_edit, can_delete, can_configure, updated_at)
     VALUES
      ('rp-mgr-DASHBOARD',       'role-manager', 'DASHBOARD',       1, 0, 0, 0, 0, datetime('now')),
      ('rp-mgr-POS',             'role-manager', 'POS',             1, 1, 1, 0, 0, datetime('now')),
      ('rp-mgr-ORDERS',          'role-manager', 'ORDERS',          1, 1, 1, 1, 0, datetime('now')),
      ('rp-mgr-PAYMENTS',        'role-manager', 'PAYMENTS',        1, 1, 0, 0, 0, datetime('now')),
      ('rp-mgr-PRODUCTS',        'role-manager', 'PRODUCTS',        1, 1, 1, 1, 0, datetime('now')),
      ('rp-mgr-CATEGORIES',      'role-manager', 'CATEGORIES',      1, 1, 1, 1, 0, datetime('now')),
      ('rp-mgr-STOCK',           'role-manager', 'STOCK',           1, 1, 1, 0, 0, datetime('now')),
      ('rp-mgr-STORES',          'role-manager', 'STORES',          1, 0, 1, 0, 0, datetime('now')),
      ('rp-mgr-AUDIT',           'role-manager', 'AUDIT',           1, 0, 0, 0, 0, datetime('now')),
      ('rp-mgr-REPORT_SALES',    'role-manager', 'REPORT_SALES',    1, 0, 0, 0, 0, datetime('now')),
      ('rp-mgr-REPORT_STOCK',    'role-manager', 'REPORT_STOCK',    1, 0, 0, 0, 0, datetime('now')),
      ('rp-mgr-REPORT_PAYMENT',  'role-manager', 'REPORT_PAYMENT',  1, 0, 0, 0, 0, datetime('now')),
      ('rp-mgr-SETTINGS_RECEIPT','role-manager', 'SETTINGS_RECEIPT',1, 0, 1, 0, 1, datetime('now')),
      ('rp-mgr-SETTINGS_PAYMENT','role-manager', 'SETTINGS_PAYMENT',1, 0, 1, 0, 1, datetime('now'))`,

    // Admin — same as manager + user & role management, all settings
    `INSERT OR IGNORE INTO role_permissions
      (id, role_id, menu_code, can_view, can_create, can_edit, can_delete, can_configure, updated_at)
     SELECT
       'rp-admin-' || code,
       'role-admin',
       code,
       1, 1, 1, 1, 1,
       datetime('now')
     FROM menus
     WHERE code NOT IN ('ACCESS_MATRIX', 'MENUS', 'SETTINGS_DATABASE', 'SETTINGS_SYNC')`,

    // ---------------------------------------------------------
    // Default System Settings
    // ---------------------------------------------------------
    `INSERT OR IGNORE INTO system_settings (key, value, updated_at) VALUES
      ('app_name',                 'Restaurant POS',                  datetime('now')),
      ('restaurant_name',          'My Restaurant',                   datetime('now')),
      ('default_store_id',         'store-default',                   datetime('now')),
      ('currency',                 'IDR',                             datetime('now')),
      ('timezone',                 'Asia/Jakarta',                    datetime('now')),
      ('tax_percent',              '11',                              datetime('now')),
      ('service_charge_percent',   '0',                               datetime('now')),
      ('receipt_footer',           'Thank you for dining with us!',   datetime('now')),
      ('receipt_printer_width',    '80',                              datetime('now')),
      ('session_timeout_hours',    '8',                               datetime('now')),
      ('qris_enabled',             '1',                               datetime('now')),
      ('qris_mode',                'static',                          datetime('now')),
      ('qris_static_string',       '',                                datetime('now')),
      ('qris_provider_name',       'QRIS Static',                     datetime('now')),
      ('edc_enabled',              '0',                               datetime('now')),
      ('edc_terminal_id',          '',                                datetime('now')),
      ('edc_terminal_name',        '',                                datetime('now')),
      ('edc_bank_name',            '',                                datetime('now')),
      ('transfer_enabled',         '0',                               datetime('now')),
      ('transfer_bank_code',       '',                                datetime('now')),
      ('transfer_bank_name',       '',                                datetime('now')),
      ('sync_enabled',             '0',                               datetime('now')),
      ('sync_api_url',             '',                                datetime('now')),
      ('sync_interval_minutes',    '30',                              datetime('now'))`,
  ],
}
