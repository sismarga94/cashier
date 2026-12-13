// ============================================================
// SyncQueueRepository — CRUD for sync_queue table
// ============================================================
import { BaseRepository } from './BaseRepository'
import type { IDatabaseAdapter } from '~/domain/interfaces/index'
import type { SyncQueueItem, SyncStatus } from '~/domain/entities/Order'

export class SyncQueueRepository extends BaseRepository<SyncQueueItem> {
  protected readonly tableName = 'sync_queue'

  constructor(db: IDatabaseAdapter) {
    super(db)
  }

  protected mapRow(row: Record<string, unknown>): SyncQueueItem {
    return {
      id:              row['id'] as string,
      entity:          row['entity'] as string,
      entityId:        row['entity_id'] as string,
      action:          row['action'] as 'create' | 'update' | 'delete',
      payload:         row['payload'] as string,
      idempotencyKey:  row['idempotency_key'] as string,
      syncStatus:      row['sync_status'] as SyncStatus,
      retryCount:      row['retry_count'] as number,
      lastError:       row['last_error'] as string | undefined,
      createdAt:       row['created_at'] as string,
      updatedAt:       row['updated_at'] as string,
    }
  }

  async save(item: SyncQueueItem): Promise<SyncQueueItem> {
    await this.db.execute(
      `INSERT INTO sync_queue
         (id, entity, entity_id, action, payload, idempotency_key, sync_status, retry_count, last_error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [item.id, item.entity, item.entityId, item.action, item.payload,
       item.idempotencyKey, item.syncStatus, item.retryCount, item.lastError ?? null,
       item.createdAt, item.updatedAt],
    )
    return item
  }

  async update(item: SyncQueueItem): Promise<SyncQueueItem> {
    await this.db.execute(
      `UPDATE sync_queue
       SET sync_status = ?, retry_count = ?, last_error = ?, updated_at = ?
       WHERE id = ?`,
      [item.syncStatus, item.retryCount, item.lastError ?? null, item.updatedAt, item.id],
    )
    return item
  }

  async findAll(): Promise<SyncQueueItem[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT * FROM sync_queue ORDER BY created_at ASC`,
    )
    return rows.map(r => this.mapRow(r))
  }

  async findPending(limit = 50): Promise<SyncQueueItem[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT * FROM sync_queue WHERE sync_status IN ('pending','failed') ORDER BY created_at ASC LIMIT ?`,
      [limit],
    )
    return rows.map(r => this.mapRow(r))
  }

  async markSyncing(ids: string[], now: string): Promise<void> {
    if (ids.length === 0) return
    const placeholders = ids.map(() => '?').join(',')
    await this.db.execute(
      `UPDATE sync_queue SET sync_status = 'syncing', updated_at = ? WHERE id IN (${placeholders})`,
      [now, ...ids],
    )
  }

  async markSynced(id: string, now: string): Promise<void> {
    await this.db.execute(
      `UPDATE sync_queue SET sync_status = 'synced', updated_at = ? WHERE id = ?`,
      [now, id],
    )
  }

  async markFailed(id: string, error: string, retryCount: number, now: string): Promise<void> {
    await this.db.execute(
      `UPDATE sync_queue SET sync_status = 'failed', last_error = ?, retry_count = ?, updated_at = ? WHERE id = ?`,
      [error, retryCount, now, id],
    )
  }

  async markConflict(id: string, error: string, now: string): Promise<void> {
    await this.db.execute(
      `UPDATE sync_queue SET sync_status = 'conflict', last_error = ?, updated_at = ? WHERE id = ?`,
      [error, now, id],
    )
  }

  async countByStatus(): Promise<Record<SyncStatus, number>> {
    const rows = await this.db.query<{ sync_status: string; cnt: number }>(
      `SELECT sync_status, COUNT(*) as cnt FROM sync_queue GROUP BY sync_status`,
    )
    const result: Record<string, number> = { pending: 0, syncing: 0, synced: 0, failed: 0, conflict: 0 }
    for (const row of rows) result[row.sync_status] = Number(row.cnt)
    return result as Record<SyncStatus, number>
  }

  async deleteOldSynced(olderThanDays = 30): Promise<number> {
    const cutoff = new Date(Date.now() - olderThanDays * 86400_000).toISOString()
    const result = await this.db.execute(
      `DELETE FROM sync_queue WHERE sync_status = 'synced' AND updated_at < ?`,
      [cutoff],
    )
    return result.rowsAffected
  }

  /** Idempotency guard — prevent double-queuing same event */
  async existsByIdempotencyKey(key: string): Promise<boolean> {
    const rows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM sync_queue WHERE idempotency_key = ?`,
      [key],
    )
    return Number(rows[0]?.total ?? 0) > 0
  }
}
