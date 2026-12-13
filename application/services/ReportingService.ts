// ============================================================
// ReportingService
// All reporting queries run entirely on the local SQLite / IndexedDB
// database. No remote server is required.
// Date filtering and aggregation that cannot rely on SQLite
// functions are done in TypeScript for cross-platform compatibility.
// ============================================================
import type { IDatabaseAdapter } from '~/domain/interfaces/index'

export interface DailySalesSummary {
  date: string          // YYYY-MM-DD
  orderCount: number
  grandTotal: number    // integer Rupiah
  cashTotal: number
  qrisTotal: number
  otherTotal: number
  avgTransaction: number
}

export interface DashboardKpis {
  todaySales: number      // integer Rupiah
  todayOrders: number
  avgTransaction: number  // integer Rupiah
  lowStockCount: number
  cashTotal: number
  qrisTotal: number
}

export interface RecentTransaction {
  id: string
  orderNumber: string
  orderDate: string
  cashierName: string
  grandTotal: number
  paymentMethod: string
  paymentStatus: string
  orderStatus: string
}

export interface LowStockItem {
  id: string
  code: string
  name: string
  stock: number
  minimumStock: number
  categoryName: string
}

export class ReportingService {
  constructor(private readonly db: IDatabaseAdapter) {}

  // ── Dashboard KPIs ───────────────────────────────────────────

  async getDashboardKpis(storeId?: string): Promise<DashboardKpis> {
    const today = new Date().toISOString().slice(0, 10)

    // Fetch all completed orders (filtered in TypeScript for cross-platform date support)
    const allOrders = await this.db.query<Record<string, unknown>>(
      storeId
        ? `SELECT id, order_date, grand_total, order_status FROM orders WHERE order_status = 'completed' AND store_id = ?`
        : `SELECT id, order_date, grand_total, order_status FROM orders WHERE order_status = 'completed'`,
      storeId ? [storeId] : [],
    )

    // Filter to today using TypeScript
    const todayOrders = allOrders.filter(o => {
      const d = String(o['order_date'] ?? '').slice(0, 10)
      return d === today
    })

    const todaySales   = todayOrders.reduce((s, o) => s + Number(o['grand_total']), 0)
    const todayOrderCount = todayOrders.length
    const avgTransaction  = todayOrderCount > 0 ? Math.round(todaySales / todayOrderCount) : 0

    // Today's payments by method
    const allPayments = await this.db.query<Record<string, unknown>>(
      storeId
        ? `SELECT payment_method, amount, paid_at, payment_status FROM payments WHERE payment_status = 'paid' AND store_id = ?`
        : `SELECT payment_method, amount, paid_at, payment_status FROM payments WHERE payment_status = 'paid'`,
      storeId ? [storeId] : [],
    )

    let cashTotal = 0
    let qrisTotal = 0
    for (const p of allPayments) {
      const paidDate = String(p['paid_at'] ?? '').slice(0, 10)
      if (paidDate !== today) continue
      const amt = Number(p['amount'])
      if (p['payment_method'] === 'cash')       cashTotal += amt
      else if (p['payment_method'] === 'qris')  qrisTotal += amt
    }

    // Low stock count (TypeScript filter for cross-platform compatibility)
    const products = await this.db.query<Record<string, unknown>>(
      `SELECT stock, minimum_stock, is_active, deleted_at FROM products`,
    )
    const lowStockCount = products.filter(p =>
      Number(p['is_active']) === 1 &&
      (p['deleted_at'] === null || p['deleted_at'] === undefined) &&
      Number(p['stock']) <= Number(p['minimum_stock']),
    ).length

    return { todaySales, todayOrders: todayOrderCount, avgTransaction, lowStockCount, cashTotal, qrisTotal }
  }

  // ── Recent Transactions ──────────────────────────────────────

  async getRecentTransactions(limit = 10, storeId?: string): Promise<RecentTransaction[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      storeId
        ? `SELECT o.id, o.order_number, o.order_date, o.grand_total, o.payment_status, o.order_status, o.cashier_id FROM orders o WHERE o.order_status != 'draft' AND o.store_id = ?`
        : `SELECT o.id, o.order_number, o.order_date, o.grand_total, o.payment_status, o.order_status, o.cashier_id FROM orders o WHERE o.order_status != 'draft'`,
      storeId ? [storeId] : [],
    )

    // Sort by date descending and limit in TypeScript
    const sorted = rows
      .sort((a, b) => String(b['order_date']).localeCompare(String(a['order_date'])))
      .slice(0, limit)

    // Fetch user names for cashier join
    const userIds = [...new Set(sorted.map(r => String(r['cashier_id'] ?? '')))]
    const userMap = new Map<string, string>()
    if (userIds.length > 0) {
      const users = await this.db.query<Record<string, unknown>>(`SELECT id, fullname FROM users`)
      for (const u of users) userMap.set(String(u['id']), String(u['fullname'] ?? ''))
    }

    // Fetch paid payment methods
    const orderIds = sorted.map(r => r['id'] as string)
    const paymentMap = new Map<string, string>()
    if (orderIds.length > 0) {
      const payments = await this.db.query<Record<string, unknown>>(
        `SELECT order_id, payment_method FROM payments WHERE payment_status = 'paid'`,
      )
      for (const p of payments) {
        if (orderIds.includes(p['order_id'] as string)) {
          paymentMap.set(String(p['order_id']), String(p['payment_method']))
        }
      }
    }

    return sorted.map(r => ({
      id:            r['id'] as string,
      orderNumber:   r['order_number'] as string,
      orderDate:     r['order_date'] as string,
      cashierName:   userMap.get(String(r['cashier_id'])) ?? 'Unknown',
      grandTotal:    Number(r['grand_total']),
      paymentMethod: paymentMap.get(r['id'] as string) ?? 'unpaid',
      paymentStatus: r['payment_status'] as string,
      orderStatus:   r['order_status'] as string,
    }))
  }

  // ── Low Stock Items ───────────────────────────────────────────

  async getLowStockItems(limit = 10): Promise<LowStockItem[]> {
    const products = await this.db.query<Record<string, unknown>>(
      `SELECT p.id, p.code, p.name, p.stock, p.minimum_stock, p.category_id, p.is_active, p.deleted_at FROM products p`,
    )

    // Filter low stock in TypeScript
    const lowStock = products
      .filter(p =>
        Number(p['is_active']) === 1 &&
        (p['deleted_at'] === null || p['deleted_at'] === undefined) &&
        Number(p['stock']) <= Number(p['minimum_stock']),
      )
      // Sort: furthest below minimum first
      .sort((a, b) =>
        (Number(a['stock']) - Number(a['minimum_stock'])) -
        (Number(b['stock']) - Number(b['minimum_stock'])),
      )
      .slice(0, limit)

    // Fetch category names
    const categories = await this.db.query<Record<string, unknown>>(`SELECT id, name FROM product_categories`)
    const catMap = new Map<string, string>()
    for (const c of categories) catMap.set(String(c['id']), String(c['name'] ?? 'Uncategorized'))

    return lowStock.map(p => ({
      id:           p['id'] as string,
      code:         p['code'] as string,
      name:         p['name'] as string,
      stock:        Number(p['stock']),
      minimumStock: Number(p['minimum_stock']),
      categoryName: catMap.get(String(p['category_id'])) ?? 'Uncategorized',
    }))
  }

  // ── Sales Chart (last N days) ────────────────────────────────

  async getDailySales(days = 7, storeId?: string): Promise<DailySalesSummary[]> {
    // Build date range
    const dates: string[] = []
    for (let i = days - 1; i >= 0; i--) {
      dates.push(new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10))
    }

    // Fetch all completed orders within the range
    const orders = await this.db.query<Record<string, unknown>>(
      storeId
        ? `SELECT order_date, grand_total, order_status FROM orders WHERE order_status = 'completed' AND store_id = ?`
        : `SELECT order_date, grand_total, order_status FROM orders WHERE order_status = 'completed'`,
      storeId ? [storeId] : [],
    )

    // Aggregate per day in TypeScript
    const dayMap = new Map<string, { orderCount: number; grandTotal: number }>()
    for (const date of dates) dayMap.set(date, { orderCount: 0, grandTotal: 0 })

    for (const o of orders) {
      const day = String(o['order_date'] ?? '').slice(0, 10)
      if (dayMap.has(day)) {
        const entry = dayMap.get(day)!
        entry.orderCount++
        entry.grandTotal += Number(o['grand_total'])
      }
    }

    return dates.map(date => {
      const r = dayMap.get(date)!
      const avg = r.orderCount > 0 ? Math.round(r.grandTotal / r.orderCount) : 0
      return { date, orderCount: r.orderCount, grandTotal: r.grandTotal, cashTotal: 0, qrisTotal: 0, otherTotal: 0, avgTransaction: avg }
    })
  }

  // ── Sales Report (date range) ────────────────────────────────

  async getSalesReport(from: string, to: string, storeId?: string): Promise<DailySalesSummary[]> {
    const orders = await this.db.query<Record<string, unknown>>(
      storeId
        ? `SELECT order_date, grand_total FROM orders WHERE order_status = 'completed' AND store_id = ?`
        : `SELECT order_date, grand_total FROM orders WHERE order_status = 'completed'`,
      storeId ? [storeId] : [],
    )

    const dayMap = new Map<string, { orderCount: number; grandTotal: number }>()
    for (const o of orders) {
      const day = String(o['order_date'] ?? '').slice(0, 10)
      if (day >= from && day <= to) {
        if (!dayMap.has(day)) dayMap.set(day, { orderCount: 0, grandTotal: 0 })
        const entry = dayMap.get(day)!
        entry.orderCount++
        entry.grandTotal += Number(o['grand_total'])
      }
    }

    return Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, r]) => ({
        date,
        orderCount:     r.orderCount,
        grandTotal:     r.grandTotal,
        cashTotal:      0,
        qrisTotal:      0,
        otherTotal:     0,
        avgTransaction: r.orderCount > 0 ? Math.round(r.grandTotal / r.orderCount) : 0,
      }))
  }
}
