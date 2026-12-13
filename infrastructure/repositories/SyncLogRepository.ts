// ============================================================
// SyncLogRepository — CRUD for sync_logs table
// ============================================================
import { BaseRepository } from './BaseRepository'
import type { IDatabaseAdapter } from '~/domain/interfaces/index'

export type SyncLogStatus = 'running' | 'success' | 'failed' | 'partial'

export interface SyncLog {
  id: string
  startedAt: string
  finishedAt?: string
  status: SyncLogStatus
  uploaded: number
  downloaded: number
  errors: number
  message?: string
  createdAt: string
}

export class SyncLogRepository extends BaseRepository<SyncLog> {
  protected readonly tableName = 'sync_logs'

  constructor(db: IDatabaseAdapter) {
    super(db)
  }

  protected mapRow(row: Record<string, unknown>): SyncLog {
    return {
      id:          row['id'] as string,
      startedAt:   row['started_at'] as string,
      finishedAt:  row['finished_at'] as string | undefined,
      status:      row['status'] as SyncLogStatus,
      uploaded:    row['uploaded'] as number,
      downloaded:  row['downloaded'] as number,
      errors:      row['errors'] as number,
      message:     row['message'] as string | undefined,
      createdAt:   row['created_at'] as string,
    }
  }

  async save(log: SyncLog): Promise<SyncLog> {
    await this.db.execute(
      `INSERT INTO sync_logs (id, started_at, finished_at, status, uploaded, downloaded, errors, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [log.id, log.startedAt, log.finishedAt ?? null, log.status,
       log.uploaded, log.downloaded, log.errors, log.message ?? null, log.createdAt],
    )
    return log
  }

  async update(log: SyncLog): Promise<SyncLog> {
    await this.db.execute(
      `UPDATE sync_logs SET finished_at = ?, status = ?, uploaded = ?, downloaded = ?, errors = ?, message = ? WHERE id = ?`,
      [log.finishedAt ?? null, log.status, log.uploaded, log.downloaded, log.errors, log.message ?? null, log.id],
    )
    return log
  }

  async findAll(): Promise<SyncLog[]> {
    return this.findRecent(1000)
  }

  async findRecent(limit = 20): Promise<SyncLog[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT * FROM sync_logs ORDER BY started_at DESC LIMIT ?`,
      [limit],
    )
    return rows.map(r => this.mapRow(r))
  }

  async getLastSuccessful(): Promise<SyncLog | null> {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT * FROM sync_logs WHERE status IN ('success','partial') ORDER BY started_at DESC LIMIT 1`,
    )
    if (rows.length === 0) return null
    return this.mapRow(rows[0]!)
  }
}
