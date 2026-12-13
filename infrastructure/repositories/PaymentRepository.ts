// ============================================================
// Payment Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Payment, PaymentStatus, SyncStatus } from '~/domain/entities/Order'
import type { PaymentMethod, IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError } from '~/domain/errors/DomainErrors'

interface DbPayment {
  id: string
  order_id: string
  order_number?: string
  store_id: string
  payment_method: string
  amount: number
  received_amount: number | null
  change_amount: number | null
  qris_reference_number: string | null
  qris_qr_string: string | null
  qris_qr_image_base64: string | null
  qris_provider_name: string | null
  qris_expires_at: string | null
  qris_payment_status: string | null
  edc_terminal_id: string | null
  edc_terminal_name: string | null
  edc_card_type: string | null
  edc_approval_code: string | null
  edc_trace_number: string | null
  edc_bank_name: string | null
  transfer_virtual_account: string | null
  transfer_bank_code: string | null
  transfer_bank_name: string | null
  transfer_expires_at: string | null
  provider_transaction_id: string | null
  provider_raw_response: string | null
  payment_status: string
  paid_at: string | null
  confirmed_by: string | null
  cashier_id: string
  cashier_name?: string
  sync_status: string
  created_at: string
  updated_at: string
}

const BASE_SELECT = `
  SELECT p.*, o.order_number, u.fullname AS cashier_name
  FROM payments p
  LEFT JOIN orders o ON o.id = p.order_id
  LEFT JOIN users  u ON u.id = p.cashier_id
`

export class PaymentRepository extends BaseRepository<Payment> {
  protected readonly tableName = 'payments'

  protected mapRow(row: Record<string, unknown>): Payment {
    const r = row as DbPayment
    return {
      id:                   r.id,
      orderId:              r.order_id,
      orderNumber:          r.order_number ?? undefined,
      storeId:              r.store_id,
      paymentMethod:        r.payment_method as PaymentMethod,
      amount:               r.amount,
      receivedAmount:       r.received_amount ?? undefined,
      changeAmount:         r.change_amount   ?? undefined,
      qrisReferenceNumber:  r.qris_reference_number  ?? undefined,
      qrisQrString:         r.qris_qr_string         ?? undefined,
      qrisQrImageBase64:    r.qris_qr_image_base64   ?? undefined,
      qrisProviderName:     r.qris_provider_name      ?? undefined,
      qrisExpiresAt:        r.qris_expires_at         ?? undefined,
      qrisPaymentStatus:    r.qris_payment_status     as Payment['qrisPaymentStatus'] ?? undefined,
      edcTerminalId:        r.edc_terminal_id    ?? undefined,
      edcTerminalName:      r.edc_terminal_name  ?? undefined,
      edcCardType:          r.edc_card_type      as Payment['edcCardType'] ?? undefined,
      edcApprovalCode:      r.edc_approval_code  ?? undefined,
      edcTraceNumber:       r.edc_trace_number   ?? undefined,
      edcBankName:          r.edc_bank_name      ?? undefined,
      transferVirtualAccount: r.transfer_virtual_account ?? undefined,
      transferBankCode:     r.transfer_bank_code  ?? undefined,
      transferBankName:     r.transfer_bank_name  ?? undefined,
      transferExpiresAt:    r.transfer_expires_at ?? undefined,
      providerTransactionId: r.provider_transaction_id ?? undefined,
      providerRawResponse:   r.provider_raw_response   ?? undefined,
      paymentStatus:        r.payment_status as PaymentStatus,
      paidAt:               r.paid_at        ?? undefined,
      confirmedBy:          r.confirmed_by   ?? undefined,
      cashierId:            r.cashier_id,
      cashierName:          r.cashier_name   ?? undefined,
      syncStatus:           r.sync_status    as SyncStatus,
      createdAt:            r.created_at,
      updatedAt:            r.updated_at,
    }
  }

  override async findById(id: string): Promise<Payment | null> {
    const rows = await this.db.query<DbPayment>(`${BASE_SELECT} WHERE p.id = ?`, [id])
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async findByOrderId(orderId: string): Promise<Payment[]> {
    const rows = await this.db.query<DbPayment>(
      `${BASE_SELECT} WHERE p.order_id = ? ORDER BY p.created_at DESC`,
      [orderId],
    )
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async createCashPayment(data: {
    orderId: string
    storeId: string
    amount: number
    receivedAmount: number
    changeAmount: number
    cashierId: string
  }): Promise<Payment> {
    const now = new Date().toISOString()
    const id  = uuidv4()
    await this.db.execute(
      `INSERT INTO payments
         (id, order_id, store_id, payment_method, amount, received_amount, change_amount,
          payment_status, paid_at, cashier_id, sync_status, created_at, updated_at)
       VALUES (?,?,?,'cash',?,?,?, 'paid',?,?, 'pending',?,?)`,
      [id, data.orderId, data.storeId, data.amount,
       data.receivedAmount, data.changeAmount, now,
       data.cashierId, now, now],
    )
    return (await this.findById(id))!
  }

  async createQrisPayment(data: {
    orderId: string
    storeId: string
    amount: number
    qrisReferenceNumber: string
    qrisQrString: string
    qrisQrImageBase64?: string
    qrisProviderName: string
    qrisExpiresAt: string | null
    cashierId: string
  }): Promise<Payment> {
    const now = new Date().toISOString()
    const id  = uuidv4()
    await this.db.execute(
      `INSERT INTO payments
         (id, order_id, store_id, payment_method, amount,
          qris_reference_number, qris_qr_string, qris_qr_image_base64,
          qris_provider_name, qris_expires_at, qris_payment_status,
          payment_status, cashier_id, sync_status, created_at, updated_at)
       VALUES (?,?,?,'qris',?, ?,?,?,?,?,'pending', 'unpaid',?, 'pending',?,?)`,
      [id, data.orderId, data.storeId, data.amount,
       data.qrisReferenceNumber, data.qrisQrString, data.qrisQrImageBase64 ?? null,
       data.qrisProviderName, data.qrisExpiresAt,
       data.cashierId, now, now],
    )
    return (await this.findById(id))!
  }

  async confirmQrisPayment(id: string, params: {
    confirmedBy: string
    providerTransactionId?: string
    paidAt?: string
  }): Promise<Payment> {
    const existing = await this.findById(id)
    if (!existing) throw new NotFoundError('Payment', id)
    const now = new Date().toISOString()
    await this.db.execute(
      `UPDATE payments SET
         qris_payment_status = 'paid', payment_status = 'paid',
         paid_at = ?, confirmed_by = ?, provider_transaction_id = ?,
         updated_at = ?
       WHERE id = ?`,
      [params.paidAt ?? now, params.confirmedBy, params.providerTransactionId ?? null, now, id],
    )
    return (await this.findById(id))!
  }

  async updateQrisStatus(id: string, status: string): Promise<void> {
    await this.db.execute(
      `UPDATE payments SET qris_payment_status = ?, updated_at = ? WHERE id = ?`,
      [status, new Date().toISOString(), id],
    )
  }

  async findPaginated(
    params: PaginationParams & {
      storeId?: string
      cashierId?: string
      paymentMethod?: string
      paymentStatus?: string
      dateFrom?: string
      dateTo?: string
    },
  ): Promise<PaginatedResult<Payment>> {
    const conditions: string[] = []
    const qParams: unknown[] = []

    if (params.storeId)       { conditions.push('p.store_id = ?');         qParams.push(params.storeId) }
    if (params.cashierId)     { conditions.push('p.cashier_id = ?');       qParams.push(params.cashierId) }
    if (params.paymentMethod) { conditions.push('p.payment_method = ?');   qParams.push(params.paymentMethod) }
    if (params.paymentStatus) { conditions.push('p.payment_status = ?');   qParams.push(params.paymentStatus) }
    if (params.dateFrom)      { conditions.push('p.created_at >= ?');      qParams.push(params.dateFrom) }
    if (params.dateTo)        { conditions.push('p.created_at <= ?');      qParams.push(params.dateTo) }
    if (params.search) {
      conditions.push('(o.order_number LIKE ? OR p.qris_reference_number LIKE ?)')
      const like = `%${params.search}%`
      qParams.push(like, like)
    }

    const where     = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const sortBy    = params.sortBy    ?? 'p.created_at'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit  = params.limit
    const offset = (params.page - 1) * params.limit

    const countRows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM payments p LEFT JOIN orders o ON o.id = p.order_id LEFT JOIN users u ON u.id = p.cashier_id ${where}`,
      qParams,
    )
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<DbPayment>(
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
