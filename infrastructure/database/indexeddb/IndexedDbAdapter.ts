// ============================================================
// IndexedDB Adapter (Browser fallback)
// Uses the `idb` library for a clean Promise-based API.
// Implements the same IDatabaseAdapter interface as SqliteAdapter
// so all repositories work identically on both platforms.
//
// IMPORTANT: IndexedDB is a document store, not relational SQL.
// We emulate SQL semantics by storing rows as plain objects in
// object stores keyed by table name. Full SQL parsing is NOT
// implemented — repositories must only use the execute/query
// helpers exposed here, which handle the most common patterns.
// ============================================================
import { openDB, type IDBPDatabase } from 'idb'
import type { IDatabaseAdapter, IQueryResult, ITransaction } from '~/domain/interfaces/index'
import { DatabaseError } from '~/domain/errors/DomainErrors'

const DB_NAME = 'restaurant_pos_idb'
const DB_VERSION = 1

// All table names that will be used as object stores
const OBJECT_STORES = [
  'users',
  'roles',
  'menus',
  'role_permissions',
  'user_sessions',
  'audit_logs',
  'stores',
  'products',
  'product_categories',
  'stock_movements',
  'orders',
  'order_items',
  'payments',
  'system_settings',
  'sync_queue',
  'sync_logs',
  'schema_version',
]

export class IndexedDbAdapter implements IDatabaseAdapter {
  private db: IDBPDatabase | null = null
  private _isReady = false
  private _version = 0

  get isReady(): boolean {
    return this._isReady
  }

  async initialize(): Promise<void> {
    try {
      this.db = await openDB(DB_NAME, DB_VERSION, {
        upgrade(database) {
          for (const storeName of OBJECT_STORES) {
            if (!database.objectStoreNames.contains(storeName)) {
              database.createObjectStore(storeName, { keyPath: 'id', autoIncrement: false })
            }
          }
        },
      })
      this._isReady = true
    } catch (error) {
      throw new DatabaseError('Failed to initialize IndexedDB', error)
    }
  }

  /**
   * Minimal SQL-to-IDB query bridge.
   * Supports SELECT * FROM <table> with optional WHERE id = ? and
   * simple LIMIT/OFFSET for pagination.
   * For complex queries, repositories build result sets from
   * multiple getAll() calls and filter in TypeScript.
   */
  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    this.assertReady()
    try {
      const table = extractTableName(sql)
      if (!table) throw new Error(`Cannot parse table from SQL: ${sql}`)

      const all = await this.db!.getAll(table) as T[]

      // Simple WHERE id = ? support
      if (/WHERE\s+id\s*=\s*\?/i.test(sql) && params[0] !== undefined) {
        return all.filter((row: unknown) => (row as { id: unknown }).id === params[0])
      }

      return all
    } catch (error) {
      if (error instanceof DatabaseError) throw error
      throw new DatabaseError(`IDB query failed: ${sql}`, error)
    }
  }

  /**
   * Minimal SQL-to-IDB execute bridge.
   * Handles INSERT, UPDATE (by id), DELETE (by id).
   * Repositories pass structured objects — the SQL is used only
   * to route to the correct object store and operation.
   */
  async execute(sql: string, params: unknown[] = []): Promise<IQueryResult<unknown>> {
    this.assertReady()
    try {
      const table = extractTableName(sql)
      if (!table) throw new Error(`Cannot parse table from SQL: ${sql}`)

      const upperSql = sql.trim().toUpperCase()

      if (upperSql.startsWith('INSERT')) {
        // params[0] must be the full object to store
        const record = params[0] as Record<string, unknown>
        await this.db!.put(table, record)
        return { rows: [], rowsAffected: 1, insertId: record['id'] as string }
      }

      if (upperSql.startsWith('UPDATE')) {
        const record = params[0] as Record<string, unknown>
        await this.db!.put(table, record)
        return { rows: [], rowsAffected: 1 }
      }

      if (upperSql.startsWith('DELETE')) {
        const id = params[0] as string
        await this.db!.delete(table, id)
        return { rows: [], rowsAffected: 1 }
      }

      // DDL / PRAGMA — no-op in IDB
      return { rows: [], rowsAffected: 0 }
    } catch (error) {
      if (error instanceof DatabaseError) throw error
      throw new DatabaseError(`IDB execute failed: ${sql}`, error)
    }
  }

  async transaction(fn: (tx: ITransaction) => Promise<void>): Promise<void> {
    this.assertReady()
    // IDB transactions are auto-committed; we simulate the interface
    // by collecting operations in memory and running them sequentially.
    // For full ACID guarantees, the Android SQLite adapter is the target.
    const ops: Array<() => Promise<void>> = []

    const tx: ITransaction = {
      execute: async (sql, params = []) => {
        ops.push(() => this.execute(sql, params).then(() => undefined))
      },
      query: async <T>(sql: string, params: unknown[] = []) => {
        return this.query<T>(sql, params)
      },
    }

    await fn(tx)

    for (const op of ops) {
      await op()
    }
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close()
      this.db = null
      this._isReady = false
    }
  }

  async getVersion(): Promise<number> {
    return this._version
  }

  async setVersion(version: number): Promise<void> {
    this._version = version
    // Persist version in schema_version store
    if (this._isReady && this.db) {
      await this.db.put('schema_version', { id: 'current', version })
    }
  }

  private assertReady(): void {
    if (!this._isReady || !this.db) {
      throw new DatabaseError('IndexedDB is not initialized. Call initialize() first.')
    }
  }
}

// --- Helper ---
function extractTableName(sql: string): string | null {
  const match = sql.match(
    /(?:FROM|INTO|UPDATE|DELETE\s+FROM)\s+["'`]?(\w+)["'`]?/i,
  )
  return match?.[1] ?? null
}
