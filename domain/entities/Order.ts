// ============================================================
// Domain Entities — Order & Payment
// ============================================================
import type { PaymentMethod } from '../interfaces/index'

export type OrderType = 'dine_in' | 'take_away'

export type OrderStatus =
  | 'draft'
  | 'pending'
  | 'processing'
  | 'completed'
  | 'cancelled'

export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded' | 'voided'

export interface Order {
  id: string
  orderNumber: string   // unique, human-readable, e.g. "TRX-20241101-0042"
  storeId: string
  storeName?: string    // joined
  orderType: OrderType
  tableNumber?: string
  customerName?: string
  orderDate: string     // ISO 8601
  cashierId: string
  cashierName?: string  // joined
  // --- Financials (all integer Rupiah) ---
  subtotal: number
  discountAmount: number
  discountPercent: number
  taxAmount: number
  taxPercent: number
  serviceChargeAmount: number
  serviceChargePercent: number
  grandTotal: number
  // --- Status ---
  paymentStatus: PaymentStatus
  orderStatus: OrderStatus
  cancelReason?: string
  notes?: string
  // --- Sync ---
  syncStatus: SyncStatus
  createdAt: string
  updatedAt: string
}

export interface OrderItem {
  id: string
  orderId: string
  productId: string
  productCode: string
  productName: string   // snapshot at time of order
  quantity: number
  unitPrice: number     // snapshot at time of order — integer Rupiah
  discountAmount: number
  subtotal: number      // quantity * unitPrice - discountAmount
  notes?: string
  createdAt: string
}

export type QrisPaymentStatus = 'pending' | 'paid' | 'expired' | 'cancelled' | 'failed'

export interface Payment {
  id: string
  orderId: string
  orderNumber?: string   // joined
  storeId: string
  paymentMethod: PaymentMethod
  amount: number         // integer Rupiah
  // --- Cash ---
  receivedAmount?: number
  changeAmount?: number
  // --- QRIS ---
  qrisReferenceNumber?: string
  qrisQrString?: string
  qrisQrImageBase64?: string
  qrisProviderName?: string
  qrisExpiresAt?: string
  qrisPaymentStatus?: QrisPaymentStatus
  // --- EDC ---
  edcTerminalId?: string
  edcTerminalName?: string
  edcCardType?: 'debit' | 'credit'
  edcApprovalCode?: string
  edcTraceNumber?: string
  edcBankName?: string
  // --- Transfer ---
  transferVirtualAccount?: string
  transferBankCode?: string
  transferBankName?: string
  transferExpiresAt?: string
  // --- Common external payment fields ---
  providerTransactionId?: string
  providerRawResponse?: string   // JSON string — stored for audit
  // --- Status ---
  paymentStatus: PaymentStatus
  paidAt?: string
  confirmedBy?: string
  cashierId: string
  cashierName?: string  // joined
  // --- Sync ---
  syncStatus: SyncStatus
  createdAt: string
  updatedAt: string
}

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict'

export interface SyncQueueItem {
  id: string
  entity: string
  entityId: string
  action: 'create' | 'update' | 'delete'
  payload: string   // JSON string
  idempotencyKey: string
  syncStatus: SyncStatus
  retryCount: number
  lastError?: string
  createdAt: string
  updatedAt: string
}

export interface SystemSetting {
  key: string
  value: string
  updatedAt: string
}
