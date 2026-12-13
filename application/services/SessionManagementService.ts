// ============================================================
// Session Management Service
// Manages viewing and revoking active user sessions.
// The AuthService owns session creation/destruction —
// this service is for administrative visibility.
// ============================================================
import type { IDatabaseAdapter } from '~/domain/interfaces/index'
import type { AuditService } from './AuditService'
import type { UserSession } from '~/domain/entities/User'
import { NotFoundError } from '~/domain/errors/DomainErrors'

interface DbSession {
  id: string; user_id: string; username: string; fullname: string; role_name: string
  device_info: string; created_at: string; last_seen_at: string
  is_active: number; expires_at: string
}

export class SessionManagementService {
  constructor(
    private readonly db: IDatabaseAdapter,
    private readonly audit: AuditService,
  ) {}

  async getAll(filters?: { userId?: string; isActive?: boolean }): Promise<UserSession[]> {
    const conditions: string[] = []
    const params: unknown[] = []

    if (filters?.userId) {
      conditions.push('s.user_id = ?')
      params.push(filters.userId)
    }
    if (filters?.isActive !== undefined) {
      conditions.push('s.is_active = ?')
      params.push(filters.isActive ? 1 : 0)
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const rows = await this.db.query<DbSession>(
      `SELECT s.*, u.username, u.fullname, r.name as role_name
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       ${where}
       ORDER BY s.last_seen_at DESC`,
      params,
    )

    return rows.map(this.mapRow)
  }

  async getById(id: string): Promise<UserSession> {
    const rows = await this.db.query<DbSession>(
      `SELECT s.*, u.username, u.fullname, r.name as role_name
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       WHERE s.id = ?`,
      [id],
    )
    if (!rows[0]) throw new NotFoundError('Session', id)
    return this.mapRow(rows[0])
  }

  async revoke(sessionId: string, actorId?: string, actorName?: string): Promise<void> {
    const session = await this.getById(sessionId)
    await this.db.execute(
      'UPDATE user_sessions SET is_active = 0, last_seen_at = ? WHERE id = ?',
      [new Date().toISOString(), sessionId],
    )
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'UserSession', action: 'FORCE_LOGOUT',
      description: `Revoked session for user "${session.username}"`,
      entityId: sessionId,
    })
  }

  async revokeAllForUser(userId: string, actorId?: string, actorName?: string): Promise<void> {
    await this.db.execute(
      'UPDATE user_sessions SET is_active = 0 WHERE user_id = ?',
      [userId],
    )
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'UserSession', action: 'FORCE_LOGOUT',
      description: `Revoked all sessions for user id "${userId}"`,
      entityId: userId,
    })
  }

  private mapRow(r: DbSession): UserSession {
    return {
      id: r.id, userId: r.user_id, username: r.username, fullname: r.fullname,
      roleName: r.role_name, deviceInfo: r.device_info,
      createdAt: r.created_at, lastSeenAt: r.last_seen_at,
      isActive: r.is_active === 1, expiresAt: r.expires_at,
    }
  }
}
