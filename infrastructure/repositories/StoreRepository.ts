// ============================================================
// Store Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Store, StoreStatus } from '~/domain/entities/Inventory'
import type { IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { ConflictError, NotFoundError } from '~/domain/errors/DomainErrors'

interface DbStore {
  id: string
  code: string
  name: string
  address: string
  phone: string
  email: string
  status: string
  created_at: string
  updated_at: string
}

export class StoreRepository extends BaseRepository<Store> {
  protected readonly tableName = 'stores'

  protected mapRow(row: Record<string, unknown>): Store {
    const r = row as DbStore
    return {
      id:        r.id,
      code:      r.code,
      name:      r.name,
      address:   r.address,
      phone:     r.phone,
      email:     r.email,
      status:    r.status as StoreStatus,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }
  }

  async findAll(activeOnly = false): Promise<Store[]> {
    const where = activeOnly ? `WHERE status = 'active'` : ''
    const rows = await this.db.query<DbStore>(
      `SELECT * FROM stores ${where} ORDER BY name ASC`,
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async isCodeTaken(code: string, excludeId?: string): Promise<boolean> {
    const rows = await this.db.query<{ id: string }>('SELECT id FROM stores WHERE code = ?', [code.toUpperCase()])
    return rows.some(r => !excludeId || r.id !== excludeId)
  }

  async save(data: Omit<Store, 'id' | 'createdAt' | 'updatedAt'>): Promise<Store> {
    const taken = await this.isCodeTaken(data.code)
    if (taken) throw new ConflictError(`Store code "${data.code}" already exists`)

    const now = this.now()
    const id = uuidv4()
    await this.db.execute(
      `INSERT INTO stores (id, code, name, address, phone, email, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.code.toUpperCase(), data.name, data.address, data.phone, data.email, data.status ?? 'active', now, now],
    )
    return (await this.findById(id))!
  }

  async update(data: Partial<Store> & { id: string }): Promise<Store> {
    const existing = await this.findById(data.id)
    if (!existing) throw new NotFoundError('Store', data.id)

    if (data.code && data.code !== existing.code) {
      const taken = await this.isCodeTaken(data.code, data.id)
      if (taken) throw new ConflictError(`Store code "${data.code}" already exists`)
    }

    const now = this.now()
    await this.db.execute(
      `UPDATE stores SET code = ?, name = ?, address = ?, phone = ?, email = ?, status = ?, updated_at = ?
       WHERE id = ?`,
      [
        (data.code ?? existing.code).toUpperCase(),
        data.name    ?? existing.name,
        data.address ?? existing.address,
        data.phone   ?? existing.phone,
        data.email   ?? existing.email,
        data.status  ?? existing.status,
        now,
        data.id,
      ],
    )
    return (await this.findById(data.id))!
  }

  async findPaginated(params: PaginationParams & { status?: string }): Promise<PaginatedResult<Store>> {
    const conditions: string[] = []
    const qParams: unknown[] = []

    if (params.status) { conditions.push('status = ?'); qParams.push(params.status) }
    if (params.search) {
      conditions.push('(name LIKE ? OR code LIKE ? OR address LIKE ?)')
      const like = `%${params.search}%`
      qParams.push(like, like, like)
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const sortBy = params.sortBy ?? 'name'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit = params.limit
    const offset = (params.page - 1) * params.limit

    const countRows = await this.db.query<{ total: number }>(`SELECT COUNT(*) as total FROM stores ${where}`, qParams)
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<DbStore>(
      `SELECT * FROM stores ${where} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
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
