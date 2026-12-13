// ============================================================
// Order Service
// Manages the full order lifecycle:
//   Draft → Pending → Processing → Completed | Cancelled
//
// Flow for a typical POS transaction:
//   1. createOrder()          — creates a draft order
//   2. addItem() × N          — add products to the cart
//   3. removeItem() / updateItem() — edit cart
//   4. completeOrder() (called by PaymentService after payment)
//   5. cancelOrder()           — optional, before payment
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import type { IDatabaseAdapter } from '~/domain/interfaces/index'
import type { OrderRepository } from '~/infrastructure/repositories/OrderRepository'
import type { OrderItemRepository } from '~/infrastructure/repositories/OrderItemRepository'
import type { ProductRepository } from '~/infrastructure/repositories/ProductRepository'
import type { StoreRepository } from '~/infrastructure/repositories/StoreRepository'
import type { SettingsService } from './SettingsService'
import type { AuditService } from './AuditService'
import type { Order, OrderItem } from '~/domain/entities/Order'
import type { CreateOrderDto, AddOrderItemDto, UpdateOrderItemDto, CancelOrderDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError, BusinessRuleError } from '~/domain/errors/DomainErrors'
import { calculateOrderTotals, generateOrderNumber } from '~/domain/rules/businessRules'

export class OrderService {
  constructor(
    private readonly orderRepo:     OrderRepository,
    private readonly itemRepo:      OrderItemRepository,
    private readonly productRepo:   ProductRepository,
    private readonly storeRepo:     StoreRepository,
    private readonly settings:      SettingsService,
    private readonly audit:         AuditService,
  ) {}

  // ── Create ─────────────────────────────────────────────────

  async createOrder(dto: CreateOrderDto): Promise<Order> {
    const store = await this.storeRepo.findById(dto.storeId)
    if (!store)              throw new NotFoundError('Store', dto.storeId)
    if (store.status !== 'active') throw new BusinessRuleError('Store is not active', 'STORE_INACTIVE')

    // Get tax and service charge from settings
    const taxPercent          = await this.settings.getNumber('tax_percent', 0)
    const serviceChargePercent = await this.settings.getNumber('service_charge_percent', 0)

    // Generate unique order number (safe against races in a single DB)
    const now     = new Date()
    const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
    const seq     = await this.orderRepo.getNextSequence(store.code, dateStr)
    const orderNumber = generateOrderNumber(store.code, now, seq)

    const order = await this.orderRepo.create({
      storeId:              dto.storeId,
      orderNumber,
      orderType:            dto.orderType,
      tableNumber:          dto.tableNumber,
      customerName:         dto.customerName,
      cashierId:            dto.cashierId,
      discountPercent:      dto.discountPercent ?? 0,
      discountFixed:        dto.discountFixed   ?? 0,
      taxPercent,
      serviceChargePercent,
      notes:                dto.notes,
    })

    await this.audit.log({
      userId:      dto.cashierId,
      entity:      'Order',
      action:      'CREATE',
      description: `Created order ${order.orderNumber} (${order.orderType})`,
      entityId:    order.id,
    })

    return order
  }

  // ── Items ──────────────────────────────────────────────────

  async addItem(dto: AddOrderItemDto): Promise<{ order: Order; item: OrderItem }> {
    const order = await this.orderRepo.findById(dto.orderId)
    if (!order) throw new NotFoundError('Order', dto.orderId)
    this.assertEditable(order)

    const product = await this.productRepo.findById(dto.productId)
    if (!product)           throw new NotFoundError('Product', dto.productId)
    if (!product.isActive)  throw new BusinessRuleError(`Product "${product.name}" is not available`, 'PRODUCT_INACTIVE')

    if (dto.quantity <= 0) {
      throw new ValidationError('Quantity must be greater than zero', { quantity: 'Must be > 0' })
    }

    const item = await this.itemRepo.addItem({
      orderId:        dto.orderId,
      productId:      dto.productId,
      productCode:    product.code,
      productName:    product.name,     // snapshot
      quantity:       dto.quantity,
      unitPrice:      product.sellingPrice,  // price snapshot
      discountAmount: dto.discountAmount ?? 0,
      notes:          dto.notes,
    })

    const updatedOrder = await this.recalcTotals(order)
    return { order: updatedOrder, item }
  }

  async updateItem(dto: UpdateOrderItemDto, actorId?: string): Promise<Order> {
    const item = await this.itemRepo.findById(dto.itemId)
    if (!item) throw new NotFoundError('OrderItem', dto.itemId)

    const order = await this.orderRepo.findById(item.orderId)
    if (!order) throw new NotFoundError('Order', item.orderId)
    this.assertEditable(order)

    if (dto.quantity !== undefined && dto.quantity <= 0) {
      throw new ValidationError('Quantity must be greater than zero', { quantity: 'Must be > 0' })
    }

    await this.itemRepo.updateItem(dto.itemId, {
      quantity:       dto.quantity,
      discountAmount: dto.discountAmount,
      notes:          dto.notes,
    })

    return this.recalcTotals(order)
  }

  async removeItem(itemId: string, actorId?: string): Promise<Order> {
    const item = await this.itemRepo.findById(itemId)
    if (!item) throw new NotFoundError('OrderItem', itemId)

    const order = await this.orderRepo.findById(item.orderId)
    if (!order) throw new NotFoundError('Order', item.orderId)
    this.assertEditable(order)

    await this.itemRepo.removeItem(itemId)
    return this.recalcTotals(order)
  }

  async getItems(orderId: string): Promise<OrderItem[]> {
    return this.itemRepo.findByOrderId(orderId)
  }

  // ── Status management ──────────────────────────────────────

  async completeOrder(orderId: string): Promise<Order> {
    const order = await this.orderRepo.findById(orderId)
    if (!order) throw new NotFoundError('Order', orderId)
    await this.orderRepo.updateStatus(orderId, 'completed', 'paid')
    return (await this.orderRepo.findById(orderId))!
  }

  async cancelOrder(dto: CancelOrderDto): Promise<Order> {
    const order = await this.orderRepo.findById(dto.orderId)
    if (!order) throw new NotFoundError('Order', dto.orderId)

    if (order.orderStatus === 'completed' || order.paymentStatus === 'paid') {
      throw new BusinessRuleError('Cannot cancel a completed or paid order', 'ORDER_NOT_CANCELLABLE')
    }
    if (order.orderStatus === 'cancelled') {
      throw new BusinessRuleError('Order is already cancelled', 'ORDER_ALREADY_CANCELLED')
    }

    if (!dto.reason?.trim()) {
      throw new ValidationError('Cancellation reason is required', { reason: 'Required' })
    }

    await this.orderRepo.cancel(dto.orderId, dto.reason)

    await this.audit.log({
      userId:      dto.cancelledBy,
      entity:      'Order',
      action:      'UPDATE',
      description: `Cancelled order ${order.orderNumber}: ${dto.reason}`,
      entityId:    dto.orderId,
      beforeValue: { orderStatus: order.orderStatus },
      afterValue:  { orderStatus: 'cancelled', cancelReason: dto.reason },
    })

    return (await this.orderRepo.findById(dto.orderId))!
  }

  // ── Queries ────────────────────────────────────────────────

  async getById(id: string): Promise<Order> {
    const order = await this.orderRepo.findById(id)
    if (!order) throw new NotFoundError('Order', id)
    return order
  }

  async getPaginated(params: PaginationParams & {
    storeId?: string
    cashierId?: string
    orderStatus?: string
    paymentStatus?: string
    dateFrom?: string
    dateTo?: string
  }): Promise<PaginatedResult<Order>> {
    return this.orderRepo.findPaginated(params)
  }

  // ── Private helpers ────────────────────────────────────────

  private assertEditable(order: Order): void {
    if (order.orderStatus === 'completed') {
      throw new BusinessRuleError('Cannot modify a completed order', 'ORDER_NOT_EDITABLE')
    }
    if (order.orderStatus === 'cancelled') {
      throw new BusinessRuleError('Cannot modify a cancelled order', 'ORDER_NOT_EDITABLE')
    }
    if (order.paymentStatus === 'paid') {
      throw new BusinessRuleError('Cannot modify a paid order', 'ORDER_NOT_EDITABLE')
    }
  }

  private async recalcTotals(order: Order): Promise<Order> {
    const items = await this.itemRepo.findByOrderId(order.id)
    const totals = calculateOrderTotals({
      items,
      discountPercent:      order.discountPercent,
      discountFixed:        order.discountAmount,   // current fixed discount
      taxPercent:           order.taxPercent,
      serviceChargePercent: order.serviceChargePercent,
    })
    await this.orderRepo.updateTotals(order.id, totals)
    return (await this.orderRepo.findById(order.id))!
  }
}
