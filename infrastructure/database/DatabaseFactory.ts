// ============================================================
// Database Factory
// Selects the correct adapter based on platform at runtime.
// Called once during app startup by the DI container plugin.
// ============================================================
import { platformDetector } from '../platform/PlatformDetector'
import type { IDatabaseAdapter } from '~/domain/interfaces/index'

export async function createDatabaseAdapter(): Promise<IDatabaseAdapter> {
  if (platformDetector.isAndroid()) {
    // Dynamic import keeps Capacitor out of the browser bundle
    const { SqliteAdapter } = await import('./sqlite/SqliteAdapter')
    return new SqliteAdapter()
  } else {
    const { IndexedDbAdapter } = await import('./indexeddb/IndexedDbAdapter')
    return new IndexedDbAdapter()
  }
}
