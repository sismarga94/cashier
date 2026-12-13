// ============================================================
// Audit Service
// Append-only audit log. Services call this after every
// significant operation. Never exposes an update/delete API.
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import type { IDatabaseAdapter, IAuditService, AuditLogParams } from '~/domain/interfaces/index'

export class AuditService implements IAuditService {
  constructor(private readonly db: IDatabaseAdapter) {}

  async log(params: AuditLogParams): Promise<void> {
    const {
      userId,
      userName,
      entity,
      action,
      description,
      entityId,
      beforeValue,
      afterValue,
      source = 'app',
    } = params

    await this.db.execute(
      `INSERT INTO audit_logs
        (id, timestamp, source, user_id, user_name, entity, action, description, entity_id, before_value, after_value)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        new Date().toISOString(),
        source,
        userId ?? null,
        userName ?? null,
        entity,
        action,
        description,
        entityId ?? null,
        beforeValue !== undefined ? JSON.stringify(beforeValue) : null,
        afterValue  !== undefined ? JSON.stringify(afterValue)  : null,
      ],
    )
  }

  async findAll(filters?: {
    userId?: string
    entity?: string
    action?: string
    fromDate?: string
    toDate?: string
    limit?: number
    offset?: number
  }) {
    const conditions: string[] = []
    const params: unknown[] = []

    if (filters?.userId) {
      conditions.push('user_id = ?')
      params.push(filters.userId)
    }
    if (filters?.entity) {
      conditions.push('entity = ?')
      params.push(filters.entity)
    }
    if (filters?.action) {
      conditions.push('action = ?')
      params.push(filters.action)
    }
    if (filters?.fromDate) {
      conditions.push('timestamp >= ?')
      params.push(filters.fromDate)
    }
    if (filters?.toDate) {
      conditions.push('timestamp <= ?')
      params.push(filters.toDate)
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const limit  = filters?.limit  ?? 50
    const offset = filters?.offset ?? 0

    const rows = await this.db.query<{
      id: string
      timestamp: string
      source: string
      user_id: string | null
      user_name: string | null
      entity: string
      action: string
      description: string
      entity_id: string | null
      before_value: string | null
      after_value: string | null
    }>(
      `SELECT * FROM audit_logs ${where} ORDER BY timestamp DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    )

    return rows.map(r => ({
      id:          r.id,
      timestamp:   r.timestamp,
      source:      r.source,
      userId:      r.user_id,
      userName:    r.user_name,
      entity:      r.entity,
      action:      r.action,
      description: r.description,
      entityId:    r.entity_id,
      beforeValue: r.before_value ? JSON.parse(r.before_value) : undefined,
      afterValue:  r.after_value  ? JSON.parse(r.after_value)  : undefined,
    }))
  }

  async countAll(filters?: {
    userId?: string
    entity?: string
    action?: string
    fromDate?: string
    toDate?: string
  }): Promise<number> {
    const conditions: string[] = []
    const params: unknown[] = []

    if (filters?.userId) { conditions.push('user_id = ?'); params.push(filters.userId) }
    if (filters?.entity) { conditions.push('entity = ?');  params.push(filters.entity) }
    if (filters?.action) { conditions.push('action = ?');  params.push(filters.action) }
    if (filters?.fromDate) { conditions.push('timestamp >= ?'); params.push(filters.fromDate) }
    if (filters?.toDate)   { conditions.push('timestamp <= ?'); params.push(filters.toDate) }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const rows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM audit_logs ${where}`,
      params,
    )
    return rows[0]?.total ?? 0
  }
}
