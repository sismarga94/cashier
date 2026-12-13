// ============================================================
// DI Container Plugin (client-only)
// Runs once at app startup. Wires all services and repositories.
// ============================================================
import { defineNuxtPlugin } from '#app'
import { container, TOKENS } from '~/infrastructure/container/ServiceContainer'
import { createDatabaseAdapter } from '~/infrastructure/database/DatabaseFactory'
import { MigrationRunner } from '~/infrastructure/database/migrations/MigrationRunner'
// Services
import { SettingsService }           from '~/application/services/SettingsService'
import { AuditService }              from '~/application/services/AuditService'
import { AuthService }               from '~/application/services/AuthService'
import { UserService }               from '~/application/services/UserService'
import { RoleService }               from '~/application/services/RoleService'
import { MenuService }               from '~/application/services/MenuService'
import { SessionManagementService }  from '~/application/services/SessionManagementService'
import { StoreService }              from '~/application/services/StoreService'
import { CategoryService }           from '~/application/services/CategoryService'
import { ProductService }            from '~/application/services/ProductService'
import { StockService }              from '~/application/services/StockService'
import { OrderService }              from '~/application/services/OrderService'
import { PaymentService }            from '~/application/services/PaymentService'
import { ReceiptService }            from '~/application/services/ReceiptService'
import { SyncService }               from '~/application/services/SyncService'
import { ReportingService }          from '~/application/services/ReportingService'
import { PermissionGuard }           from '~/application/services/PermissionGuard'
// Repositories
import { UserRepository }            from '~/infrastructure/repositories/UserRepository'
import { RoleRepository }            from '~/infrastructure/repositories/RoleRepository'
import { MenuRepository }            from '~/infrastructure/repositories/MenuRepository'
import { StoreRepository }           from '~/infrastructure/repositories/StoreRepository'
import { CategoryRepository }        from '~/infrastructure/repositories/CategoryRepository'
import { ProductRepository }         from '~/infrastructure/repositories/ProductRepository'
import { StockMovementRepository }   from '~/infrastructure/repositories/StockMovementRepository'
import { OrderRepository }           from '~/infrastructure/repositories/OrderRepository'
import { OrderItemRepository }       from '~/infrastructure/repositories/OrderItemRepository'
import { PaymentRepository }         from '~/infrastructure/repositories/PaymentRepository'
import { SyncQueueRepository }       from '~/infrastructure/repositories/SyncQueueRepository'
import { SyncLogRepository }         from '~/infrastructure/repositories/SyncLogRepository'
// Adapters
import { StaticQrisAdapter }         from '~/infrastructure/adapters/StaticQrisAdapter'
import { NetworkAdapter }            from '~/infrastructure/adapters/NetworkAdapter'

export default defineNuxtPlugin(async () => {
  // 1. Platform-appropriate database adapter
  const db = await createDatabaseAdapter()
  await db.initialize()
  container.register(TOKENS.DatabaseAdapter, db)

  // 2. Run pending migrations (idempotent)
  const migrationRunner = new MigrationRunner(db)
  await migrationRunner.runPending()

  // 3. Core services — dependency order matters
  const settingsService = new SettingsService(db)
  container.register(TOKENS.SettingsService, settingsService)

  const auditService = new AuditService(db)
  container.register(TOKENS.AuditService, auditService)

  const authService = new AuthService(db, auditService, settingsService)
  container.register(TOKENS.AuthService, authService)
  container.register(TOKENS.SessionService, authService)

  // 3b. Permission guard — depends on authService (ISessionService)
  const permissionGuard = new PermissionGuard(authService)
  container.register(TOKENS.PermissionService, permissionGuard)

  // 4. Repositories
  const userRepo          = new UserRepository(db)
  const roleRepo          = new RoleRepository(db)
  const menuRepo          = new MenuRepository(db)
  const storeRepo         = new StoreRepository(db)
  const categoryRepo      = new CategoryRepository(db)
  const productRepo       = new ProductRepository(db)
  const stockMovementRepo = new StockMovementRepository(db)
  const orderRepo         = new OrderRepository(db)
  const orderItemRepo     = new OrderItemRepository(db)
  const paymentRepo       = new PaymentRepository(db)

  // 5. Payment adapters
  const qrisString  = await settingsService.get('qris_string', '')
  const qrisAdapter = new StaticQrisAdapter(qrisString)
  container.register(TOKENS.QrisAdapter, qrisAdapter)

  // 6. Domain services
  const userService = new UserService(userRepo, authService, auditService)
  container.register(TOKENS.UserService, userService)

  const roleService = new RoleService(roleRepo, auditService)
  container.register(TOKENS.RoleService, roleService)

  const menuService = new MenuService(menuRepo, auditService)
  container.register(TOKENS.MenuService, menuService)

  const sessionManagementService = new SessionManagementService(db, auditService)
  container.register('SessionManagementService', sessionManagementService)

  const storeService = new StoreService(storeRepo, auditService)
  container.register(TOKENS.StoreService, storeService)

  const categoryService = new CategoryService(categoryRepo, auditService)
  container.register(TOKENS.CategoryService, categoryService)

  const productService = new ProductService(productRepo, categoryRepo, auditService)
  container.register(TOKENS.ProductService, productService)

  const stockService = new StockService(db, productRepo, stockMovementRepo, auditService)
  container.register(TOKENS.StockService, stockService)

  const orderService = new OrderService(
    orderRepo, orderItemRepo, productRepo, storeRepo, settingsService, auditService,
  )
  container.register(TOKENS.OrderService, orderService)

  const paymentService = new PaymentService(
    db, orderRepo, orderItemRepo, paymentRepo, stockMovementRepo, productRepo,
    orderService, qrisAdapter, auditService,
  )
  container.register(TOKENS.PaymentService, paymentService)

  const receiptService = new ReceiptService(settingsService)
  container.register(TOKENS.ReceiptService, receiptService)

  // 7. Phase 6 — Sync services
  const syncQueueRepo = new SyncQueueRepository(db)
  const syncLogRepo   = new SyncLogRepository(db)
  const networkAdapter = new NetworkAdapter()
  container.register(TOKENS.NetworkAdapter, networkAdapter)

  const syncService = new SyncService(
    syncQueueRepo, syncLogRepo, settingsService, networkAdapter, auditService,
  )
  container.register(TOKENS.SyncService, syncService)

  // 8. Phase 7 — Reporting service
  const reportingService = new ReportingService(db)
  container.register(TOKENS.ReportService, reportingService)

  // 9. Seed default super admin if no users exist yet
  await seedDefaultAdminIfNeeded(userService, authService)

  console.info('[Container] Services initialized successfully')
})

async function seedDefaultAdminIfNeeded(
  userService: UserService,
  authService: AuthService,
): Promise<void> {
  try {
    const users = await userService.getAll()
    if (users.length > 0) return

    const passwordHash = await authService.hashPassword('Admin123')
    const db = container.resolveSync<import('~/domain/interfaces/index').IDatabaseAdapter>(TOKENS.DatabaseAdapter)
    const now = new Date().toISOString()
    const { v4: uuidv4 } = await import('uuid')

    await db.execute(
      `INSERT INTO users (id, username, fullname, email, password_hash, role_id, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), 'admin', 'Super Administrator', 'admin@restaurant.local',
       passwordHash, 'role-super-admin', 'active', now, now],
    )

    console.info('[Container] Default admin seeded — username: admin, password: Admin123')
  } catch (err) {
    console.warn('[Container] Could not seed default admin:', err)
  }
}
