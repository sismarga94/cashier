// ============================================================
// User Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { User } from '~/domain/entities/User'
import type { IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { ConflictError, NotFoundError } from '~/domain/errors/DomainErrors'

interface DbUser {
  id: string
  username: string
  fullname: string
  email: string
  password_hash: string
  role_id: string
  role_name?: string
  status: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export class UserRepository extends BaseRepository<User> {
  protected readonly tableName = 'users'

  private readonly baseSelect = `
    SELECT u.*, r.name as role_name
    FROM users u
    LEFT JOIN roles r ON r.id = u.role_id
    WHERE u.deleted_at IS NULL
  `

  protected mapRow(row: Record<string, unknown>): User {
    const r = row as DbUser
    return {
      id:           r.id,
      username:     r.username,
      fullname:     r.fullname,
      email:        r.email,
      passwordHash: r.password_hash,
      roleId:       r.role_id,
      roleName:     r.role_name ?? undefined,
      status:       r.status as User['status'],
      createdAt:    r.created_at,
      updatedAt:    r.updated_at,
      deletedAt:    r.deleted_at ?? undefined,
    }
  }

  async findAll(): Promise<User[]> {
    const rows = await this.db.query<DbUser>(
      `SELECT u.*, r.name as role_name FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.deleted_at IS NULL ORDER BY u.fullname ASC`,
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findById(id: string): Promise<User | null> {
    const rows = await this.db.query<DbUser>(
      `SELECT u.*, r.name as role_name FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = ? AND u.deleted_at IS NULL`,
      [id],
    )
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async findByUsername(username: string): Promise<User | null> {
    const rows = await this.db.query<DbUser>(
      `SELECT u.*, r.name as role_name FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.username = ? AND u.deleted_at IS NULL`,
      [username.toLowerCase()],
    )
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async isUsernameTaken(username: string, excludeId?: string): Promise<boolean> {
    const all = await this.db.query<{ id: string; username: string; deleted_at: string | null }>('SELECT id, username, deleted_at FROM users')
    return all.some(r =>
      r.username === username.toLowerCase() &&
      r.deleted_at == null &&
      (!excludeId || r.id !== excludeId),
    )
  }

  async save(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'> & { passwordHash: string }): Promise<User> {
    const taken = await this.isUsernameTaken(user.username)
    if (taken) throw new ConflictError(`Username "${user.username}" is already taken`)

    const now = this.now()
    const id = uuidv4()

    await this.db.execute(
      `INSERT INTO users (id, username, fullname, email, password_hash, role_id, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, user.username.toLowerCase(), user.fullname, user.email, user.passwordHash, user.roleId, user.status ?? 'active', now, now],
    )

    return (await this.findById(id))!
  }

  async update(user: Partial<User> & { id: string }): Promise<User> {
    const existing = await this.findById(user.id)
    if (!existing) throw new NotFoundError('User', user.id)

    if (user.username && user.username !== existing.username) {
      const taken = await this.isUsernameTaken(user.username, user.id)
      if (taken) throw new ConflictError(`Username "${user.username}" is already taken`)
    }

    const now = this.now()
    await this.db.execute(
      `UPDATE users SET
        fullname = ?, email = ?, role_id = ?, status = ?, updated_at = ?
       WHERE id = ?`,
      [
        user.fullname ?? existing.fullname,
        user.email    ?? existing.email,
        user.roleId   ?? existing.roleId,
        user.status   ?? existing.status,
        now,
        user.id,
      ],
    )

    return (await this.findById(user.id))!
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.execute(
      `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
      [passwordHash, this.now(), id],
    )
  }

  async softDelete(id: string): Promise<void> {
    await this.db.execute(
      `UPDATE users SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      [this.now(), this.now(), id],
    )
  }

  async findPaginated(params: PaginationParams & { roleId?: string; status?: string }): Promise<PaginatedResult<User>> {
    const conditions: string[] = ['u.deleted_at IS NULL']
    const qParams: unknown[] = []

    if (params.roleId) { conditions.push('u.role_id = ?'); qParams.push(params.roleId) }
    if (params.status) { conditions.push('u.status = ?'); qParams.push(params.status) }
    if (params.search) {
      conditions.push('(u.username LIKE ? OR u.fullname LIKE ? OR u.email LIKE ?)')
      const like = `%${params.search}%`
      qParams.push(like, like, like)
    }

    const where = `WHERE ${conditions.join(' AND ')}`
    const sortBy = params.sortBy ?? 'u.fullname'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit = params.limit
    const offset = (params.page - 1) * params.limit

    const countRows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM users u LEFT JOIN roles r ON r.id = u.role_id ${where}`,
      qParams,
    )
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<DbUser>(
      `SELECT u.*, r.name as role_name FROM users u LEFT JOIN roles r ON r.id = u.role_id ${where} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
      [...qParams, limit, offset],
    )

    return {
      data: rows.map(r => this.mapRow(r as Record<string, unknown>)),
      total,
      page: params.page,
      limit,
      totalPages: Math.ceil(total / limit),
    }
  }
}
