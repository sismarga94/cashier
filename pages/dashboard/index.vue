<template>
  <div class="dashboard-page">
    <div class="page-header">
      <div>
        <h2 class="page-title">Dashboard</h2>
        <p class="page-subtitle">Welcome back, {{ authStore.currentUser?.fullname }} · {{ todayLabel }}</p>
      </div>
      <Button
        icon="pi pi-refresh"
        severity="secondary"
        size="small"
        :loading="loading"
        label="Refresh"
        @click="loadAll"
      />
    </div>

    <!-- KPI Cards -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-card__icon" style="background:#22c55e1a;color:#22c55e">
          <i class="pi pi-dollar" />
        </div>
        <div class="kpi-card__body">
          <p class="kpi-card__label">Today's Sales</p>
          <p class="kpi-card__value">{{ formatRupiah(kpis.todaySales) }}</p>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-card__icon" style="background:#4f6ef71a;color:#4f6ef7">
          <i class="pi pi-shopping-cart" />
        </div>
        <div class="kpi-card__body">
          <p class="kpi-card__label">Total Orders Today</p>
          <p class="kpi-card__value">{{ kpis.todayOrders }}</p>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-card__icon" style="background:#7c5cd81a;color:#7c5cd8">
          <i class="pi pi-chart-line" />
        </div>
        <div class="kpi-card__body">
          <p class="kpi-card__label">Avg Transaction</p>
          <p class="kpi-card__value">{{ formatRupiah(kpis.avgTransaction) }}</p>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-card__icon" style="background:#22c55e1a;color:#22c55e">
          <i class="pi pi-money-bill" />
        </div>
        <div class="kpi-card__body">
          <p class="kpi-card__label">Cash Today</p>
          <p class="kpi-card__value">{{ formatRupiah(kpis.cashTotal) }}</p>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-card__icon" style="background:#3b82f61a;color:#3b82f6">
          <i class="pi pi-qrcode" />
        </div>
        <div class="kpi-card__body">
          <p class="kpi-card__label">QRIS Today</p>
          <p class="kpi-card__value">{{ formatRupiah(kpis.qrisTotal) }}</p>
        </div>
      </div>
      <div class="kpi-card" :class="kpis.lowStockCount > 0 ? 'kpi-card--warn' : ''">
        <div class="kpi-card__icon" :style="kpis.lowStockCount > 0 ? 'background:#f59e0b1a;color:#f59e0b' : 'background:#22c55e1a;color:#22c55e'">
          <i :class="kpis.lowStockCount > 0 ? 'pi pi-exclamation-triangle' : 'pi pi-check-circle'" />
        </div>
        <div class="kpi-card__body">
          <p class="kpi-card__label">Low Stock Products</p>
          <p class="kpi-card__value">{{ kpis.lowStockCount }}</p>
        </div>
      </div>
    </div>

    <!-- Sales Chart + Low Stock -->
    <div class="dashboard-cols">
      <!-- 7-day sales chart -->
      <div class="dash-panel">
        <h3 class="dash-panel__title">Sales – Last 7 Days</h3>
        <div v-if="chartData.length === 0" class="chart-empty">
          <i class="pi pi-chart-bar" /> No completed orders in the last 7 days.
        </div>
        <div v-else class="chart-bars">
          <div
            v-for="day in chartData"
            :key="day.date"
            class="chart-bar-col"
          >
            <div class="chart-bar-wrap">
              <div
                class="chart-bar"
                :style="{ height: barHeight(day.grandTotal) + '%' }"
                :title="formatRupiah(day.grandTotal)"
              />
            </div>
            <span class="chart-bar-label">{{ shortDate(day.date) }}</span>
            <span class="chart-bar-amt">{{ compactRupiah(day.grandTotal) }}</span>
          </div>
        </div>
      </div>

      <!-- Low stock items -->
      <div class="dash-panel">
        <h3 class="dash-panel__title">
          Low Stock Alert
          <span v-if="lowStockItems.length > 0" class="badge badge--warn">{{ lowStockItems.length }}</span>
        </h3>
        <div v-if="lowStockItems.length === 0" class="chart-empty">
          <i class="pi pi-check-circle" /> All products are well-stocked.
        </div>
        <div v-else class="low-stock-list">
          <div
            v-for="item in lowStockItems"
            :key="item.id"
            class="low-stock-row"
          >
            <div class="low-stock-info">
              <span class="low-stock-name">{{ item.name }}</span>
              <span class="low-stock-code">{{ item.code }} · {{ item.categoryName }}</span>
            </div>
            <div class="low-stock-qty" :class="item.stock === 0 ? 'low-stock-qty--out' : 'low-stock-qty--low'">
              {{ item.stock }} / {{ item.minimumStock }}
            </div>
          </div>
        </div>
        <NuxtLink v-if="lowStockItems.length > 0" to="/inventory/stock" class="see-all">
          Manage stock →
        </NuxtLink>
      </div>
    </div>

    <!-- Recent Transactions -->
    <div class="dash-panel">
      <h3 class="dash-panel__title">Recent Transactions</h3>
      <div v-if="recentTx.length === 0" class="chart-empty">
        <i class="pi pi-inbox" /> No transactions yet.
      </div>
      <div v-else class="tx-table-wrap">
        <table class="tx-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Date</th>
              <th>Cashier</th>
              <th>Method</th>
              <th class="tx-right">Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tx in recentTx" :key="tx.id">
              <td class="tx-mono">{{ tx.orderNumber }}</td>
              <td>{{ formatDate(tx.orderDate) }}</td>
              <td>{{ tx.cashierName }}</td>
              <td>
                <span class="method-badge" :class="`method-badge--${tx.paymentMethod}`">
                  {{ tx.paymentMethod.toUpperCase() }}
                </span>
              </td>
              <td class="tx-right tx-amount">{{ formatRupiah(tx.grandTotal) }}</td>
              <td>
                <span class="status-pill" :class="`status-pill--${tx.orderStatus}`">
                  {{ tx.orderStatus }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <NuxtLink to="/orders" class="see-all">View all orders →</NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import Button from 'primevue/button'
import { useAuthStore } from '~/stores/authStore'
import { getServiceSync, TOKENS } from '~/infrastructure/container/ServiceContainer'
import type { ReportingService, DashboardKpis, RecentTransaction, LowStockItem, DailySalesSummary } from '~/application/services/ReportingService'

defineOptions({ name: 'DashboardPage' })
definePageMeta({ middleware: 'auth' })

const authStore = useAuthStore()
const loading = ref(false)

const kpis = ref<DashboardKpis>({
  todaySales: 0, todayOrders: 0, avgTransaction: 0,
  lowStockCount: 0, cashTotal: 0, qrisTotal: 0,
})
const recentTx      = ref<RecentTransaction[]>([])
const lowStockItems = ref<LowStockItem[]>([])
const chartData     = ref<DailySalesSummary[]>([])

const todayLabel = computed(() =>
  new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
)

async function loadAll() {
  loading.value = true
  try {
    const service = getServiceSync<ReportingService>(TOKENS.ReportService)
    const [k, tx, ls, chart] = await Promise.all([
      service.getDashboardKpis(),
      service.getRecentTransactions(10),
      service.getLowStockItems(8),
      service.getDailySales(7),
    ])
    kpis.value        = k
    recentTx.value    = tx
    lowStockItems.value = ls
    chartData.value   = chart
  } catch (err) {
    console.error('[Dashboard] Failed to load data:', err)
  } finally {
    loading.value = false
  }
}

// ── Formatting helpers ────────────────────────────────────────

function formatRupiah(n: number): string {
  return 'Rp ' + n.toLocaleString('id-ID')
}

function compactRupiah(n: number): string {
  if (n >= 1_000_000) return 'Rp ' + (n / 1_000_000).toFixed(1) + 'jt'
  if (n >= 1_000)     return 'Rp ' + (n / 1_000).toFixed(0) + 'rb'
  return 'Rp ' + n
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function shortDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
}

// ── Chart helpers ─────────────────────────────────────────────

const maxSales = computed(() => Math.max(...chartData.value.map(d => d.grandTotal), 1))

function barHeight(total: number): number {
  return Math.max(4, Math.round((total / maxSales.value) * 100))
}

onMounted(loadAll)
</script>

<style lang="scss" scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: $space-6;
  padding: $space-6;
  max-width: 1200px;
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: $space-4;
  flex-wrap: wrap;
}

.page-title {
  font-size: $text-2xl;
  font-weight: $font-bold;
  color: $color-text;
  margin: 0;
}

.page-subtitle {
  font-size: $text-sm;
  color: $color-text-secondary;
  margin: $space-1 0 0;
}

// KPI grid
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: $space-4;
}

.kpi-card {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  padding: $space-5;
  display: flex;
  align-items: center;
  gap: $space-4;
  box-shadow: $shadow-sm;

  &--warn { border-color: #f59e0b; }

  &__icon {
    width: 48px;
    height: 48px;
    border-radius: $radius-lg;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: $text-xl;
  }

  &__label {
    font-size: $text-sm;
    color: $color-text-secondary;
    margin: 0 0 $space-1;
  }

  &__value {
    font-size: $text-xl;
    font-weight: $font-bold;
    color: $color-text;
    font-variant-numeric: tabular-nums;
    margin: 0;
  }
}

// Two-column layout
.dashboard-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-6;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
}

.dash-panel {
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  padding: $space-5;
  box-shadow: $shadow-sm;

  &__title {
    font-size: $text-base;
    font-weight: $font-semibold;
    color: $color-text;
    margin: 0 0 $space-4;
    display: flex;
    align-items: center;
    gap: $space-2;
    padding-bottom: $space-3;
    border-bottom: 1px solid $color-border;
  }
}

.chart-empty {
  display: flex;
  align-items: center;
  gap: $space-2;
  color: $color-text-secondary;
  font-size: $text-sm;
  padding: $space-6 0;

  .pi { font-size: $text-lg; }
}

// Bar chart
.chart-bars {
  display: flex;
  align-items: flex-end;
  gap: $space-2;
  height: 160px;
  padding-top: $space-2;
}

.chart-bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  height: 100%;
}

.chart-bar-wrap {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
}

.chart-bar {
  width: 100%;
  background: $color-primary;
  border-radius: 4px 4px 0 0;
  min-height: 4px;
  transition: height $transition-base;
  cursor: default;

  &:hover { background: $color-primary-dark; }
}

.chart-bar-label {
  font-size: 10px;
  color: $color-text-secondary;
  white-space: nowrap;
}

.chart-bar-amt {
  font-size: 9px;
  color: $color-text-muted;
  white-space: nowrap;
}

// Low stock
.low-stock-list {
  display: flex;
  flex-direction: column;
  gap: $space-2;
}

.low-stock-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $space-2 $space-3;
  background: $color-bg;
  border-radius: $radius-sm;
  border: 1px solid $color-border;
}

.low-stock-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.low-stock-name {
  font-size: $text-sm;
  font-weight: $font-medium;
  color: $color-text;
}

.low-stock-code {
  font-size: 11px;
  color: $color-text-muted;
}

.low-stock-qty {
  font-size: $text-sm;
  font-weight: $font-bold;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: $radius-full;

  &--low { background: #fef3c7; color: #92400e; }
  &--out { background: #fee2e2; color: #991b1b; }
}

// Recent transactions table
.tx-table-wrap {
  overflow-x: auto;
}

.tx-table {
  width: 100%;
  border-collapse: collapse;
  font-size: $text-sm;

  th, td {
    padding: $space-2 $space-3;
    text-align: left;
    border-bottom: 1px solid $color-border;
  }

  th {
    font-weight: $font-semibold;
    color: $color-text-secondary;
    background: $color-bg;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  tbody tr:hover { background: $color-bg; }
}

.tx-right  { text-align: right; }
.tx-mono   { font-family: $font-mono; font-size: $text-xs; color: $color-text-secondary; }
.tx-amount { font-weight: $font-semibold; }

.method-badge {
  font-size: 10px;
  font-weight: $font-bold;
  padding: 2px 6px;
  border-radius: $radius-sm;
  text-transform: uppercase;

  &--cash   { background: #d1fae5; color: #065f46; }
  &--qris   { background: #dbeafe; color: #1e40af; }
  &--edc    { background: #ede9fe; color: #4c1d95; }
  &--transfer { background: #fef3c7; color: #92400e; }
  &--unpaid { background: #f3f4f6; color: #6b7280; }
}

.status-pill {
  font-size: 11px;
  font-weight: $font-medium;
  padding: 2px 8px;
  border-radius: $radius-full;

  &--completed  { background: #d1fae5; color: #065f46; }
  &--cancelled  { background: #fee2e2; color: #991b1b; }
  &--pending    { background: #fef3c7; color: #92400e; }
  &--processing { background: #dbeafe; color: #1e40af; }
  &--draft      { background: #f3f4f6; color: #6b7280; }
}

.badge {
  font-size: 11px;
  font-weight: $font-bold;
  padding: 1px 6px;
  border-radius: $radius-full;

  &--warn { background: #fef3c7; color: #92400e; }
}

.see-all {
  display: inline-block;
  margin-top: $space-3;
  font-size: $text-sm;
  color: $color-primary;
  text-decoration: none;

  &:hover { text-decoration: underline; }
}
</style>
