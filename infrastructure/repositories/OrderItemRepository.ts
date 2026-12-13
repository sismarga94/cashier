// ============================================================
// Order Item Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { OrderItem } from '~/domain/entities/Order'
import type { IDatabaseAdapter } from '~/domain/interfaces/index'

interface DbOrderItem {
  id: string
  order_id: string
  product_id: string
  product_code: string
  product_name: string
  quantity: number
  unit_price: number
  discount_amount: number
  subtotal: number
  notes: string | null
  created_at: string
}

export class OrderItemRepository extends BaseRepository<OrderItem> {
  protected readonly tableName = 'order_items'

  protected mapRow(row: Record<string, unknown>): OrderItem {
    const r = row as DbOrderItem
    return {
      id:             r.id,
      orderId:        r.order_id,
      productId:      r.product_id,
      productCode:    r.product_code,
      productName:    r.product_name,
      quantity:       r.quantity,
      unitPrice:      r.unit_price,
      discountAmount: r.discount_amount,
      subtotal:       r.subtotal,
      notes:          r.notes ?? undefined,
      createdAt:      r.created_at,
    }
  }

  async findByOrderId(orderId: string): Promise<OrderItem[]> {
    const rows = await this.db.query<DbOrderItem>(
      `SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at ASC`,
      [orderId],
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async addItem(data: {
    orderId: string
    productId: string
    productCode: string
    productName: string
    quantity: number
    unitPrice: number
    discountAmount: number
    notes?: string
  }): Promise<OrderItem> {
    const now     = new Date().toISOString()
    const id      = uuidv4()
    const subtotal = data.quantity * data.unitPrice - data.discountAmount

    await this.db.execute(
      `INSERT INTO order_items
         (id, order_id, product_id, product_code, product_name,
          quantity, unit_price, discount_amount, subtotal, notes, created_at)
       VALUES (?,?,?,?,?, ?,?,?,?,?,?)`,
      [id, data.orderId, data.productId, data.productCode, data.productName,
       data.quantity, data.unitPrice, data.discountAmount, subtotal,
       data.notes ?? null, now],
    )
    return (await this.findById(id))!
  }

  async updateItem(id: string, data: {
    quantity?: number
    discountAmount?: number
    notes?: string
  }): Promise<OrderItem> {
    const existing = await this.findById(id)
    if (!existing) throw new Error(`OrderItem ${id} not found`)

    const quantity       = data.quantity       ?? existing.quantity
    const discountAmount = data.discountAmount ?? existing.discountAmount
    const subtotal       = quantity * existing.unitPrice - discountAmount

    await this.db.execute(
      `UPDATE order_items SET quantity = ?, discount_amount = ?, subtotal = ?, notes = ? WHERE id = ?`,
      [quantity, discountAmount, subtotal, data.notes ?? existing.notes ?? null, id],
    )
    return (await this.findById(id))!
  }

  async removeItem(id: string): Promise<void> {
    await this.db.execute(`DELETE FROM order_items WHERE id = ?`, [id])
  }

  async clearOrder(orderId: string): Promise<void> {
    await this.db.execute(`DELETE FROM order_items WHERE order_id = ?`, [orderId])
  }
}
