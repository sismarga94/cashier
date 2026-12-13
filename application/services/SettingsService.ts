// ============================================================
// Settings Service
// Reads and writes system_settings table.
// Acts as the central configuration store for all services.
// ============================================================
import type { IDatabaseAdapter } from '~/domain/interfaces/index'
import type { SystemSetting } from '~/domain/entities/Order'
import { DatabaseError } from '~/domain/errors/DomainErrors'

export class SettingsService {
  private cache = new Map<string, string>()
  private cacheLoaded = false

  constructor(private readonly db: IDatabaseAdapter) {}

  private async loadAll(): Promise<void> {
    if (this.cacheLoaded) return
    const rows = await this.db.query<{ key: string; value: string }>(
      'SELECT key, value FROM system_settings',
    )
    for (const row of rows) {
      this.cache.set(row.key, row.value)
    }
    this.cacheLoaded = true
  }

  async get(key: string, defaultValue = ''): Promise<string> {
    await this.loadAll()
    return this.cache.get(key) ?? defaultValue
  }

  async getNumber(key: string, defaultValue = 0): Promise<number> {
    const val = await this.get(key)
    const n = Number(val)
    return isNaN(n) ? defaultValue : n
  }

  async getBoolean(key: string, defaultValue = false): Promise<boolean> {
    const val = await this.get(key)
    if (val === '') return defaultValue
    return val === '1' || val === 'true'
  }

  async set(key: string, value: string): Promise<void> {
    const now = new Date().toISOString()
    const existing = await this.db.query<{ key: string }>(
      'SELECT key FROM system_settings WHERE key = ?',
      [key],
    )
    if (existing.length > 0) {
      await this.db.execute(
        'UPDATE system_settings SET value = ?, updated_at = ? WHERE key = ?',
        [value, now, key],
      )
    } else {
      // id = key so InMemoryAdapter (tests) can find the row by primary key
      await this.db.execute(
        'INSERT INTO system_settings (id, key, value, updated_at) VALUES (?, ?, ?, ?)',
        [key, key, value, now],
      )
    }
    // Invalidate cache
    this.cache.set(key, value)
  }

  async setMany(entries: Record<string, string>): Promise<void> {
    await this.db.transaction(async (tx) => {
      const now = new Date().toISOString()
      for (const [key, value] of Object.entries(entries)) {
        const existing = await tx.query<{ key: string }>(
          'SELECT key FROM system_settings WHERE key = ?',
          [key],
        )
        if (existing.length > 0) {
          await tx.execute(
            'UPDATE system_settings SET value = ?, updated_at = ? WHERE key = ?',
            [value, now, key],
          )
        } else {
          await tx.execute(
            'INSERT INTO system_settings (id, key, value, updated_at) VALUES (?, ?, ?, ?)',
            [key, key, value, now],
          )
        }
        this.cache.set(key, value)
      }
    })
  }

  async getAll(): Promise<SystemSetting[]> {
    return this.db.query<SystemSetting>(
      'SELECT key, value, updated_at FROM system_settings ORDER BY key',
    )
  }

  /** Invalidate the in-memory cache (call after bulk operations) */
  invalidateCache(): void {
    this.cache.clear()
    this.cacheLoaded = false
  }
}
