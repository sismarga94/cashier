// ============================================================
// Tests: Phase 7 — ReportingService
// ============================================================
import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { ReportingService } from '~/application/services/ReportingService'

// ── Helpers ───────────────────────────────────────────────────

function makeDb() {
  const db = new InMemoryAdapter()
  db['_isReady'] = true
  return db
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function iso(date: string, time = '10:00:00'): string {
  return `${date}T${time}.000Z`
}

function seedOrder(
  db: InMemoryAdapter,
  id: string,
  date: string,
  total: number,
  status = 'completed',
  storeId = 'store-1',
  cashierId = 'user-1',
) {
  db.seed('orders', {
    id,
    order_number: `TRX-${id}`,
    store_id:     storeId,
    cashier_id:   cashierId,
    order_date:   iso(date),
    grand_total:  total,
    order_status: status,
    payment_status: status === 'completed' ? 'paid' : 'unpaid',
    subtotal:     total,
    discount_amount: 0,
    tax_amount:   0,
    service_charge_amount: 0,
    created_at:   iso(date),
    updated_at:   iso(date),
  })
}

function seedPayment(
  db: InMemoryAdapter,
  id: string,
  orderId: string,
  method: string,
  amount: number,
  paidDate: string,
  storeId = 'store-1',
) {
  db.seed('payments', {
    id,
    order_id:       orderId,
    store_id:       storeId,
    payment_method: method,
    amount,
    payment_status: 'paid',
    paid_at:        iso(paidDate),
    created_at:     iso(paidDate),
    updated_at:     iso(paidDate),
    cashier_id:     'user-1',
    sync_status:    'pending',
  })
}

function seedProduct(
  db: InMemoryAdapter,
  id: string,
  stock: number,
  minimumStock: number,
  isActive = 1,
) {
  db.seed('products', {
    id,
    code:         `P${id}`,
    name:         `Product ${id}`,
    category_id:  'cat-1',
    stock,
    minimum_stock: minimumStock,
    is_active:    isActive,
    deleted_at:   null,
    selling_price: 10000,
    purchase_price: 8000,
    unit:         'pcs',
    created_at:   iso(today()),
    updated_at:   iso(today()),
    sync_status:  'pending',
  })
}

// ── Tests ─────────────────────────────────────────────────────

describe('ReportingService.getDashboardKpis', () => {
  let db: InMemoryAdapter
  let service: ReportingService

  beforeEach(() => {
    db = makeDb()
    service = new ReportingService(db)
  })

  it('returns zero KPIs when no data', async () => {
    const kpis = await service.getDashboardKpis()
    expect(kpis.todaySales).toBe(0)
    expect(kpis.todayOrders).toBe(0)
    expect(kpis.avgTransaction).toBe(0)
    expect(kpis.lowStockCount).toBe(0)
  })

  it('counts today completed orders and totals', async () => {
    const t = today()
    seedOrder(db, 'o1', t, 50000, 'completed')
    seedOrder(db, 'o2', t, 30000, 'completed')
    seedOrder(db, 'o3', t, 20000, 'cancelled')   // should not count

    const kpis = await service.getDashboardKpis()
    expect(kpis.todayOrders).toBe(2)
    expect(kpis.todaySales).toBe(80000)
    expect(kpis.avgTransaction).toBe(40000)
  })

  it('does not count yesterday orders as today', async () => {
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10)
    seedOrder(db, 'o1', yesterday, 100000, 'completed')

    const kpis = await service.getDashboardKpis()
    expect(kpis.todayOrders).toBe(0)
    expect(kpis.todaySales).toBe(0)
  })

  it('counts cash and QRIS payment totals separately', async () => {
    const t = today()
    seedOrder(db, 'o1', t, 50000, 'completed')
    seedOrder(db, 'o2', t, 30000, 'completed')
    seedPayment(db, 'p1', 'o1', 'cash', 50000, t)
    seedPayment(db, 'p2', 'o2', 'qris', 30000, t)

    const kpis = await service.getDashboardKpis()
    expect(kpis.cashTotal).toBe(50000)
    expect(kpis.qrisTotal).toBe(30000)
  })

  it('counts low stock products correctly', async () => {
    seedProduct(db, 'p1', 2, 5)   // low: stock(2) <= min(5)
    seedProduct(db, 'p2', 10, 5)  // ok: stock(10) > min(5)
    seedProduct(db, 'p3', 0, 3)   // out of stock: 0 <= 3
    seedProduct(db, 'p4', 5, 5)   // exactly at min: 5 <= 5

    const kpis = await service.getDashboardKpis()
    expect(kpis.lowStockCount).toBe(3)  // p1, p3, p4
  })

  it('excludes inactive products from low stock count', async () => {
    seedProduct(db, 'p1', 1, 5, 0)   // inactive — should not count
    seedProduct(db, 'p2', 1, 5, 1)   // active low stock

    const kpis = await service.getDashboardKpis()
    expect(kpis.lowStockCount).toBe(1)
  })
})

describe('ReportingService.getRecentTransactions', () => {
  let db: InMemoryAdapter
  let service: ReportingService

  beforeEach(() => {
    db = makeDb()
    service = new ReportingService(db)
    db.seed('users', { id: 'user-1', fullname: 'Admin', username: 'admin', role_id: 'r1', status: 'active', password_hash: 'x', email: 'a@b.com', created_at: '', updated_at: '' })
  })

  it('returns empty list when no orders', async () => {
    const tx = await service.getRecentTransactions()
    expect(tx).toHaveLength(0)
  })

  it('returns recent transactions excluding drafts', async () => {
    const t = today()
    seedOrder(db, 'o1', t, 50000, 'completed')
    seedOrder(db, 'o2', t, 30000, 'cancelled')
    seedOrder(db, 'o3', t, 10000, 'draft')      // draft — should be excluded

    const tx = await service.getRecentTransactions(10)
    expect(tx.length).toBe(2)
    expect(tx.map(t => t.orderStatus)).not.toContain('draft')
  })

  it('respects the limit parameter', async () => {
    const t = today()
    for (let i = 1; i <= 15; i++) {
      seedOrder(db, `o${i}`, t, i * 1000, 'completed')
    }

    const tx = await service.getRecentTransactions(5)
    expect(tx.length).toBe(5)
  })

  it('includes grand total and order number', async () => {
    const t = today()
    seedOrder(db, 'o1', t, 75000, 'completed')

    const tx = await service.getRecentTransactions(1)
    expect(tx[0]!.grandTotal).toBe(75000)
    expect(tx[0]!.orderNumber).toBe('TRX-o1')
  })
})

describe('ReportingService.getLowStockItems', () => {
  let db: InMemoryAdapter
  let service: ReportingService

  beforeEach(() => {
    db = makeDb()
    service = new ReportingService(db)
    db.seed('product_categories', { id: 'cat-1', name: 'Food', is_active: 1, created_at: '', updated_at: '' })
  })

  it('returns only active products at or below minimum stock', async () => {
    seedProduct(db, 'p1', 2, 5)    // low
    seedProduct(db, 'p2', 10, 5)   // ok
    seedProduct(db, 'p3', 5, 5)    // exactly at min
    seedProduct(db, 'p4', 1, 5, 0) // inactive

    const items = await service.getLowStockItems(10)
    expect(items.length).toBe(2)
    expect(items.map(i => i.id)).toContain('p1')
    expect(items.map(i => i.id)).toContain('p3')
  })

  it('includes stock and minimum stock values', async () => {
    seedProduct(db, 'p1', 3, 10)
    const items = await service.getLowStockItems(1)
    expect(items[0]!.stock).toBe(3)
    expect(items[0]!.minimumStock).toBe(10)
  })

  it('respects limit parameter', async () => {
    for (let i = 1; i <= 10; i++) seedProduct(db, `p${i}`, 0, 5)
    const items = await service.getLowStockItems(3)
    expect(items.length).toBe(3)
  })
})

describe('ReportingService.getDailySales', () => {
  let db: InMemoryAdapter
  let service: ReportingService

  beforeEach(() => {
    db = makeDb()
    service = new ReportingService(db)
  })

  it('returns 7 entries for last 7 days', async () => {
    const days = await service.getDailySales(7)
    expect(days.length).toBe(7)
  })

  it('fills missing days with zero totals', async () => {
    // Only seed one order on today
    const t = today()
    seedOrder(db, 'o1', t, 50000, 'completed')

    const days = await service.getDailySales(7)
    expect(days.length).toBe(7)

    const todayEntry = days.find(d => d.date === t)
    expect(todayEntry).toBeDefined()
    expect(todayEntry!.grandTotal).toBe(50000)

    const otherDays = days.filter(d => d.date !== t)
    for (const d of otherDays) {
      expect(d.grandTotal).toBe(0)
      expect(d.orderCount).toBe(0)
    }
  })

  it('only counts completed orders', async () => {
    const t = today()
    seedOrder(db, 'o1', t, 50000, 'completed')
    seedOrder(db, 'o2', t, 30000, 'cancelled')
    seedOrder(db, 'o3', t, 20000, 'draft')

    const days = await service.getDailySales(1)
    const entry = days[0]!
    expect(entry.grandTotal).toBe(50000)
    expect(entry.orderCount).toBe(1)
  })

  it('calculates average transaction correctly', async () => {
    const t = today()
    seedOrder(db, 'o1', t, 60000, 'completed')
    seedOrder(db, 'o2', t, 40000, 'completed')

    const days = await service.getDailySales(1)
    expect(days[0]!.avgTransaction).toBe(50000)  // (60000+40000)/2
  })

  it('returns N entries for N days', async () => {
    const days14 = await service.getDailySales(14)
    expect(days14.length).toBe(14)

    const days30 = await service.getDailySales(30)
    expect(days30.length).toBe(30)
  })
})

describe('ReportingService.getSalesReport', () => {
  let db: InMemoryAdapter
  let service: ReportingService

  beforeEach(() => {
    db = makeDb()
    service = new ReportingService(db)
  })

  it('returns sales within date range', async () => {
    const t = today()
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10)
    const twoDaysAgo = new Date(Date.now() - 2 * 86400_000).toISOString().slice(0, 10)

    seedOrder(db, 'o1', t, 50000, 'completed')
    seedOrder(db, 'o2', yesterday, 30000, 'completed')
    seedOrder(db, 'o3', twoDaysAgo, 20000, 'completed')

    const report = await service.getSalesReport(yesterday, t)
    // Should include yesterday and today only
    const total = report.reduce((sum, d) => sum + d.grandTotal, 0)
    expect(total).toBe(80000)
  })

  it('returns empty array for date range with no orders', async () => {
    const report = await service.getSalesReport('2020-01-01', '2020-01-07')
    expect(report).toHaveLength(0)
  })
})
