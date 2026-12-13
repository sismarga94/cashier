// ============================================================
// SQLite Database Adapter (Android / Capacitor)
// ============================================================
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite'
import type { IDatabaseAdapter, IQueryResult, ITransaction } from '~/domain/interfaces/index'
import { DatabaseError } from '~/domain/errors/DomainErrors'

const DB_NAME = 'restaurant_pos'
const DB_ENCRYPTION = 'no-encryption'
const DB_MODE = 'no-encryption'

export class SqliteAdapter implements IDatabaseAdapter {
  private sqlite: SQLiteConnection
  private db: SQLiteDBConnection | null = null
  private _isReady = false

  constructor() {
    this.sqlite = new SQLiteConnection(CapacitorSQLite)
  }

  get isReady(): boolean {
    return this._isReady
  }

  async initialize(): Promise<void> {
    try {
      // Check if connection already exists
      const result = await this.sqlite.isConnection(DB_NAME, false)
      if (result.result) {
        this.db = await this.sqlite.retrieveConnection(DB_NAME, false)
      } else {
        this.db = await this.sqlite.createConnection(
          DB_NAME,
          false,
          DB_ENCRYPTION,
          1,
          false,
        )
      }

      await this.db.open()

      // Always enforce foreign keys
      await this.db.execute('PRAGMA foreign_keys = ON;')
      await this.db.execute('PRAGMA journal_mode = WAL;')

      this._isReady = true
    } catch (error) {
      throw new DatabaseError('Failed to initialize SQLite database', error)
    }
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    this.assertReady()
    try {
      const result = await this.db!.query(sql, params as never[])
      return (result.values ?? []) as T[]
    } catch (error) {
      throw new DatabaseError(`Query failed: ${sql}`, error)
    }
  }

  async execute(sql: string, params: unknown[] = []): Promise<IQueryResult<unknown>> {
    this.assertReady()
    try {
      const result = await this.db!.run(sql, params as never[])
      return {
        rows: [],
        rowsAffected: result.changes?.changes ?? 0,
        insertId: result.changes?.lastId,
      }
    } catch (error) {
      throw new DatabaseError(`Execute failed: ${sql}`, error)
    }
  }

  async transaction(fn: (tx: ITransaction) => Promise<void>): Promise<void> {
    this.assertReady()
    try {
      await this.db!.beginTransaction()

      const tx: ITransaction = {
        execute: async (sql, params = []) => {
          await this.db!.run(sql, params as never[])
        },
        query: async <T>(sql: string, params: unknown[] = []) => {
          const result = await this.db!.query(sql, params as never[])
          return (result.values ?? []) as T[]
        },
      }

      await fn(tx)
      await this.db!.commitTransaction()
    } catch (error) {
      await this.db!.rollbackTransaction()
      throw new DatabaseError('Transaction failed and was rolled back', error)
    }
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.sqlite.closeConnection(DB_NAME, false)
      this.db = null
      this._isReady = false
    }
  }

  async getVersion(): Promise<number> {
    this.assertReady()
    const rows = await this.query<{ user_version: number }>('PRAGMA user_version;')
    return rows[0]?.user_version ?? 0
  }

  async setVersion(version: number): Promise<void> {
    this.assertReady()
    // PRAGMA user_version doesn't support parameterized queries
    await this.db!.execute(`PRAGMA user_version = ${version};`)
  }

  private assertReady(): void {
    if (!this._isReady || !this.db) {
      throw new DatabaseError('Database is not initialized. Call initialize() first.')
    }
  }
}
