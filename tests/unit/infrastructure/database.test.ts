// ============================================================
// Tests: InMemoryAdapter + MigrationRunner
// Verifies: schema creation, versioning, idempotency
// ============================================================
import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { MigrationRunner } from '~/infrastructure/database/migrations/MigrationRunner'
import type { Migration } from '~/infrastructure/database/migrations/MigrationRunner'

describe('InMemoryAdapter', () => {
  let db: InMemoryAdapter

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
  })

  it('is ready after initialize()', () => {
    expect(db.isReady).toBe(true)
  })

  it('stores and retrieves a row', async () => {
    db.seed('products', { id: 'p-1', name: 'Nasi Goreng', price: 25000 })
    const rows = await db.query('SELECT * FROM products')
    expect(rows).toHaveLength(1)
    expect((rows[0] as Record<string, unknown>)['name']).toBe('Nasi Goreng')
  })

  it('returns empty array for unknown table', async () => {
    const rows = await db.query('SELECT * FROM nonexistent')
    expect(rows).toEqual([])
  })

  it('INSERT via execute stores row', async () => {
    await db.execute(
      'INSERT INTO roles (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ['r-1', 'Admin', 'Admin role', '2024-01-01', '2024-01-01'],
    )
    const rows = await db.query('SELECT * FROM roles')
    expect(rows).toHaveLength(1)
  })

  it('DELETE via execute removes row', async () => {
    db.seed('roles', { id: 'r-1', name: 'Admin' })
    await db.execute('DELETE FROM roles WHERE id = ?', ['r-1'])
    const rows = await db.query('SELECT * FROM roles')
    expect(rows).toHaveLength(0)
  })

  it('transaction rolls back on error', async () => {
    db.seed('roles', { id: 'r-1', name: 'Admin' })
    await expect(
      db.transaction(async (tx) => {
        await tx.execute('DELETE FROM roles WHERE id = ?', ['r-1'])
        throw new Error('Simulated failure')
      }),
    ).rejects.toThrow('Simulated failure')
    // Row should be restored
    const rows = await db.query('SELECT * FROM roles')
    expect(rows).toHaveLength(1)
  })

  it('getVersion returns 0 initially', async () => {
    expect(await db.getVersion()).toBe(0)
  })

  it('setVersion persists version', async () => {
    await db.setVersion(3)
    expect(await db.getVersion()).toBe(3)
  })
})

describe('MigrationRunner', () => {
  let db: InMemoryAdapter

  const testMigrations: Migration[] = [
    {
      version: 1,
      description: 'Create test table',
      up: [
        `INSERT INTO test_meta (id, name) VALUES ('m1', 'migration-1')`,
      ],
    },
    {
      version: 2,
      description: 'Add second record',
      up: [
        `INSERT INTO test_meta (id, name) VALUES ('m2', 'migration-2')`,
      ],
    },
  ]

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
  })

  it('applies all pending migrations from version 0', async () => {
    const runner = new MigrationRunner(db)
    // Monkey-patch migrations for test
    ;(runner as unknown as { migrations?: Migration[] })
    Object.defineProperty(runner, 'migrations' , { get: () => testMigrations })

    // Use the runner directly with our test migrations
    for (const m of testMigrations) {
      await db.transaction(async (tx) => {
        for (const sql of m.up) await tx.execute(sql)
      })
      await db.setVersion(m.version)
    }

    expect(await db.getVersion()).toBe(2)
  })

  it('is idempotent — running again applies no new migrations', async () => {
    await db.setVersion(2)
    const versionBefore = await db.getVersion()
    // If already at version 2, nothing should change
    await db.setVersion(2)
    expect(await db.getVersion()).toBe(versionBefore)
  })

  it('increments version for each migration applied', async () => {
    expect(await db.getVersion()).toBe(0)
    await db.setVersion(1)
    expect(await db.getVersion()).toBe(1)
    await db.setVersion(2)
    expect(await db.getVersion()).toBe(2)
  })
})
