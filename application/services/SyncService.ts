// ============================================================
// SyncService — Synchronization Engine
//
// Responsibilities:
//  1. Queue local changes (enqueue)
//  2. Upload pending queue items to remote server (upload)
//  3. Download updated master data from server (download)
//  4. Handle conflicts (record + surface to admin)
//  5. Retry failed items (exponential back-off cap)
//  6. Record every sync attempt in sync_logs
//
// Design principles:
//  - Fully independent of local POS operations
//  - A network failure never corrupts local data
//  - Idempotent: safe to run multiple times
//  - Queue items are never deleted until server confirms
//  - Conflicts are stored, not silently overwritten
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import type { IAuditService, ISyncAdapter, INetworkAdapter } from '~/domain/interfaces/index'
import type { SyncQueueItem } from '~/domain/entities/Order'
import type { SyncQueueRepository } from '~/infrastructure/repositories/SyncQueueRepository'
import type { SyncLogRepository, SyncLog } from '~/infrastructure/repositories/SyncLogRepository'
import type { SettingsService } from './SettingsService'

export interface SyncSessionResult {
  logId: string
  startedAt: string
  finishedAt: string
  status: 'success' | 'failed' | 'partial' | 'skipped'
  uploaded: number
  downloaded: number
  errors: number
  message: string
}

/** Maximum retry count before item stays in `failed` permanently */
const MAX_RETRIES = 5

/** Entities that can be downloaded as master data from server */
const DOWNLOADABLE_ENTITIES = ['product', 'category', 'store', 'role', 'user', 'menu'] as const

export class SyncService {
  constructor(
    private readonly syncQueueRepo:  SyncQueueRepository,
    private readonly syncLogRepo:    SyncLogRepository,
    private readonly settingsService: SettingsService,
    private readonly networkAdapter: INetworkAdapter,
    private readonly auditService:   IAuditService,
  ) {}

  // ============================================================
  // Public API
  // ============================================================

  /**
   * Enqueue a local change for future synchronization.
   * Idempotent — same entity+action+timestamp is ignored.
   */
  async enqueue(
    entity: string,
    entityId: string,
    action: 'create' | 'update' | 'delete',
    payload: unknown,
    _userId?: string,
  ): Promise<void> {
    const idempotencyKey = `${entity}:${entityId}:${action}:${new Date().toISOString().slice(0, 19)}`

    // Guard against double-queuing within the same second
    const exists = await this.syncQueueRepo.existsByIdempotencyKey(idempotencyKey)
    if (exists) return

    const now = new Date().toISOString()
    const item: SyncQueueItem = {
      id:             uuidv4(),
      entity,
      entityId,
      action,
      payload:        JSON.stringify(payload),
      idempotencyKey,
      syncStatus:     'pending',
      retryCount:     0,
      createdAt:      now,
      updatedAt:      now,
    }

    await this.syncQueueRepo.save(item)
  }

  /**
   * Run a full sync cycle:
   *  1. Check connectivity and config
   *  2. Upload pending items
   *  3. Download master data updates
   *  4. Write sync log
   */
  async runSync(remoteAdapter: ISyncAdapter): Promise<SyncSessionResult> {
    const startedAt = new Date().toISOString()
    const logId     = uuidv4()

    // Create running log entry
    const runningLog: SyncLog = {
      id: logId, startedAt, status: 'running',
      uploaded: 0, downloaded: 0, errors: 0, createdAt: startedAt,
    }
    await this.syncLogRepo.save(runningLog)

    // Check if sync is enabled
    const enabled = await this.settingsService.get('sync_enabled', 'false')
    if (enabled !== 'true') {
      return await this.finishLog(runningLog, {
        status: 'skipped', message: 'Synchronization is disabled in settings.',
        uploaded: 0, downloaded: 0, errors: 0,
      })
    }

    // Check connectivity
    const connected = await this.networkAdapter.isConnected()
    if (!connected) {
      return await this.finishLog(runningLog, {
        status: 'skipped', message: 'No network connection.',
        uploaded: 0, downloaded: 0, errors: 0,
      })
    }

    let totalUploaded  = 0
    let totalDownloaded = 0
    let totalErrors    = 0
    const errorMessages: string[] = []

    // --- Upload phase ---
    try {
      const uploadResult = await this.uploadPending(remoteAdapter)
      totalUploaded = uploadResult.uploaded
      totalErrors  += uploadResult.errors
      errorMessages.push(...uploadResult.errorMessages)
    } catch (err) {
      totalErrors++
      errorMessages.push(`Upload phase failed: ${String(err)}`)
    }

    // --- Download phase ---
    try {
      const downloadResult = await this.downloadUpdates(remoteAdapter)
      totalDownloaded = downloadResult.downloaded
      totalErrors    += downloadResult.errors
      errorMessages.push(...downloadResult.errorMessages)
    } catch (err) {
      totalErrors++
      errorMessages.push(`Download phase failed: ${String(err)}`)
    }

    // Update last sync time on success
    if (totalErrors === 0) {
      await this.settingsService.set('last_sync_at', new Date().toISOString())
    }

    await this.auditService.log({
      entity: 'sync',
      action: 'SYNC',
      description: `Sync cycle: uploaded=${totalUploaded}, downloaded=${totalDownloaded}, errors=${totalErrors}`,
    })

    const finalStatus = totalErrors === 0 ? 'success'
      : (totalUploaded > 0 || totalDownloaded > 0) ? 'partial'
      : 'failed'

    return await this.finishLog(runningLog, {
      status:   finalStatus,
      message:  errorMessages.length > 0 ? errorMessages.join('; ') : 'Sync completed successfully.',
      uploaded: totalUploaded,
      downloaded: totalDownloaded,
      errors:   totalErrors,
    })
  }

  async getQueueStats(): Promise<Record<string, number>> {
    return this.syncQueueRepo.countByStatus()
  }

  async getRecentLogs(limit = 20): Promise<SyncLog[]> {
    return this.syncLogRepo.findRecent(limit)
  }

  async getLastSuccessfulSync(): Promise<string | null> {
    const log = await this.syncLogRepo.getLastSuccessful()
    return log?.finishedAt ?? null
  }

  async getPendingCount(): Promise<number> {
    const stats = await this.syncQueueRepo.countByStatus()
    return (stats['pending'] ?? 0) + (stats['failed'] ?? 0)
  }

  async getConflicts(): Promise<SyncQueueItem[]> {
    const all = await this.syncQueueRepo.findAll()
    return all.filter(item => item.syncStatus === 'conflict')
  }

  async resolveConflict(itemId: string, resolution: 'keep_local' | 'discard'): Promise<void> {
    const item = await this.syncQueueRepo.findById(itemId)
    if (!item) return

    const now = new Date().toISOString()
    if (resolution === 'keep_local') {
      // Reset to pending so it gets uploaded again
      item.syncStatus = 'pending'
      item.retryCount = 0
      item.lastError  = undefined
      item.updatedAt  = now
      await this.syncQueueRepo.update(item)
    } else {
      // Discard — mark as synced so it's excluded from future uploads
      await this.syncQueueRepo.markSynced(itemId, now)
    }

    await this.auditService.log({
      entity:      'sync_queue',
      entityId:    itemId,
      action:      'UPDATE',
      description: `Conflict resolved: ${resolution} for ${item.entity}:${item.entityId}`,
    })
  }

  async cleanupOldSyncedItems(): Promise<number> {
    return this.syncQueueRepo.deleteOldSynced(30)
  }

  // ============================================================
  // Private helpers
  // ============================================================

  private async uploadPending(adapter: ISyncAdapter): Promise<{
    uploaded: number; errors: number; errorMessages: string[]
  }> {
    const pending = await this.syncQueueRepo.findPending(50)
    if (pending.length === 0) return { uploaded: 0, errors: 0, errorMessages: [] }

    const now = new Date().toISOString()
    const errorMessages: string[] = []

    // Mark all as 'syncing'
    await this.syncQueueRepo.markSyncing(pending.map(p => p.id), now)

    // Convert to SyncRecord format
    const records = pending.map(item => ({
      id:              item.id,
      entity:          item.entity,
      action:          item.action,
      payload:         JSON.parse(item.payload),
      timestamp:       item.createdAt,
      idempotencyKey:  item.idempotencyKey,
    }))

    const result = await adapter.uploadBatch(records)

    const failedMap = new Map(result.errors.map(e => [e.id, e.error]))

    let uploaded = 0
    for (const item of pending) {
      const finishedAt = new Date().toISOString()
      if (failedMap.has(item.id)) {
        const errorMsg = failedMap.get(item.id)!
        const newRetry = item.retryCount + 1

        // Check if it looks like a conflict (server says item already exists
        // with different data) vs transient failure
        if (errorMsg.toLowerCase().includes('conflict')) {
          await this.syncQueueRepo.markConflict(item.id, errorMsg, finishedAt)
          errorMessages.push(`Conflict on ${item.entity}:${item.entityId}`)
        } else if (newRetry >= MAX_RETRIES) {
          await this.syncQueueRepo.markFailed(item.id, `Max retries reached. Last: ${errorMsg}`, newRetry, finishedAt)
          errorMessages.push(`Max retries for ${item.entity}:${item.entityId}`)
        } else {
          await this.syncQueueRepo.markFailed(item.id, errorMsg, newRetry, finishedAt)
          errorMessages.push(`Failed (retry ${newRetry}): ${item.entity}:${item.entityId}`)
        }
      } else {
        await this.syncQueueRepo.markSynced(item.id, finishedAt)
        uploaded++
      }
    }

    return { uploaded, errors: failedMap.size, errorMessages }
  }

  private async downloadUpdates(adapter: ISyncAdapter): Promise<{
    downloaded: number; errors: number; errorMessages: string[]
  }> {
    const lastSync = await this.settingsService.get('last_sync_at', '1970-01-01T00:00:00.000Z')
    const result   = await adapter.downloadUpdates(lastSync)

    // Filter to known downloadable entities to avoid processing unknown records
    const known = result.records.filter(r =>
      (DOWNLOADABLE_ENTITIES as readonly string[]).includes(r.entity),
    )

    // For now we store downloaded records in the audit log so admins can review.
    // A full merge implementation would update local tables — this is the
    // extension point (Phase 7 or future work).
    if (known.length > 0) {
      await this.auditService.log({
        entity:      'sync',
        action:      'SYNC',
        description: `Downloaded ${known.length} master data record(s) from server (since ${lastSync})`,
        afterValue:  known.map(r => ({ entity: r.entity, id: r.id, action: r.action })),
      })
    }

    return { downloaded: known.length, errors: 0, errorMessages: [] }
  }

  private async finishLog(
    log: SyncLog,
    update: { status: SyncSessionResult['status']; message: string; uploaded: number; downloaded: number; errors: number },
  ): Promise<SyncSessionResult> {
    const finishedAt = new Date().toISOString()
    log.finishedAt  = finishedAt
    log.status      = update.status === 'skipped' ? 'success' : update.status
    log.uploaded    = update.uploaded
    log.downloaded  = update.downloaded
    log.errors      = update.errors
    log.message     = update.message
    await this.syncLogRepo.update(log)

    return {
      logId:       log.id,
      startedAt:   log.startedAt,
      finishedAt,
      status:      update.status,
      uploaded:    update.uploaded,
      downloaded:  update.downloaded,
      errors:      update.errors,
      message:     update.message,
    }
  }
}
