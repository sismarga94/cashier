// ============================================================
// Category Repository (product_categories)
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { ProductCategory } from '~/domain/entities/Inventory'
import type { IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { ConflictError, NotFoundError } from '~/domain/errors/DomainErrors'

interface DbCategory {
  id: string
  name: string
  description: string
  color: string
  icon: string
  sort_order: number
  is_active: number
  created_at: string
  updated_at: string
}

export class CategoryRepository extends BaseRepository<ProductCategory> {
  protected readonly tableName = 'product_categories'

  protected mapRow(row: Record<string, unknown>): ProductCategory {
    const r = row as DbCategory
    return {
      id:          r.id,
      name:        r.name,
      description: r.description,
      color:       r.color,
      icon:        r.icon,
      sortOrder:   r.sort_order,
      isActive:    r.is_active === 1,
      createdAt:   r.created_at,
      updatedAt:   r.updated_at,
    }
  }

  async findAll(activeOnly = false): Promise<ProductCategory[]> {
    const where = activeOnly ? `WHERE is_active = 1` : ''
    const rows = await this.db.query<DbCategory>(
      `SELECT * FROM product_categories ${where} ORDER BY sort_order ASC, name ASC`,
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async isNameTaken(name: string, excludeId?: string): Promise<boolean> {
    const rows = await this.db.query<{ id: string }>('SELECT id FROM product_categories WHERE name = ?', [name])
    return rows.some(r => !excludeId || r.id !== excludeId)
  }

  async save(data: Omit<ProductCategory, 'id' | 'createdAt' | 'updatedAt'>): Promise<ProductCategory> {
    const taken = await this.isNameTaken(data.name)
    if (taken) throw new ConflictError(`Category name "${data.name}" already exists`)

    const now = this.now()
    const id = uuidv4()
    await this.db.execute(
      `INSERT INTO product_categories (id, name, description, color, icon, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.name, data.description, data.color, data.icon, data.sortOrder, data.isActive ? 1 : 0, now, now],
    )
    return (await this.findById(id))!
  }

  async update(data: Partial<ProductCategory> & { id: string }): Promise<ProductCategory> {
    const existing = await this.findById(data.id)
    if (!existing) throw new NotFoundError('Category', data.id)

    if (data.name && data.name !== existing.name) {
      const taken = await this.isNameTaken(data.name, data.id)
      if (taken) throw new ConflictError(`Category name "${data.name}" already exists`)
    }

    const now = this.now()
    await this.db.execute(
      `UPDATE product_categories SET name = ?, description = ?, color = ?, icon = ?, sort_order = ?, is_active = ?, updated_at = ?
       WHERE id = ?`,
      [
        data.name        ?? existing.name,
        data.description ?? existing.description,
        data.color       ?? existing.color,
        data.icon        ?? existing.icon,
        data.sortOrder   ?? existing.sortOrder,
        (data.isActive   ?? existing.isActive) ? 1 : 0,
        now,
        data.id,
      ],
    )
    return (await this.findById(data.id))!
  }

  async findPaginated(params: PaginationParams & { isActive?: boolean }): Promise<PaginatedResult<ProductCategory>> {
    const conditions: string[] = []
    const qParams: unknown[] = []

    if (params.isActive !== undefined) { conditions.push('is_active = ?'); qParams.push(params.isActive ? 1 : 0) }
    if (params.search) {
      conditions.push('(name LIKE ? OR description LIKE ?)')
      const like = `%${params.search}%`
      qParams.push(like, like)
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const sortBy = params.sortBy ?? 'sort_order'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit = params.limit
    const offset = (params.page - 1) * params.limit

    const countRows = await this.db.query<{ total: number }>(`SELECT COUNT(*) as total FROM product_categories ${where}`, qParams)
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<DbCategory>(
      `SELECT * FROM product_categories ${where} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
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
