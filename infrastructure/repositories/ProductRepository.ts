// ============================================================
// Product Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Product } from '~/domain/entities/Inventory'
import type { IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { ConflictError, NotFoundError } from '~/domain/errors/DomainErrors'

interface DbProduct {
  id: string
  code: string
  name: string
  category_id: string
  category_name?: string
  description: string
  unit: string
  purchase_price: number
  selling_price: number
  stock: number
  minimum_stock: number
  is_active: number
  image_url: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

const BASE_SELECT = `
  SELECT p.*, c.name as category_name
  FROM products p
  LEFT JOIN product_categories c ON c.id = p.category_id
  WHERE p.deleted_at IS NULL
`

export class ProductRepository extends BaseRepository<Product> {
  protected readonly tableName = 'products'

  protected mapRow(row: Record<string, unknown>): Product {
    const r = row as DbProduct
    return {
      id:            r.id,
      code:          r.code,
      name:          r.name,
      categoryId:    r.category_id,
      categoryName:  r.category_name ?? undefined,
      description:   r.description,
      unit:          r.unit,
      purchasePrice: r.purchase_price,
      sellingPrice:  r.selling_price,
      stock:         r.stock,
      minimumStock:  r.minimum_stock,
      isActive:      r.is_active === 1,
      imageUrl:      r.image_url ?? undefined,
      createdAt:     r.created_at,
      updatedAt:     r.updated_at,
      deletedAt:     r.deleted_at ?? undefined,
    }
  }

  override async findById(id: string): Promise<Product | null> {
    const rows = await this.db.query<DbProduct>(
      `${BASE_SELECT} AND p.id = ?`,
      [id],
    )
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async findAll(activeOnly = false): Promise<Product[]> {
    const extra = activeOnly ? `AND p.is_active = 1` : ''
    const rows = await this.db.query<DbProduct>(
      `${BASE_SELECT} ${extra} ORDER BY p.name ASC`,
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findByCategory(categoryId: string): Promise<Product[]> {
    const rows = await this.db.query<DbProduct>(
      `${BASE_SELECT} AND p.category_id = ? AND p.is_active = 1 ORDER BY p.name ASC`,
      [categoryId],
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findLowStock(): Promise<Product[]> {
    const rows = await this.db.query<DbProduct>(
      `${BASE_SELECT} AND p.is_active = 1 AND p.stock <= p.minimum_stock ORDER BY p.stock ASC`,
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async isCodeTaken(code: string, excludeId?: string): Promise<boolean> {
    const rows = await this.db.query<{ id: string }>('SELECT id FROM products WHERE code = ? AND deleted_at IS NULL', [code.toUpperCase()])
    return rows.some(r => !excludeId || r.id !== excludeId)
  }

  async save(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'categoryName'>): Promise<Product> {
    const taken = await this.isCodeTaken(data.code)
    if (taken) throw new ConflictError(`Product code "${data.code}" already exists`)

    const now = this.now()
    const id = uuidv4()
    await this.db.execute(
      `INSERT INTO products (id, code, name, category_id, description, unit, purchase_price, selling_price, stock, minimum_stock, is_active, image_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.code.toUpperCase(), data.name, data.categoryId, data.description, data.unit,
       data.purchasePrice, data.sellingPrice, data.stock ?? 0, data.minimumStock,
       data.isActive !== false ? 1 : 0, data.imageUrl ?? null, now, now],
    )
    return (await this.findById(id))!
  }

  async update(data: Partial<Product> & { id: string }): Promise<Product> {
    const existing = await this.findById(data.id)
    if (!existing) throw new NotFoundError('Product', data.id)

    if (data.code && data.code !== existing.code) {
      const taken = await this.isCodeTaken(data.code, data.id)
      if (taken) throw new ConflictError(`Product code "${data.code}" already exists`)
    }

    const now = this.now()
    await this.db.execute(
      `UPDATE products SET code = ?, name = ?, category_id = ?, description = ?, unit = ?,
       purchase_price = ?, selling_price = ?, minimum_stock = ?, is_active = ?, image_url = ?, updated_at = ?
       WHERE id = ?`,
      [
        (data.code          ?? existing.code).toUpperCase(),
        data.name           ?? existing.name,
        data.categoryId     ?? existing.categoryId,
        data.description    ?? existing.description,
        data.unit           ?? existing.unit,
        data.purchasePrice  ?? existing.purchasePrice,
        data.sellingPrice   ?? existing.sellingPrice,
        data.minimumStock   ?? existing.minimumStock,
        (data.isActive      ?? existing.isActive) ? 1 : 0,
        data.imageUrl       ?? existing.imageUrl ?? null,
        now,
        data.id,
      ],
    )
    return (await this.findById(data.id))!
  }

  /** Update only the stock level — called by StockService within a transaction */
  async updateStock(id: string, newStock: number): Promise<void> {
    await this.db.execute(
      `UPDATE products SET stock = ?, updated_at = ? WHERE id = ?`,
      [newStock, this.now(), id],
    )
  }

  async softDelete(id: string): Promise<void> {
    await this.db.execute(
      `UPDATE products SET deleted_at = ?, updated_at = ? WHERE id = ?`,
      [this.now(), this.now(), id],
    )
  }

  async findPaginated(
    params: PaginationParams & { categoryId?: string; isActive?: boolean },
  ): Promise<PaginatedResult<Product>> {
    const conditions: string[] = ['p.deleted_at IS NULL']
    const qParams: unknown[] = []

    if (params.categoryId !== undefined) { conditions.push('p.category_id = ?'); qParams.push(params.categoryId) }
    if (params.isActive   !== undefined) { conditions.push('p.is_active = ?');   qParams.push(params.isActive ? 1 : 0) }
    if (params.search) {
      conditions.push('(p.name LIKE ? OR p.code LIKE ? OR p.description LIKE ?)')
      const like = `%${params.search}%`
      qParams.push(like, like, like)
    }

    const where = `WHERE ${conditions.join(' AND ')}`
    const sortBy = params.sortBy ?? 'p.name'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit = params.limit
    const offset = (params.page - 1) * params.limit

    const countRows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM products p LEFT JOIN product_categories c ON c.id = p.category_id ${where}`,
      qParams,
    )
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<DbProduct>(
      `SELECT p.*, c.name as category_name FROM products p LEFT JOIN product_categories c ON c.id = p.category_id ${where} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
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
