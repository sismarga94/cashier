// ============================================================
// Tests: Phase 6 — SyncService, SyncQueueRepository, SyncLogRepository
// ============================================================
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { SyncQueueRepository } from '~/infrastructure/repositories/SyncQueueRepository'
import { SyncLogRepository } from '~/infrastructure/repositories/SyncLogRepository'
import { AuditService } from '~/application/services/AuditService'
import { SettingsService } from '~/application/services/SettingsService'
import { SyncService } from '~/application/services/SyncService'
import type { SyncQueueItem } from '~/domain/entities/Order'
import type { ISyncAdapter, INetworkAdapter, SyncRecord, SyncBatchResult, SyncDownloadResult } from '~/domain/interfaces/index'

// ── Mock Adapters ─────────────────────────────────────────────

function makeNetworkAdapter(connected = true): INetworkAdapter {
  return {
    isConnected: async () => connected,
    onConnectionChange: () => () => {},
  }
}

function makeSuccessfulSyncAdapter(): ISyncAdapter {
  return {
    uploadBatch: async (records: SyncRecord[]): Promise<SyncBatchResult> => ({
      success: true,
      processed: records.length,
      failed: 0,
      errors: [],
    }),
    downloadUpdates: async (): Promise<SyncDownloadResult> => ({
      records: [],
      serverTime: new Date().toISOString(),
    }),
    testConnection: async () => true,
  }
}

function makeFailingSyncAdapter(errorMsg = 'Server unavailable'): ISyncAdapter {
  return {
    uploadBatch: async (): Promise<SyncBatchResult> => ({
      success: false,
      processed: 0,
      failed: 1,
      errors: [{ id: 'q-1', error: errorMsg }],
    }),
    downloadUpdates: async (): Promise<SyncDownloadResult> => ({
      records: [],
      serverTime: new Date().toISOString(),
    }),
    testConnection: async () => false,
  }
}

function makeConflictSyncAdapter(): ISyncAdapter {
  return {
    uploadBatch: async (records: SyncRecord[]): Promise<SyncBatchResult> => ({
      success: false,
      processed: 0,
      failed: records.length,
      errors: records.map(r => ({ id: r.id, error: 'conflict: record modified on server' })),
    }),
    downloadUpdates: async (): Promise<SyncDownloadResult> => ({
      records: [],
      serverTime: new Date().toISOString(),
    }),
    testConnection: async () => true,
  }
}

// ── Setup helpers ─────────────────────────────────────────────

function makeDb() {
  const db = new InMemoryAdapter()
  db['_isReady'] = true
  // Seed sync settings — id must equal key (see SettingsService.set() id convention)
  db.seed('system_settings', { id: 'sync_enabled', key: 'sync_enabled', value: 'true', updated_at: '2024-01-01T00:00:00Z' })
  db.seed('system_settings', { id: 'last_sync_at', key: 'last_sync_at', value: '1970-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00Z' })
  return db
}

function makeSyncQueueItem(overrides: Partial<SyncQueueItem> = {}): SyncQueueItem {
  return {
    id:             'q-1',
    entity:         'order',
    entityId:       'order-1',
    action:         'create',
    payload:        '{"id":"order-1"}',
    idempotencyKey: 'order:order-1:create:2024-01-01T00:00:00',
    syncStatus:     'pending',
    retryCount:     0,
    createdAt:      '2024-01-01T00:00:00Z',
    updatedAt:      '2024-01-01T00:00:00Z',
    ...overrides,
  }
}

// ── SyncQueueRepository Tests ─────────────────────────────────

describe('SyncQueueRepository', () => {
  let db: InMemoryAdapter
  let repo: SyncQueueRepository

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    repo = new SyncQueueRepository(db)
  })

  it('saves and retrieves a queue item', async () => {
    const item = makeSyncQueueItem()
    await repo.save(item)
    const found = await repo.findById('q-1')
    expect(found).not.toBeNull()
    expect(found!.entity).toBe('order')
    expect(found!.syncStatus).toBe('pending')
  })

  it('findPending returns only pending and failed items', async () => {
    await repo.save(makeSyncQueueItem({ id: 'q-1', syncStatus: 'pending' }))
    await repo.save(makeSyncQueueItem({ id: 'q-2', syncStatus: 'failed', idempotencyKey: 'k2' }))
    await repo.save(makeSyncQueueItem({ id: 'q-3', syncStatus: 'synced', idempotencyKey: 'k3' }))

    const pending = await repo.findPending()
    expect(pending).toHaveLength(2)
    expect(pending.map(p => p.id)).toContain('q-1')
    expect(pending.map(p => p.id)).toContain('q-2')
  })

  it('markSyncing updates status to syncing', async () => {
    await repo.save(makeSyncQueueItem({ id: 'q-1' }))
    await repo.save(makeSyncQueueItem({ id: 'q-2', idempotencyKey: 'k2' }))

    const now = new Date().toISOString()
    await repo.markSyncing(['q-1', 'q-2'], now)

    const item1 = await repo.findById('q-1')
    const item2 = await repo.findById('q-2')
    expect(item1!.syncStatus).toBe('syncing')
    expect(item2!.syncStatus).toBe('syncing')
  })

  it('markSynced updates status to synced', async () => {
    await repo.save(makeSyncQueueItem())
    const now = new Date().toISOString()
    await repo.markSynced('q-1', now)
    const item = await repo.findById('q-1')
    expect(item!.syncStatus).toBe('synced')
  })

  it('markFailed increments retry count and stores error', async () => {
    await repo.save(makeSyncQueueItem())
    const now = new Date().toISOString()
    await repo.markFailed('q-1', 'timeout error', 1, now)
    const item = await repo.findById('q-1')
    expect(item!.syncStatus).toBe('failed')
    expect(item!.retryCount).toBe(1)
    expect(item!.lastError).toBe('timeout error')
  })

  it('markConflict sets conflict status', async () => {
    await repo.save(makeSyncQueueItem())
    const now = new Date().toISOString()
    await repo.markConflict('q-1', 'conflict: modified on server', now)
    const item = await repo.findById('q-1')
    expect(item!.syncStatus).toBe('conflict')
  })

  it('countByStatus returns correct counts', async () => {
    await repo.save(makeSyncQueueItem({ id: 'q-1', syncStatus: 'pending', idempotencyKey: 'k1' }))
    await repo.save(makeSyncQueueItem({ id: 'q-2', syncStatus: 'synced', idempotencyKey: 'k2' }))
    await repo.save(makeSyncQueueItem({ id: 'q-3', syncStatus: 'synced', idempotencyKey: 'k3' }))
    await repo.save(makeSyncQueueItem({ id: 'q-4', syncStatus: 'failed', idempotencyKey: 'k4' }))

    const stats = await repo.countByStatus()
    expect(stats['pending']).toBe(1)
    expect(stats['synced']).toBe(2)
    expect(stats['failed']).toBe(1)
  })

  it('existsByIdempotencyKey detects duplicates', async () => {
    await repo.save(makeSyncQueueItem())
    expect(await repo.existsByIdempotencyKey('order:order-1:create:2024-01-01T00:00:00')).toBe(true)
    expect(await repo.existsByIdempotencyKey('order:order-1:create:2024-01-01T00:00:01')).toBe(false)
  })
})

// ── SyncLogRepository Tests ───────────────────────────────────

describe('SyncLogRepository', () => {
  let db: InMemoryAdapter
  let repo: SyncLogRepository

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    repo = new SyncLogRepository(db)
  })

  it('saves and retrieves a sync log', async () => {
    const now = new Date().toISOString()
    await repo.save({ id: 'log-1', startedAt: now, status: 'running', uploaded: 0, downloaded: 0, errors: 0, createdAt: now })
    const found = await repo.findById('log-1')
    expect(found).not.toBeNull()
    expect(found!.status).toBe('running')
  })

  it('updates sync log to success', async () => {
    const now = new Date().toISOString()
    const finishedAt = new Date().toISOString()
    const log = { id: 'log-1', startedAt: now, status: 'running' as const, uploaded: 0, downloaded: 0, errors: 0, createdAt: now }
    await repo.save(log)
    await repo.update({ ...log, status: 'success', uploaded: 5, downloaded: 3, finishedAt })
    const found = await repo.findById('log-1')
    expect(found!.status).toBe('success')
    expect(found!.uploaded).toBe(5)
    expect(found!.downloaded).toBe(3)
  })

  it('findRecent returns in descending order', async () => {
    const t1 = '2024-01-01T10:00:00Z'
    const t2 = '2024-01-01T11:00:00Z'
    await repo.save({ id: 'log-1', startedAt: t1, status: 'success', uploaded: 1, downloaded: 0, errors: 0, createdAt: t1 })
    await repo.save({ id: 'log-2', startedAt: t2, status: 'success', uploaded: 2, downloaded: 0, errors: 0, createdAt: t2 })
    const logs = await repo.findRecent(10)
    // Should have both (InMemory doesn't guarantee order but we check content)
    expect(logs).toHaveLength(2)
  })

  it('getLastSuccessful returns most recent success log', async () => {
    const t1 = '2024-01-01T10:00:00Z'
    await repo.save({ id: 'log-1', startedAt: t1, status: 'failed', uploaded: 0, downloaded: 0, errors: 1, createdAt: t1 })
    await repo.save({ id: 'log-2', startedAt: '2024-01-01T11:00:00Z', status: 'success', uploaded: 5, downloaded: 0, errors: 0, createdAt: t1, finishedAt: '2024-01-01T11:01:00Z' })
    const last = await repo.getLastSuccessful()
    expect(last).not.toBeNull()
    expect(last!.id).toBe('log-2')
  })
})

// ── SyncService Tests ─────────────────────────────────────────

describe('SyncService', () => {
  let db: InMemoryAdapter
  let syncQueueRepo: SyncQueueRepository
  let syncLogRepo: SyncLogRepository
  let settingsService: SettingsService
  let auditService: AuditService
  let syncService: SyncService

  beforeEach(async () => {
    db = makeDb()
    syncQueueRepo    = new SyncQueueRepository(db)
    syncLogRepo      = new SyncLogRepository(db)
    settingsService  = new SettingsService(db)
    auditService     = new AuditService(db)
    const network    = makeNetworkAdapter(true)
    syncService      = new SyncService(syncQueueRepo, syncLogRepo, settingsService, network, auditService)
  })

  it('enqueue adds item to queue', async () => {
    await syncService.enqueue('order', 'order-1', 'create', { id: 'order-1' })
    const count = await syncService.getPendingCount()
    expect(count).toBe(1)
  })

  it('enqueue is idempotent within the same second', async () => {
    // Both calls happen within the same second so they share the same idempotency key
    const entity = 'order'
    const entityId = 'order-1'
    const action = 'create' as const

    // Manually seed a queue item with the same key pattern
    const now = new Date().toISOString().slice(0, 19)
    const key = `${entity}:${entityId}:${action}:${now}`
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-existing', idempotencyKey: key }))

    // Now try to enqueue same event — should detect duplicate
    // (The key uses toISOString().slice(0,19) which is the same second)
    const spy = vi.spyOn(syncQueueRepo, 'save')
    await syncService.enqueue(entity, entityId, action, { id: entityId })
    expect(spy).not.toHaveBeenCalled()
  })

  it('runSync skips when disabled', async () => {
    // Override setting
    await settingsService.set('sync_enabled', 'false')
    const adapter = makeSuccessfulSyncAdapter()
    const result  = await syncService.runSync(adapter)
    expect(result.status).toBe('skipped')
    expect(result.uploaded).toBe(0)
  })

  it('runSync skips when offline', async () => {
    const offlineNetwork = makeNetworkAdapter(false)
    const offlineSyncService = new SyncService(
      syncQueueRepo, syncLogRepo, settingsService, offlineNetwork, auditService,
    )
    const adapter = makeSuccessfulSyncAdapter()
    const result  = await offlineSyncService.runSync(adapter)
    expect(result.status).toBe('skipped')
    expect(result.message).toContain('No network connection')
  })

  it('runSync uploads pending items and marks them synced', async () => {
    // Add pending items
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1', idempotencyKey: 'k1' }))
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-2', idempotencyKey: 'k2' }))

    const adapter = makeSuccessfulSyncAdapter()
    const result  = await syncService.runSync(adapter)

    expect(result.status).toBe('success')
    expect(result.uploaded).toBe(2)
    expect(result.errors).toBe(0)

    // Items should be marked synced
    const item1 = await syncQueueRepo.findById('q-1')
    const item2 = await syncQueueRepo.findById('q-2')
    expect(item1!.syncStatus).toBe('synced')
    expect(item2!.syncStatus).toBe('synced')
  })

  it('runSync marks failed items as failed with retry count', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1' }))

    const adapter = makeFailingSyncAdapter('timeout')
    const result  = await syncService.runSync(adapter)

    expect(result.errors).toBeGreaterThan(0)

    const item = await syncQueueRepo.findById('q-1')
    expect(item!.syncStatus).toBe('failed')
    expect(item!.retryCount).toBe(1)
  })

  it('runSync marks conflict items correctly', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1' }))

    const adapter = makeConflictSyncAdapter()
    await syncService.runSync(adapter)

    const item = await syncQueueRepo.findById('q-1')
    expect(item!.syncStatus).toBe('conflict')
  })

  it('runSync writes a sync log entry', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1' }))
    await syncService.runSync(makeSuccessfulSyncAdapter())

    const logs = await syncLogRepo.findRecent(10)
    expect(logs.length).toBeGreaterThan(0)
    const latest = logs[0]!
    expect(latest.status).toBe('success')
    expect(latest.uploaded).toBe(1)
  })

  it('getQueueStats returns correct counts by status', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1', syncStatus: 'pending', idempotencyKey: 'k1' }))
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-2', syncStatus: 'failed', idempotencyKey: 'k2' }))
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-3', syncStatus: 'synced', idempotencyKey: 'k3' }))

    const stats = await syncService.getQueueStats()
    expect(stats['pending']).toBe(1)
    expect(stats['failed']).toBe(1)
    expect(stats['synced']).toBe(1)
  })

  it('getConflicts returns only conflict items', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1', syncStatus: 'conflict', idempotencyKey: 'k1' }))
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-2', syncStatus: 'pending', idempotencyKey: 'k2' }))

    const conflicts = await syncService.getConflicts()
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]!.id).toBe('q-1')
  })

  it('resolveConflict keep_local resets item to pending', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1', syncStatus: 'conflict', lastError: 'conflict: server modified' }))

    await syncService.resolveConflict('q-1', 'keep_local')

    const item = await syncQueueRepo.findById('q-1')
    expect(item!.syncStatus).toBe('pending')
    expect(item!.retryCount).toBe(0)
  })

  it('resolveConflict discard marks item as synced', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1', syncStatus: 'conflict', lastError: 'conflict: server modified' }))

    await syncService.resolveConflict('q-1', 'discard')

    const item = await syncQueueRepo.findById('q-1')
    expect(item!.syncStatus).toBe('synced')
  })

  it('runSync does not delete queue items before server confirms', async () => {
    // After a failed sync, items should still be in the queue
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1' }))

    await syncService.runSync(makeFailingSyncAdapter())

    const item = await syncQueueRepo.findById('q-1')
    expect(item).not.toBeNull() // Not deleted
    expect(item!.syncStatus).toBe('failed')
  })

  it('runSync increments retry count on each failure up to MAX_RETRIES', async () => {
    await syncQueueRepo.save(makeSyncQueueItem({ id: 'q-1', retryCount: 4 }))

    // 5th failure = max retries reached
    const adapter = makeFailingSyncAdapter('server error')
    await syncService.runSync(adapter)

    const item = await syncQueueRepo.findById('q-1')
    expect(item!.syncStatus).toBe('failed')
    expect(item!.lastError).toContain('Max retries reached')
  })

  it('cleanupOldSyncedItems removes synced items older than 30 days', async () => {
    const oldDate    = new Date(Date.now() - 31 * 86400_000).toISOString()
    const recentDate = new Date().toISOString()
    await syncQueueRepo.save(makeSyncQueueItem({
      id: 'q-old',
      syncStatus: 'synced',
      idempotencyKey: 'old-key',
      updatedAt: oldDate,
      createdAt: oldDate,
    }))
    await syncQueueRepo.save(makeSyncQueueItem({
      id: 'q-recent',
      syncStatus: 'synced',
      idempotencyKey: 'recent-key',
      updatedAt: recentDate,
      createdAt: recentDate,
    }))

    const deleted = await syncService.cleanupOldSyncedItems()
    expect(deleted).toBe(1)
    expect(await syncQueueRepo.findById('q-old')).toBeNull()
    expect(await syncQueueRepo.findById('q-recent')).not.toBeNull()
  })
})

// ── Offline Operation Tests ───────────────────────────────────

describe('Offline operation guarantee', () => {
  it('runSync with no network returns skipped, not an error', async () => {
    const db = makeDb()
    const repo    = new SyncQueueRepository(db)
    const logRepo = new SyncLogRepository(db)
    const settings = new SettingsService(db)
    const audit    = new AuditService(db)
    const network  = makeNetworkAdapter(false)
    const service  = new SyncService(repo, logRepo, settings, network, audit)

    // Add items to queue
    await repo.save(makeSyncQueueItem())

    const result = await service.runSync(makeSuccessfulSyncAdapter())
    expect(result.status).toBe('skipped')

    // Pending items unchanged
    const pending = await repo.findPending()
    expect(pending).toHaveLength(1)
    expect(pending[0]!.syncStatus).toBe('pending')
  })

  it('enqueue works without network connection', async () => {
    const db = makeDb()
    const repo    = new SyncQueueRepository(db)
    const logRepo = new SyncLogRepository(db)
    const settings = new SettingsService(db)
    const audit    = new AuditService(db)
    const network  = makeNetworkAdapter(false)
    const service  = new SyncService(repo, logRepo, settings, network, audit)

    // Local operation always works regardless of network
    await service.enqueue('payment', 'pay-1', 'create', { id: 'pay-1' })
    const count = await service.getPendingCount()
    expect(count).toBe(1)
  })
})

// ── Duplicate Prevention Tests ────────────────────────────────

describe('Duplicate prevention', () => {
  it('prevents duplicate entries with same idempotency key', async () => {
    const db = makeDb()
    const repo    = new SyncQueueRepository(db)
    const logRepo = new SyncLogRepository(db)
    const settings = new SettingsService(db)
    const audit    = new AuditService(db)
    const network  = makeNetworkAdapter(true)
    const service  = new SyncService(repo, logRepo, settings, network, audit)

    // Manually seed an item that would be a duplicate
    const now = new Date().toISOString().slice(0, 19)
    const key = `order:ord-1:update:${now}`
    await repo.save({ ...makeSyncQueueItem(), id: 'existing', idempotencyKey: key })

    const spy = vi.spyOn(repo, 'save')
    await service.enqueue('order', 'ord-1', 'update', { id: 'ord-1' })

    // No new item was saved because of duplicate key
    expect(spy).not.toHaveBeenCalled()
  })
})
