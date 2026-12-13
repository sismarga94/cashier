// ============================================================
// Domain Interfaces — Ports (framework-agnostic contracts)
// ============================================================

// --- Database Adapter Port ---
export interface IQueryResult<T> {
  rows: T[]
  rowsAffected: number
  insertId?: string | number
}

export interface ITransaction {
  execute(sql: string, params?: unknown[]): Promise<void>
  query<T>(sql: string, params?: unknown[]): Promise<T[]>
}

export interface IDatabaseAdapter {
  readonly isReady: boolean
  initialize(): Promise<void>
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>
  execute(sql: string, params?: unknown[]): Promise<IQueryResult<unknown>>
  transaction(fn: (tx: ITransaction) => Promise<void>): Promise<void>
  close(): Promise<void>
  getVersion(): Promise<number>
  setVersion(version: number): Promise<void>
}

// --- Repository Base Port ---
export interface IRepository<T, ID = string> {
  findById(id: ID): Promise<T | null>
  findAll(): Promise<T[]>
  save(entity: T): Promise<T>
  update(entity: T): Promise<T>
  delete(id: ID): Promise<void>
  exists(id: ID): Promise<boolean>
}

// --- Pagination ---
export interface PaginationParams {
  page: number
  limit: number
  search?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// --- Audit Port ---
export interface IAuditService {
  log(params: AuditLogParams): Promise<void>
}

export interface AuditLogParams {
  userId?: string
  userName?: string
  entity: string
  action: AuditAction
  description: string
  entityId?: string
  beforeValue?: unknown
  afterValue?: unknown
  source?: string
}

export type AuditAction =
  | 'LOGIN'
  | 'LOGOUT'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'VIEW'
  | 'PAYMENT'
  | 'STOCK_ADJUSTMENT'
  | 'SYNC'
  | 'CONFIG_CHANGE'
  | 'FORCE_LOGOUT'
  | 'PASSWORD_CHANGE'

// --- Session Port ---
export interface ISessionService {
  getCurrentUser(): Promise<SessionUser | null>
  hasPermission(menuCode: string, action: PermissionAction): Promise<boolean>
  invalidate(): Promise<void>
}

export interface SessionUser {
  userId: string
  username: string
  fullname: string
  roleId: string
  roleName: string
  sessionId: string
  storeId?: string
  storeName?: string
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'configure'

// --- Printer Port ---
export interface IPrinterAdapter {
  isAvailable(): Promise<boolean>
  print(content: PrintContent): Promise<PrintResult>
  getConnectedPrinters(): Promise<PrinterInfo[]>
  connect(printerId: string): Promise<void>
}

export interface PrintContent {
  type: 'receipt' | 'report' | 'raw'
  data: string
  printerWidth?: 58 | 80
}

export interface PrintResult {
  success: boolean
  error?: string
}

export interface PrinterInfo {
  id: string
  name: string
  connectionType: 'bluetooth' | 'usb' | 'network'
}

// --- Network Port ---
export interface INetworkAdapter {
  isConnected(): Promise<boolean>
  onConnectionChange(callback: (connected: boolean) => void): () => void
}

// --- Sync Port ---
export interface ISyncAdapter {
  uploadBatch(records: SyncRecord[]): Promise<SyncBatchResult>
  downloadUpdates(since: string): Promise<SyncDownloadResult>
  testConnection(): Promise<boolean>
}

export interface SyncRecord {
  id: string
  entity: string
  action: 'create' | 'update' | 'delete'
  payload: unknown
  timestamp: string
  idempotencyKey: string
}

export interface SyncBatchResult {
  success: boolean
  processed: number
  failed: number
  errors: Array<{ id: string; error: string }>
}

export interface SyncDownloadResult {
  records: SyncRecord[]
  serverTime: string
}

// ============================================================
// Payment Gateway Ports
// Each external payment method is an independent adapter so
// new providers (GoPay, OVO, ShopeePay, bank debit) can be
// plugged in without touching business logic.
// ============================================================

// --- Shared payment types ---
export type PaymentMethod = 'cash' | 'qris' | 'edc_debit' | 'edc_credit' | 'transfer'

export interface ExternalPaymentRequest {
  /** Unique order/transaction reference on our side */
  referenceNumber: string
  /** Amount in integer Rupiah — no floating point */
  amount: number
  /** ISO 8601 — when this payment request was created */
  requestedAt: string
  /** Optional label shown to customer / on receipt */
  description?: string
}

export interface ExternalPaymentResult {
  success: boolean
  /** Provider-issued transaction ID — stored for audit */
  providerTransactionId?: string
  /** Provider-issued approval/auth code (EDC batch settlement) */
  approvalCode?: string
  /** Provider-issued reference trace number */
  traceNumber?: string
  /** Exact amount confirmed by the provider (may differ on tips) */
  confirmedAmount?: number
  /** ISO 8601 timestamp from the provider */
  paidAt?: string
  /** Error code from the provider if success = false */
  errorCode?: string
  errorMessage?: string
  /** Raw provider response — stored as JSON string for audit */
  rawResponse?: string
}

// --- QRIS Payment Adapter Port ---
// Supports both Static QRIS (manual confirmation) and
// Dynamic QRIS (automatic callback from a payment provider).
export interface IQrisPaymentAdapter {
  /** Human-readable provider name, e.g. "QRIS Static", "Midtrans QRIS" */
  readonly providerName: string

  /**
   * Generate a QR code payload.
   * Static QRIS: returns the merchant's fixed QRIS string.
   * Dynamic QRIS: calls the provider API and returns a one-time QR.
   */
  generateQrCode(request: ExternalPaymentRequest): Promise<QrisQrCodeResult>

  /**
   * Check payment status.
   * Static: always returns `pending` — cashier must manually confirm.
   * Dynamic: polls / queries the provider for real confirmation.
   */
  checkPaymentStatus(referenceNumber: string): Promise<QrisPaymentStatus>

  /**
   * Manually confirm a QRIS payment (static / override flow).
   * Implementations that support automatic confirmation may throw
   * BusinessRuleError if manual confirmation is not applicable.
   */
  confirmManually(referenceNumber: string, confirmedBy: string): Promise<ExternalPaymentResult>

  /**
   * Expire / cancel a pending QRIS request.
   */
  cancelRequest(referenceNumber: string): Promise<void>
}

export interface QrisQrCodeResult {
  /** The raw QRIS string to be rendered as QR image */
  qrString: string
  /** Pre-rendered base64 image (optional — provider may supply it) */
  qrImageBase64?: string
  /** When this QR code expires — null for static QRIS */
  expiresAt: string | null
  /** Whether this is a static (reusable) or dynamic (one-time) QR */
  isDynamic: boolean
}

export type QrisPaymentStatus =
  | 'pending'    // Waiting for customer to scan / pay
  | 'paid'       // Provider confirmed payment received
  | 'expired'    // QR code or payment window expired
  | 'cancelled'  // Explicitly cancelled
  | 'failed'     // Provider-side failure

// --- EDC Payment Adapter Port ---
// EDC machines connect via Bluetooth or USB serial (Android).
// Each EDC brand/middleware (Verifone, Ingenico, proprietary SDK)
// implements this interface through its own infrastructure adapter.
export interface IEdcPaymentAdapter {
  /** Human-readable terminal label, e.g. "BCA EDC Bluetooth" */
  readonly terminalName: string

  /** Whether the terminal is physically connected and ready */
  isConnected(): Promise<boolean>

  /**
   * Discover and list paired/available EDC terminals.
   * On Android, this uses Bluetooth or USB device enumeration.
   */
  discoverTerminals(): Promise<EdcTerminalInfo[]>

  /** Connect to a specific terminal by its device ID */
  connect(terminalId: string): Promise<void>

  /** Disconnect gracefully */
  disconnect(): Promise<void>

  /**
   * Initiate a purchase transaction on the EDC terminal.
   * The terminal handles card insertion, PIN entry, and
   * communicates with the acquiring bank — our app waits for
   * the final result.
   */
  purchase(request: EdcTransactionRequest): Promise<ExternalPaymentResult>

  /**
   * Void / reverse a completed transaction.
   * Requires the original approval code and trace number.
   */
  voidTransaction(params: EdcVoidRequest): Promise<ExternalPaymentResult>

  /**
   * Request a settlement / batch close on the terminal.
   * Typically done at end-of-day.
   */
  settlement(): Promise<EdcSettlementResult>

  /**
   * Print a duplicate receipt on the EDC terminal's built-in printer.
   * Optional — not all terminals support this.
   */
  printDuplicateReceipt?(traceNumber: string): Promise<void>
}

export interface EdcTransactionRequest extends ExternalPaymentRequest {
  cardType: 'debit' | 'credit'
  /** ISO 4217 currency code, default 'IDR' */
  currency?: string
  /** cashback amount in integer Rupiah — 0 for none */
  cashbackAmount?: number
  /** tip amount in integer Rupiah — 0 for none */
  tipAmount?: number
}

export interface EdcVoidRequest {
  referenceNumber: string
  approvalCode: string
  traceNumber: string
  amount: number
}

export interface EdcTerminalInfo {
  /** Device/terminal identifier (Bluetooth MAC or USB serial) */
  id: string
  name: string
  connectionType: 'bluetooth' | 'usb'
  /** Bank or acquirer this terminal belongs to */
  bankName?: string
  /** Terminal ID as registered with the acquirer */
  tid?: string
  /** Merchant ID as registered with the acquirer */
  mid?: string
}

export interface EdcSettlementResult {
  success: boolean
  batchNumber?: string
  transactionCount?: number
  totalAmount?: number
  settledAt?: string
  errorMessage?: string
}

// --- Transfer / Virtual Account Port ---
// Supports bank transfer payment confirmation workflows.
export interface ITransferPaymentAdapter {
  readonly providerName: string
  generateVirtualAccount(request: ExternalPaymentRequest): Promise<VirtualAccountResult>
  checkPaymentStatus(referenceNumber: string): Promise<QrisPaymentStatus>
  cancelRequest(referenceNumber: string): Promise<void>
}

export interface VirtualAccountResult {
  virtualAccountNumber: string
  bankCode: string
  bankName: string
  expiresAt: string | null
  amount: number
}

// --- Payment Method Registry ---
// Central registry so PaymentService can resolve the correct
// adapter at runtime without hardcoded switch statements.
export interface IPaymentAdapterRegistry {
  getQrisAdapter(): IQrisPaymentAdapter
  getEdcAdapter(terminalId?: string): IEdcPaymentAdapter
  getTransferAdapter(): ITransferPaymentAdapter
  getSupportedMethods(): PaymentMethod[]
}
