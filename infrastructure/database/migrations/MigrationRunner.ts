// ============================================================
// Migration Runner
// Idempotent, version-based schema migrations.
// Runs every app startup — only applies pending migrations.
// ============================================================
import type { IDatabaseAdapter } from '~/domain/interfaces/index'
import { DatabaseError } from '~/domain/errors/DomainErrors'
import { migrations } from './migrations'

export class MigrationRunner {
  constructor(private readonly db: IDatabaseAdapter) {}

  async runPending(): Promise<void> {
    const currentVersion = await this.db.getVersion()
    const pending = migrations.filter(m => m.version > currentVersion)

    if (pending.length === 0) return

    console.info(`[MigrationRunner] Current version: ${currentVersion}. Applying ${pending.length} migration(s)...`)

    for (const migration of pending) {
      try {
        await this.db.transaction(async (tx) => {
          for (const sql of migration.up) {
            await tx.execute(sql)
          }
        })
        await this.db.setVersion(migration.version)
        console.info(`[MigrationRunner] ✓ Applied migration ${migration.version}: ${migration.description}`)
      } catch (error) {
        throw new DatabaseError(
          `Migration ${migration.version} (${migration.description}) failed`,
          error,
        )
      }
    }
  }
}

export interface Migration {
  version: number
  description: string
  up: string[]
}
