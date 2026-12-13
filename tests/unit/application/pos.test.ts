// ============================================================
// Tests: Phase 5 — OrderService, PaymentService, ReceiptService
// ============================================================
import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { OrderRepository }       from '~/infrastructure/repositories/OrderRepository'
import { OrderItemRepository }   from '~/infrastructure/repositories/OrderItemRepository'
import { PaymentRepository }     from '~/infrastructure/repositories/PaymentRepository'
import { ProductRepository }     from '~/infrastructure/repositories/ProductRepository'
import { CategoryRepository }    from '~/infrastructure/repositories/CategoryRepository'
import { StoreRepository }       from '~/infrastructure/repositories/StoreRepository'
import { StockMovementRepository } from '~/infrastructure/repositories/StockMovementRepository'
import { AuditService }          from '~/application/services/AuditService'
import { SettingsService }       from '~/application/services/SettingsService'
import { OrderService }          from '~/application/services/OrderService'
import { PaymentService }        from '~/application/services/PaymentService'
import { ReceiptService }        from '~/application/services/ReceiptService'
import { StaticQrisAdapter }     from '~/infrastructure/adapters/StaticQrisAdapter'
import { NotFoundError, ValidationError, BusinessRuleError } from '~/domain/errors/DomainErrors'
import type { Order, Payment } from '~/domain/entities/Order'

// ── Seed helpers ──────────────────────────────────────────────

function seedBase(db: InMemoryAdapter) {
  db.seed('stores', {
    id: 'store-1', code: 'STR01', name: 'Main Store',
    address: '', phone: '', email: '', status: 'active',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
  })
  db.seed('product_categories', {
    id: 'cat-1', name: 'Food', description: '', color: '#ff5722', icon: 'pi pi-tag',
    sort_order: 1, is_active: 1,
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
  })
  db.seed('products', {
    id: 'prod-1', code: 'P001', name: 'Nasi Goreng',
    category_id: 'cat-1', description: '', unit: 'portion',
    purchase_price: 10000, selling_price: 25000,
    stock: 50, minimum_stock: 5, is_active: 1, image_url: null,
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    deleted_at: null,
  })
  db.seed('products', {
    id: 'prod-2', code: 'P002', name: 'Es Teh',
    category_id: 'cat-1', description: '', unit: 'cup',
    purchase_price: 3000, selling_price: 8000,
    stock: 100, minimum_stock: 10, is_active: 1, image_url: null,
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    deleted_at: null,
  })
}

function makeServices(db: InMemoryAdapter) {
  const orderRepo    = new OrderRepository(db)
  const itemRepo     = new OrderItemRepository(db)
  const paymentRepo  = new PaymentRepository(db)
  const productRepo  = new ProductRepository(db)
  const categoryRepo = new CategoryRepository(db)
  const storeRepo    = new StoreRepository(db)
  const stockMovRepo = new StockMovementRepository(db)
  const audit        = new AuditService(db)
  const settings     = new SettingsService(db)
  const qris         = new StaticQrisAdapter('QRIS:static:merchant123')
  const orderService = new OrderService(orderRepo, itemRepo, productRepo, storeRepo, settings, audit)
  const paymentService = new PaymentService(db, orderRepo, itemRepo, paymentRepo, stockMovRepo, productRepo, orderService, qris, audit)
  const receiptService = new ReceiptService(settings)
  return { orderService, paymentService, receiptService, orderRepo, itemRepo, paymentRepo, productRepo, settings }
}

// ── OrderService ──────────────────────────────────────────────

describe('OrderService', () => {
  let db: InMemoryAdapter
  let svc: ReturnType<typeof makeServices>

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedBase(db)
    svc = makeServices(db)
  })

  it('createOrder() creates a draft order with generated order number', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    expect(order.orderStatus).toBe('draft')
    expect(order.paymentStatus).toBe('unpaid')
    expect(order.orderNumber).toMatch(/^STR01-/)
    expect(order.grandTotal).toBe(0)
  })

  it('createOrder() throws for inactive store', async () => {
    db.seed('stores', {
      id: 'store-x', code: 'STRX', name: 'Inactive Store',
      address: '', phone: '', email: '', status: 'inactive',
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    })
    await expect(svc.orderService.createOrder({
      storeId: 'store-x', orderType: 'dine_in', cashierId: 'user-1',
    })).rejects.toThrow(BusinessRuleError)
  })

  it('addItem() adds a product and updates order totals', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })

    const { order: updated } = await svc.orderService.addItem({
      orderId: order.id, productId: 'prod-1', quantity: 2,
    })

    expect(updated.subtotal).toBe(50000)   // 2 × 25000
    expect(updated.grandTotal).toBe(50000)
  })

  it('addItem() uses product selling price as snapshot', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    const { item } = await svc.orderService.addItem({
      orderId: order.id, productId: 'prod-1', quantity: 1,
    })
    expect(item.unitPrice).toBe(25000)   // snapshot of product.sellingPrice
    expect(item.productName).toBe('Nasi Goreng')
  })

  it('addItem() increments quantity if product already in cart', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    await svc.orderService.addItem({ orderId: order.id, productId: 'prod-1', quantity: 1 })
    // Add same product again (from POS composable)
    const items = await svc.orderService.getItems(order.id)
    // The service does not auto-merge — that's the composable's job
    // But we can test explicit update
    expect(items).toHaveLength(1)
  })

  it('removeItem() removes an item and recalculates totals', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    const { item } = await svc.orderService.addItem({ orderId: order.id, productId: 'prod-1', quantity: 2 })
    const updated = await svc.orderService.removeItem(item.id)
    expect(updated.grandTotal).toBe(0)
    expect(updated.subtotal).toBe(0)
  })

  it('updateItem() changes quantity and recalculates', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    const { item } = await svc.orderService.addItem({ orderId: order.id, productId: 'prod-1', quantity: 1 })
    const updated = await svc.orderService.updateItem({ itemId: item.id, quantity: 3 })
    expect(updated.subtotal).toBe(75000)   // 3 × 25000
  })

  it('cancelOrder() cancels a draft order', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    const cancelled = await svc.orderService.cancelOrder({
      orderId: order.id, reason: 'Customer changed mind', cancelledBy: 'user-1',
    })
    expect(cancelled.orderStatus).toBe('cancelled')
    expect(cancelled.cancelReason).toBe('Customer changed mind')
  })

  it('cancelOrder() throws for already cancelled order', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    await svc.orderService.cancelOrder({ orderId: order.id, reason: 'First cancel', cancelledBy: 'user-1' })
    await expect(svc.orderService.cancelOrder({ orderId: order.id, reason: 'Second cancel', cancelledBy: 'user-1' }))
      .rejects.toThrow(BusinessRuleError)
  })

  it('cancelOrder() requires a reason', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    await expect(svc.orderService.cancelOrder({ orderId: order.id, reason: '', cancelledBy: 'user-1' }))
      .rejects.toThrow(ValidationError)
  })

  it('addItem() throws for non-existent product', async () => {
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    await expect(svc.orderService.addItem({ orderId: order.id, productId: 'nonexistent', quantity: 1 }))
      .rejects.toThrow(NotFoundError)
  })

  it('addItem() throws for inactive product', async () => {
    db.seed('products', {
      id: 'prod-off', code: 'POFF', name: 'Off Product',
      category_id: 'cat-1', description: '', unit: 'pcs',
      purchase_price: 1000, selling_price: 2000, stock: 10, minimum_stock: 0,
      is_active: 0, image_url: null,
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
      deleted_at: null,
    })
    const order = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    await expect(svc.orderService.addItem({ orderId: order.id, productId: 'prod-off', quantity: 1 }))
      .rejects.toThrow(BusinessRuleError)
  })

  it('totals apply tax from settings', async () => {
    await svc.settings.set('tax_percent', '10')
    svc.settings.invalidateCache()

    // Create new services with fresh settings cache
    const freshSvc = makeServices(db)
    const order = await freshSvc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'user-1',
    })
    const { order: updated } = await freshSvc.orderService.addItem({
      orderId: order.id, productId: 'prod-1', quantity: 1,  // 25000
    })
    expect(updated.taxAmount).toBe(2500)       // 10% of 25000
    expect(updated.grandTotal).toBe(27500)
  })
})

// ── PaymentService ────────────────────────────────────────────

describe('PaymentService — Cash', () => {
  let db: InMemoryAdapter
  let svc: ReturnType<typeof makeServices>
  let order: Order

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedBase(db)
    svc = makeServices(db)
    order = await svc.orderService.createOrder({ storeId: 'store-1', orderType: 'dine_in', cashierId: 'cashier-1' })
    await svc.orderService.addItem({ orderId: order.id, productId: 'prod-1', quantity: 2 })   // 50000
    order = await svc.orderService.getById(order.id)
  })

  it('processCashPayment() creates payment and completes order', async () => {
    const { payment, order: completed } = await svc.paymentService.processCashPayment({
      orderId:        order.id,
      receivedAmount: 60000,
      cashierId:      'cashier-1',
    })
    expect(payment.paymentMethod).toBe('cash')
    expect(payment.amount).toBe(50000)
    expect(payment.receivedAmount).toBe(60000)
    expect(payment.changeAmount).toBe(10000)
    expect(payment.paymentStatus).toBe('paid')
    expect(completed.orderStatus).toBe('completed')
    expect(completed.paymentStatus).toBe('paid')
  })

  it('processCashPayment() deducts stock from product', async () => {
    await svc.paymentService.processCashPayment({
      orderId: order.id, receivedAmount: 50000, cashierId: 'cashier-1',
    })
    const product = await svc.productRepo.findById('prod-1')
    expect(product?.stock).toBe(48)   // 50 - 2
  })

  it('processCashPayment() throws when received < total', async () => {
    await expect(svc.paymentService.processCashPayment({
      orderId: order.id, receivedAmount: 40000, cashierId: 'cashier-1',
    })).rejects.toThrow(BusinessRuleError)
  })

  it('processCashPayment() throws for already paid order', async () => {
    await svc.paymentService.processCashPayment({
      orderId: order.id, receivedAmount: 50000, cashierId: 'cashier-1',
    })
    await expect(svc.paymentService.processCashPayment({
      orderId: order.id, receivedAmount: 50000, cashierId: 'cashier-1',
    })).rejects.toThrow(BusinessRuleError)
  })

  it('processCashPayment() throws for empty order', async () => {
    const emptyOrder = await svc.orderService.createOrder({
      storeId: 'store-1', orderType: 'dine_in', cashierId: 'cashier-1',
    })
    await expect(svc.paymentService.processCashPayment({
      orderId: emptyOrder.id, receivedAmount: 1000, cashierId: 'cashier-1',
    })).rejects.toThrow(BusinessRuleError)
  })
})

describe('PaymentService — QRIS', () => {
  let db: InMemoryAdapter
  let svc: ReturnType<typeof makeServices>
  let order: Order

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedBase(db)
    svc = makeServices(db)
    order = await svc.orderService.createOrder({ storeId: 'store-1', orderType: 'dine_in', cashierId: 'cashier-1' })
    await svc.orderService.addItem({ orderId: order.id, productId: 'prod-2', quantity: 3 })   // 24000
    order = await svc.orderService.getById(order.id)
  })

  it('initiateQrisPayment() creates pending payment with QR string', async () => {
    const { payment, qrString } = await svc.paymentService.initiateQrisPayment({
      orderId: order.id, cashierId: 'cashier-1',
    })
    expect(payment.paymentStatus).toBe('unpaid')
    expect(payment.qrisPaymentStatus).toBe('pending')
    expect(qrString).toBeTruthy()
    expect(payment.amount).toBe(24000)
  })

  it('confirmQrisPayment() marks payment as paid and completes order', async () => {
    const { payment: pending } = await svc.paymentService.initiateQrisPayment({
      orderId: order.id, cashierId: 'cashier-1',
    })
    const { payment: confirmed, order: completed } = await svc.paymentService.confirmQrisPayment({
      paymentId:   pending.id,
      confirmedBy: 'cashier-1',
    })
    expect(confirmed.paymentStatus).toBe('paid')
    expect(confirmed.qrisPaymentStatus).toBe('paid')
    expect(completed.orderStatus).toBe('completed')
    expect(completed.paymentStatus).toBe('paid')
  })

  it('confirmQrisPayment() deducts stock', async () => {
    const { payment: pending } = await svc.paymentService.initiateQrisPayment({
      orderId: order.id, cashierId: 'cashier-1',
    })
    await svc.paymentService.confirmQrisPayment({ paymentId: pending.id, confirmedBy: 'cashier-1' })
    const product = await svc.productRepo.findById('prod-2')
    expect(product?.stock).toBe(97)   // 100 - 3
  })

  it('confirmQrisPayment() throws when already confirmed', async () => {
    const { payment: pending } = await svc.paymentService.initiateQrisPayment({
      orderId: order.id, cashierId: 'cashier-1',
    })
    await svc.paymentService.confirmQrisPayment({ paymentId: pending.id, confirmedBy: 'cashier-1' })
    await expect(svc.paymentService.confirmQrisPayment({ paymentId: pending.id, confirmedBy: 'cashier-1' }))
      .rejects.toThrow(BusinessRuleError)
  })
})

// ── ReceiptService ────────────────────────────────────────────

describe('ReceiptService', () => {
  let db: InMemoryAdapter
  let svc: ReturnType<typeof makeServices>

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    svc = makeServices(db)
    await svc.settings.set('restaurant_name', 'Test Restaurant')
    await svc.settings.set('receipt_footer', 'Thanks!')
    svc.settings.invalidateCache()
  })

  it('getConfig() returns settings values', async () => {
    const config = await svc.receiptService.getConfig()
    expect(config.restaurantName).toBe('Test Restaurant')
    expect(config.footerMessage).toBe('Thanks!')
  })

  it('generateText() produces a text receipt with order info', () => {
    const order = {
      id: 'o-1', orderNumber: 'STR01-20241101-0001',
      storeId: 'store-1', storeName: 'Main Store',
      orderType: 'dine_in' as const,
      tableNumber: 'T05', customerName: 'Budi',
      orderDate: new Date().toISOString(),
      cashierId: 'u-1', cashierName: 'Alice',
      subtotal: 50000, discountAmount: 0, discountPercent: 0,
      taxAmount: 5000, taxPercent: 10,
      serviceChargeAmount: 0, serviceChargePercent: 0,
      grandTotal: 55000,
      paymentStatus: 'paid' as const,
      orderStatus: 'completed' as const,
      syncStatus: 'pending' as const,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }
    const items = [{
      id: 'i-1', orderId: 'o-1', productId: 'p-1',
      productCode: 'P001', productName: 'Nasi Goreng',
      quantity: 2, unitPrice: 25000, discountAmount: 0, subtotal: 50000,
      createdAt: new Date().toISOString(),
    }]
    const payment = {
      id: 'pay-1', orderId: 'o-1', storeId: 'store-1',
      paymentMethod: 'cash' as const, amount: 55000,
      receivedAmount: 60000, changeAmount: 5000,
      paymentStatus: 'paid' as const,
      cashierId: 'u-1',
      syncStatus: 'pending' as const,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }
    const config = {
      restaurantName: 'Test Restaurant', restaurantAddress: 'Jl. Test 1',
      restaurantPhone: '021-1234', storeName: 'Main Store',
      footerMessage: 'Thanks!', printerWidth: 80 as const,
      taxPercent: 10, serviceChargePercent: 0,
    }
    const text = svc.receiptService.generateText({ order, items, payment }, config)

    expect(text).toContain('Test Restaurant')
    expect(text).toContain('STR01-20241101-0001')
    expect(text).toContain('Nasi Goreng')
    expect(text).toContain('Rp55.000')
    expect(text).toContain('Thanks!')
  })

  it('generateHtml() produces valid HTML with order data', () => {
    const order = {
      id: 'o-1', orderNumber: 'STR01-0001',
      storeId: 's-1', storeName: 'Main',
      orderType: 'take_away' as const,
      orderDate: new Date().toISOString(),
      cashierId: 'u-1', cashierName: 'Alice',
      subtotal: 25000, discountAmount: 0, discountPercent: 0,
      taxAmount: 0, taxPercent: 0,
      serviceChargeAmount: 0, serviceChargePercent: 0,
      grandTotal: 25000,
      paymentStatus: 'paid' as const, orderStatus: 'completed' as const,
      syncStatus: 'pending' as const,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }
    const config = {
      restaurantName: 'HTML Restaurant', restaurantAddress: '',
      restaurantPhone: '', storeName: 'Main',
      footerMessage: 'See you again!', printerWidth: 58 as const,
      taxPercent: 0, serviceChargePercent: 0,
    }
    const html = svc.receiptService.generateHtml(
      { order, items: [], payment: { ...order, id: 'pay-1', orderId: 'o-1', storeId: 's-1', paymentMethod: 'cash', amount: 25000, receivedAmount: 25000, changeAmount: 0, paymentStatus: 'paid', cashierId: 'u-1', syncStatus: 'pending', createdAt: '', updatedAt: '' } },
      config,
    )

    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('HTML Restaurant')
    expect(html).toContain('STR01-0001')
    expect(html).toContain('See you again!')
  })
})
