// ============================================================
// Payment Service
// Handles all payment methods:
//   - Cash (immediate confirmation, change calculation)
//   - QRIS Static (display QR, manual cashier confirmation)
//
// Flow (Cash):
//   processCashPayment() → save payment → complete order → deduct stock
//
// Flow (QRIS):
//   initiateQrisPayment() → show QR → confirmQrisPayment() → complete order → deduct stock
// ============================================================
import type { IDatabaseAdapter, IQrisPaymentAdapter } from '~/domain/interfaces/index'
import type { OrderRepository } from '~/infrastructure/repositories/OrderRepository'
import type { OrderItemRepository } from '~/infrastructure/repositories/OrderItemRepository'
import type { PaymentRepository } from '~/infrastructure/repositories/PaymentRepository'
import type { StockMovementRepository } from '~/infrastructure/repositories/StockMovementRepository'
import type { ProductRepository } from '~/infrastructure/repositories/ProductRepository'
import type { OrderService } from './OrderService'
import type { AuditService } from './AuditService'
import type { Payment, Order } from '~/domain/entities/Order'
import type { ProcessCashPaymentDto, InitiateQrisPaymentDto, ConfirmQrisPaymentDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError, BusinessRuleError } from '~/domain/errors/DomainErrors'
import { calculateChange, validateQrisNotExpired } from '~/domain/rules/businessRules'

export class PaymentService {
  constructor(
    private readonly db:            IDatabaseAdapter,
    private readonly orderRepo:     OrderRepository,
    private readonly itemRepo:      OrderItemRepository,
    private readonly paymentRepo:   PaymentRepository,
    private readonly stockMovRepo:  StockMovementRepository,
    private readonly productRepo:   ProductRepository,
    private readonly orderService:  OrderService,
    private readonly qrisAdapter:   IQrisPaymentAdapter,
    private readonly audit:         AuditService,
  ) {}

  // ── Cash Payment ────────────────────────────────────────────

  async processCashPayment(dto: ProcessCashPaymentDto): Promise<{ payment: Payment; order: Order }> {
    const order = await this.orderRepo.findById(dto.orderId)
    if (!order) throw new NotFoundError('Order', dto.orderId)

    if (order.paymentStatus === 'paid') {
      throw new BusinessRuleError('Order is already paid', 'ORDER_ALREADY_PAID')
    }
    if (order.orderStatus === 'cancelled') {
      throw new BusinessRuleError('Cannot pay a cancelled order', 'ORDER_CANCELLED')
    }
    if (order.grandTotal === 0) {
      throw new BusinessRuleError('Order has no items (grand total is zero)', 'EMPTY_ORDER')
    }
    if (!Number.isInteger(dto.receivedAmount) || dto.receivedAmount <= 0) {
      throw new ValidationError('Received amount must be a positive integer (Rupiah)', { receivedAmount: 'Invalid amount' })
    }

    const changeAmount = calculateChange(order.grandTotal, dto.receivedAmount)

    let payment!: Payment
    await this.db.transaction(async () => {
      payment = await this.paymentRepo.createCashPayment({
        orderId:        dto.orderId,
        storeId:        order.storeId,
        amount:         order.grandTotal,
        receivedAmount: dto.receivedAmount,
        changeAmount,
        cashierId:      dto.cashierId,
      })
      await this.orderRepo.updateStatus(dto.orderId, 'completed', 'paid')
      await this.deductStock(dto.orderId, order.storeId, dto.cashierId)
    })

    await this.audit.log({
      userId:      dto.cashierId,
      entity:      'Payment',
      action:      'PAYMENT',
      description: `Cash payment for order ${order.orderNumber}: Rp ${order.grandTotal.toLocaleString('id-ID')}`,
      entityId:    payment.id,
      afterValue:  { amount: order.grandTotal, receivedAmount: dto.receivedAmount, change: changeAmount },
    })

    const updatedOrder = await this.orderRepo.findById(dto.orderId)
    return { payment, order: updatedOrder! }
  }

  // ── QRIS Payment ────────────────────────────────────────────

  async initiateQrisPayment(dto: InitiateQrisPaymentDto): Promise<{ payment: Payment; qrString: string }> {
    const order = await this.orderRepo.findById(dto.orderId)
    if (!order) throw new NotFoundError('Order', dto.orderId)

    if (order.paymentStatus === 'paid') {
      throw new BusinessRuleError('Order is already paid', 'ORDER_ALREADY_PAID')
    }
    if (order.orderStatus === 'cancelled') {
      throw new BusinessRuleError('Cannot pay a cancelled order', 'ORDER_CANCELLED')
    }
    if (order.grandTotal === 0) {
      throw new BusinessRuleError('Order has no items (grand total is zero)', 'EMPTY_ORDER')
    }

    const qrResult = await this.qrisAdapter.generateQrCode({
      referenceNumber: order.orderNumber,
      amount:          order.grandTotal,
      requestedAt:     new Date().toISOString(),
      description:     `Order ${order.orderNumber}`,
    })

    const payment = await this.paymentRepo.createQrisPayment({
      orderId:            dto.orderId,
      storeId:            order.storeId,
      amount:             order.grandTotal,
      qrisReferenceNumber: order.orderNumber,
      qrisQrString:       qrResult.qrString,
      qrisQrImageBase64:  qrResult.qrImageBase64,
      qrisProviderName:   this.qrisAdapter.providerName,
      qrisExpiresAt:      qrResult.expiresAt,
      cashierId:          dto.cashierId,
    })

    return { payment, qrString: qrResult.qrString }
  }

  async confirmQrisPayment(dto: ConfirmQrisPaymentDto): Promise<{ payment: Payment; order: Order }> {
    const payment = await this.paymentRepo.findById(dto.paymentId)
    if (!payment) throw new NotFoundError('Payment', dto.paymentId)

    if (payment.paymentStatus === 'paid') {
      throw new BusinessRuleError('Payment is already confirmed', 'PAYMENT_ALREADY_CONFIRMED')
    }

    // Validate QRIS not expired
    validateQrisNotExpired(payment.qrisExpiresAt ?? null)

    // Confirm via adapter (static: always succeeds; dynamic: validates with provider)
    const result = await this.qrisAdapter.confirmManually(
      payment.qrisReferenceNumber ?? payment.id,
      dto.confirmedBy,
    )

    if (!result.success) {
      throw new BusinessRuleError(
        result.errorMessage ?? 'QRIS payment confirmation failed',
        'QRIS_CONFIRM_FAILED',
      )
    }

    let confirmedPayment!: Payment
    await this.db.transaction(async () => {
      confirmedPayment = await this.paymentRepo.confirmQrisPayment(dto.paymentId, {
        confirmedBy:          dto.confirmedBy,
        providerTransactionId: dto.providerTransactionId ?? result.providerTransactionId,
        paidAt:               result.paidAt,
      })
      await this.orderRepo.updateStatus(payment.orderId, 'completed', 'paid')
      await this.deductStock(payment.orderId, payment.storeId, dto.confirmedBy)
    })

    await this.audit.log({
      userId:      dto.confirmedBy,
      entity:      'Payment',
      action:      'PAYMENT',
      description: `QRIS payment confirmed for order ${payment.orderNumber ?? payment.orderId}`,
      entityId:    payment.id,
      afterValue:  { amount: payment.amount, providerTransactionId: result.providerTransactionId },
    })

    const updatedOrder = await this.orderRepo.findById(payment.orderId)
    return { payment: confirmedPayment, order: updatedOrder! }
  }

  async cancelQrisPayment(paymentId: string, cancelledBy: string): Promise<void> {
    const payment = await this.paymentRepo.findById(paymentId)
    if (!payment) throw new NotFoundError('Payment', paymentId)

    if (payment.paymentStatus === 'paid') {
      throw new BusinessRuleError('Cannot cancel a confirmed payment', 'PAYMENT_ALREADY_CONFIRMED')
    }

    await this.qrisAdapter.cancelRequest(payment.qrisReferenceNumber ?? payment.id)
    await this.paymentRepo.updateQrisStatus(paymentId, 'cancelled')
  }

  // ── Queries ────────────────────────────────────────────────

  async getPaymentsByOrder(orderId: string): Promise<Payment[]> {
    return this.paymentRepo.findByOrderId(orderId)
  }

  async getPaginated(params: PaginationParams & {
    storeId?: string
    cashierId?: string
    paymentMethod?: string
    paymentStatus?: string
    dateFrom?: string
    dateTo?: string
  }): Promise<PaginatedResult<Payment>> {
    return this.paymentRepo.findPaginated(params)
  }

  // ── Stock deduction ────────────────────────────────────────

  /**
   * Deduct stock for all items in an order after payment.
   * Called inside a transaction from cash/QRIS confirm flows.
   * Silently skips items where product stock would go negative
   * (should not happen — UI validates availability before order).
   */
  private async deductStock(orderId: string, storeId: string, actorId: string): Promise<void> {
    const items = await this.itemRepo.findByOrderId(orderId)
    for (const item of items) {
      const product = await this.productRepo.findById(item.productId)
      if (!product) continue

      const newStock = Math.max(0, product.stock - item.quantity)
      await this.productRepo.updateStock(item.productId, newStock)

      const { v4: uuidv4 } = await import('uuid')
      await this.stockMovRepo.save({
        storeId,
        productId:    item.productId,
        movementType: 'sales_deduction',
        quantity:     -item.quantity,
        previousStock: product.stock,
        currentStock:  newStock,
        referenceNumber: orderId,
        notes:        `Auto deduct — order ${orderId}`,
        createdBy:    actorId,
        createdAt:    new Date().toISOString(),
      })
    }
  }
}
