// ============================================================
// Stock Movement Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { StockMovement, StockMovementType } from '~/domain/entities/Inventory'
import type { IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'

interface DbMovement {
  id: string
  store_id: string
  product_id: string
  product_name?: string
  movement_type: string
  quantity: number
  previous_stock: number
  current_stock: number
  reference_number: string | null
  notes: string | null
  created_by: string
  created_at: string
}

export class StockMovementRepository extends BaseRepository<StockMovement> {
  protected readonly tableName = 'stock_movements'

  protected mapRow(row: Record<string, unknown>): StockMovement {
    const r = row as DbMovement
    return {
      id:              r.id,
      storeId:         r.store_id,
      productId:       r.product_id,
      productName:     r.product_name ?? undefined,
      movementType:    r.movement_type as StockMovementType,
      quantity:        r.quantity,
      previousStock:   r.previous_stock,
      currentStock:    r.current_stock,
      referenceNumber: r.reference_number ?? undefined,
      notes:           r.notes ?? undefined,
      createdBy:       r.created_by,
      createdAt:       r.created_at,
    }
  }

  async save(data: Omit<StockMovement, 'id' | 'productName'>): Promise<StockMovement> {
    const id = uuidv4()
    await this.db.execute(
      `INSERT INTO stock_movements
         (id, store_id, product_id, movement_type, quantity, previous_stock, current_stock, reference_number, notes, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.storeId,
        data.productId,
        data.movementType,
        data.quantity,
        data.previousStock,
        data.currentStock,
        data.referenceNumber ?? null,
        data.notes ?? null,
        data.createdBy,
        data.createdAt,
      ],
    )
    return (await this.findById(id))!
  }

  override async findById(id: string): Promise<StockMovement | null> {
    const rows = await this.db.query<DbMovement>(
      `SELECT sm.*, p.name as product_name
       FROM stock_movements sm
       LEFT JOIN products p ON p.id = sm.product_id
       WHERE sm.id = ?`,
      [id],
    )
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async findByProduct(productId: string, limit = 50): Promise<StockMovement[]> {
    const rows = await this.db.query<DbMovement>(
      `SELECT sm.*, p.name as product_name
       FROM stock_movements sm
       LEFT JOIN products p ON p.id = sm.product_id
       WHERE sm.product_id = ?
       ORDER BY sm.created_at DESC
       LIMIT ?`,
      [productId, limit],
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findByStore(storeId: string, limit = 100): Promise<StockMovement[]> {
    const rows = await this.db.query<DbMovement>(
      `SELECT sm.*, p.name as product_name
       FROM stock_movements sm
       LEFT JOIN products p ON p.id = sm.product_id
       WHERE sm.store_id = ?
       ORDER BY sm.created_at DESC
       LIMIT ?`,
      [storeId, limit],
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findPaginated(
    params: PaginationParams & { storeId?: string; productId?: string; movementType?: string; dateFrom?: string; dateTo?: string },
  ): Promise<PaginatedResult<StockMovement>> {
    const conditions: string[] = []
    const qParams: unknown[] = []

    if (params.storeId)      { conditions.push('sm.store_id = ?');      qParams.push(params.storeId) }
    if (params.productId)    { conditions.push('sm.product_id = ?');    qParams.push(params.productId) }
    if (params.movementType) { conditions.push('sm.movement_type = ?'); qParams.push(params.movementType) }
    if (params.dateFrom)     { conditions.push('sm.created_at >= ?');   qParams.push(params.dateFrom) }
    if (params.dateTo)       { conditions.push('sm.created_at <= ?');   qParams.push(params.dateTo) }
    if (params.search) {
      conditions.push('(p.name LIKE ? OR sm.reference_number LIKE ? OR sm.notes LIKE ?)')
      const like = `%${params.search}%`
      qParams.push(like, like, like)
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const sortBy = params.sortBy ?? 'sm.created_at'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit = params.limit
    const offset = (params.page - 1) * params.limit

    const baseFrom = `FROM stock_movements sm LEFT JOIN products p ON p.id = sm.product_id`

    const countRows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total ${baseFrom} ${where}`,
      qParams,
    )
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<DbMovement>(
      `SELECT sm.*, p.name as product_name ${baseFrom} ${where} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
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
