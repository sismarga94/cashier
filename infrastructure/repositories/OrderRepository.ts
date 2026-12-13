// ============================================================
// Order Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Order, OrderStatus, PaymentStatus, SyncStatus } from '~/domain/entities/Order'
import type { IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError } from '~/domain/errors/DomainErrors'

interface DbOrder {
  id: string
  order_number: string
  store_id: string
  store_name?: string
  order_type: string
  table_number: string | null
  customer_name: string | null
  order_date: string
  cashier_id: string
  cashier_name?: string
  subtotal: number
  discount_amount: number
  discount_percent: number
  tax_amount: number
  tax_percent: number
  service_charge_amount: number
  service_charge_percent: number
  grand_total: number
  payment_status: string
  order_status: string
  cancel_reason: string | null
  notes: string | null
  sync_status: string
  created_at: string
  updated_at: string
}

const BASE_SELECT = `
  SELECT o.*,
         s.name  AS store_name,
         u.fullname AS cashier_name
  FROM orders o
  LEFT JOIN stores  s ON s.id = o.store_id
  LEFT JOIN users   u ON u.id = o.cashier_id
`

export class OrderRepository extends BaseRepository<Order> {
  protected readonly tableName = 'orders'

  protected mapRow(row: Record<string, unknown>): Order {
    const r = row as DbOrder
    return {
      id:                   r.id,
      orderNumber:          r.order_number,
      storeId:              r.store_id,
      storeName:            r.store_name ?? undefined,
      orderType:            r.order_type as Order['orderType'],
      tableNumber:          r.table_number ?? undefined,
      customerName:         r.customer_name ?? undefined,
      orderDate:            r.order_date,
      cashierId:            r.cashier_id,
      cashierName:          r.cashier_name ?? undefined,
      subtotal:             r.subtotal,
      discountAmount:       r.discount_amount,
      discountPercent:      r.discount_percent,
      taxAmount:            r.tax_amount,
      taxPercent:           r.tax_percent,
      serviceChargeAmount:  r.service_charge_amount,
      serviceChargePercent: r.service_charge_percent,
      grandTotal:           r.grand_total,
      paymentStatus:        r.payment_status as PaymentStatus,
      orderStatus:          r.order_status  as OrderStatus,
      cancelReason:         r.cancel_reason ?? undefined,
      notes:                r.notes ?? undefined,
      syncStatus:           r.sync_status as SyncStatus,
      createdAt:            r.created_at,
      updatedAt:            r.updated_at,
    }
  }

  override async findById(id: string): Promise<Order | null> {
    const rows = await this.db.query<DbOrder>(`${BASE_SELECT} WHERE o.id = ?`, [id])
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async findByOrderNumber(orderNumber: string): Promise<Order | null> {
    const rows = await this.db.query<DbOrder>(`${BASE_SELECT} WHERE o.order_number = ?`, [orderNumber])
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  /** Create a new order. Returns inserted order. */
  async create(data: {
    storeId: string
    orderNumber: string
    orderType: Order['orderType']
    tableNumber?: string
    customerName?: string
    cashierId: string
    discountPercent: number
    discountFixed: number
    taxPercent: number
    serviceChargePercent: number
    notes?: string
  }): Promise<Order> {
    const now = this.now()
    const id  = uuidv4()
    await this.db.execute(
      `INSERT INTO orders
         (id, order_number, store_id, order_type, table_number, customer_name,
          order_date, cashier_id,
          subtotal, discount_amount, discount_percent,
          tax_amount, tax_percent,
          service_charge_amount, service_charge_percent,
          grand_total, payment_status, order_status, notes,
          sync_status, created_at, updated_at)
       VALUES (?,?,?,?,?,?, ?,?, 0,0,?, 0,?, 0,?, 0,'unpaid','draft',?, 'pending',?,?)`,
      [
        id, data.orderNumber, data.storeId, data.orderType,
        data.tableNumber ?? null, data.customerName ?? null,
        now, data.cashierId,
        data.discountPercent, data.taxPercent, data.serviceChargePercent,
        data.notes ?? null, now, now,
      ],
    )
    return (await this.findById(id))!
  }

  /** Update totals (called after adding/removing items) */
  async updateTotals(id: string, totals: {
    subtotal: number
    discountAmount: number
    taxAmount: number
    serviceChargeAmount: number
    grandTotal: number
  }): Promise<void> {
    await this.db.execute(
      `UPDATE orders SET
         subtotal = ?, discount_amount = ?, tax_amount = ?,
         service_charge_amount = ?, grand_total = ?, updated_at = ?
       WHERE id = ?`,
      [totals.subtotal, totals.discountAmount, totals.taxAmount,
       totals.serviceChargeAmount, totals.grandTotal, this.now(), id],
    )
  }

  async updateStatus(id: string, orderStatus: OrderStatus, paymentStatus?: PaymentStatus): Promise<void> {
    const now = this.now()
    if (paymentStatus) {
      await this.db.execute(
        `UPDATE orders SET order_status = ?, payment_status = ?, updated_at = ? WHERE id = ?`,
        [orderStatus, paymentStatus, now, id],
      )
    } else {
      await this.db.execute(
        `UPDATE orders SET order_status = ?, updated_at = ? WHERE id = ?`,
        [orderStatus, now, id],
      )
    }
  }

  async updatePaymentStatus(id: string, paymentStatus: PaymentStatus): Promise<void> {
    await this.db.execute(
      `UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?`,
      [paymentStatus, this.now(), id],
    )
  }

  async cancel(id: string, reason: string): Promise<void> {
    await this.db.execute(
      `UPDATE orders SET order_status = 'cancelled', cancel_reason = ?, updated_at = ? WHERE id = ?`,
      [reason, this.now(), id],
    )
  }

  /** Get the next sequence number for today's orders at a given store */
  async getNextSequence(storeCode: string, date: string): Promise<number> {
    // date format: YYYYMMDD
    const prefix = `${storeCode.toUpperCase()}-${date}-`
    const rows = await this.db.query<{ order_number: string }>(
      `SELECT order_number FROM orders WHERE order_number LIKE ? ORDER BY order_number DESC LIMIT 1`,
      [`${prefix}%`],
    )
    if (rows.length === 0) return 1
    const last = rows[0].order_number
    const seq  = parseInt(last.split('-').pop() ?? '0', 10)
    return seq + 1
  }

  async findPaginated(
    params: PaginationParams & {
      storeId?: string
      cashierId?: string
      orderStatus?: string
      paymentStatus?: string
      dateFrom?: string
      dateTo?: string
    },
  ): Promise<PaginatedResult<Order>> {
    const conditions: string[] = []
    const qParams: unknown[] = []

    if (params.storeId)       { conditions.push('o.store_id = ?');        qParams.push(params.storeId) }
    if (params.cashierId)     { conditions.push('o.cashier_id = ?');      qParams.push(params.cashierId) }
    if (params.orderStatus)   { conditions.push('o.order_status = ?');    qParams.push(params.orderStatus) }
    if (params.paymentStatus) { conditions.push('o.payment_status = ?');  qParams.push(params.paymentStatus) }
    if (params.dateFrom)      { conditions.push('o.order_date >= ?');     qParams.push(params.dateFrom) }
    if (params.dateTo)        { conditions.push('o.order_date <= ?');     qParams.push(params.dateTo) }
    if (params.search) {
      conditions.push('(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.table_number LIKE ?)')
      const like = `%${params.search}%`
      qParams.push(like, like, like)
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const sortBy    = params.sortBy    ?? 'o.order_date'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit  = params.limit
    const offset = (params.page - 1) * params.limit

    const countRows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM orders o LEFT JOIN stores s ON s.id = o.store_id LEFT JOIN users u ON u.id = o.cashier_id ${where}`,
      qParams,
    )
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<DbOrder>(
      `${BASE_SELECT} ${where} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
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
