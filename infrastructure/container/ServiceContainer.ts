// ============================================================
// Service Container — Lightweight Manual DI
// Registered once at app startup in plugins/container.client.ts
// All services are singletons scoped to the app lifetime.
// ============================================================
import type { IDatabaseAdapter } from '~/domain/interfaces/index'

type Constructor<T> = new (...args: never[]) => T

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ServiceFactory<T> = () => T | Promise<T>

interface ServiceEntry<T> {
  instance?: T
  factory?: ServiceFactory<T>
}

class ServiceContainer {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private registry = new Map<string, ServiceEntry<any>>()

  /**
   * Register a singleton instance directly.
   */
  register<T>(token: string | Constructor<T>, instance: T): void {
    const key = typeof token === 'string' ? token : token.name
    this.registry.set(key, { instance })
  }

  /**
   * Register a lazy factory — instance is created on first resolve().
   */
  registerFactory<T>(token: string | Constructor<T>, factory: ServiceFactory<T>): void {
    const key = typeof token === 'string' ? token : token.name
    this.registry.set(key, { factory })
  }

  /**
   * Resolve a service. Throws if not registered.
   * Lazily creates the instance from factory on first call.
   */
  async resolve<T>(token: string | Constructor<T>): Promise<T> {
    const key = typeof token === 'string' ? token : token.name
    const entry = this.registry.get(key) as ServiceEntry<T> | undefined

    if (!entry) {
      throw new Error(`[ServiceContainer] Service not registered: ${key}`)
    }

    if (entry.instance !== undefined) {
      return entry.instance
    }

    if (entry.factory) {
      const instance = await entry.factory()
      entry.instance = instance
      this.registry.set(key, entry)
      return instance
    }

    throw new Error(`[ServiceContainer] No instance or factory for: ${key}`)
  }

  /**
   * Synchronous resolve — only works for already-instantiated singletons.
   * Use for services that are guaranteed to be initialized before access.
   */
  resolveSync<T>(token: string | Constructor<T>): T {
    const key = typeof token === 'string' ? token : token.name
    const entry = this.registry.get(key) as ServiceEntry<T> | undefined

    if (!entry?.instance) {
      throw new Error(`[ServiceContainer] Service not ready for sync resolve: ${key}. Call initialize() first.`)
    }

    return entry.instance
  }

  has(token: string | Constructor<unknown>): boolean {
    const key = typeof token === 'string' ? token : token.name
    return this.registry.has(key)
  }

  reset(): void {
    this.registry.clear()
  }
}

// Global singleton container
export const container = new ServiceContainer()

// Token constants — use these instead of class references to avoid circular imports
export const TOKENS = {
  DatabaseAdapter:    'DatabaseAdapter',
  AuditService:       'AuditService',
  SessionService:     'SessionService',
  AuthService:        'AuthService',
  UserService:        'UserService',
  RoleService:        'RoleService',
  MenuService:        'MenuService',
  PermissionService:  'PermissionService',
  StoreService:       'StoreService',
  ProductService:     'ProductService',
  CategoryService:    'CategoryService',
  StockService:       'StockService',
  OrderService:       'OrderService',
  PaymentService:     'PaymentService',
  ReceiptService:     'ReceiptService',
  ReportService:      'ReportService',
  SyncService:        'SyncService',
  SettingsService:    'SettingsService',
  NetworkAdapter:     'NetworkAdapter',
  PrinterAdapter:     'PrinterAdapter',
  QrisAdapter:        'QrisAdapter',
  EdcAdapter:         'EdcAdapter',
} as const

export type TokenKey = keyof typeof TOKENS

// Convenience typed getter — avoids casting at every call site
export async function getService<T>(token: string): Promise<T> {
  return container.resolve<T>(token)
}

export function getServiceSync<T>(token: string): T {
  return container.resolveSync<T>(token)
}

// Expose the db adapter directly for use in repositories during setup
export function getDb(): IDatabaseAdapter {
  return container.resolveSync<IDatabaseAdapter>(TOKENS.DatabaseAdapter)
}
