// ============================================================
// Domain Business Rules — Pure functions, no side effects
// ============================================================
import { BusinessRuleError, ValidationError } from '../errors/DomainErrors'

// ============================================================
// Money — Integer Rupiah arithmetic (no floating point)
// ============================================================

/** Round to nearest integer Rupiah */
export function toRupiah(value: number): number {
  return Math.round(value)
}

/** Calculate percentage amount using integer arithmetic */
export function calculatePercent(base: number, percent: number): number {
  // Multiply first to preserve precision, then integer-divide
  return toRupiah((base * percent) / 100)
}

/** Calculate order totals from items and charge rates */
export function calculateOrderTotals(params: {
  items: Array<{ quantity: number; unitPrice: number; discountAmount: number }>
  discountPercent: number
  discountFixed: number
  taxPercent: number
  serviceChargePercent: number
}): OrderTotals {
  const { items, discountPercent, discountFixed, taxPercent, serviceChargePercent } = params

  const itemsSubtotal = items.reduce(
    (sum, item) => sum + (item.quantity * item.unitPrice - item.discountAmount),
    0,
  )

  // Order-level discount: fixed takes precedence, then percent
  const discountAmount = discountFixed > 0
    ? Math.min(discountFixed, itemsSubtotal)
    : calculatePercent(itemsSubtotal, discountPercent)

  const afterDiscount = itemsSubtotal - discountAmount

  const taxAmount = calculatePercent(afterDiscount, taxPercent)
  const serviceChargeAmount = calculatePercent(afterDiscount, serviceChargePercent)
  const grandTotal = afterDiscount + taxAmount + serviceChargeAmount

  return {
    subtotal: itemsSubtotal,
    discountAmount,
    taxAmount,
    serviceChargeAmount,
    grandTotal: Math.max(0, grandTotal),
  }
}

export interface OrderTotals {
  subtotal: number
  discountAmount: number
  taxAmount: number
  serviceChargeAmount: number
  grandTotal: number
}

/** Calculate cash change */
export function calculateChange(grandTotal: number, receivedAmount: number): number {
  if (receivedAmount < grandTotal) {
    throw new BusinessRuleError(
      `Received amount (${receivedAmount}) is less than grand total (${grandTotal})`,
      'INSUFFICIENT_PAYMENT',
    )
  }
  return receivedAmount - grandTotal
}

// ============================================================
// Stock Rules
// ============================================================

/** Validate stock adjustment doesn't create negative stock */
export function validateStockDeduction(currentStock: number, quantity: number): void {
  if (quantity <= 0) {
    throw new ValidationError('Quantity must be greater than zero', { quantity: 'Must be > 0' })
  }
  if (currentStock < quantity) {
    throw new BusinessRuleError(
      `Insufficient stock. Available: ${currentStock}, requested: ${quantity}`,
      'INSUFFICIENT_STOCK',
    )
  }
}

/** Calculate new stock level after movement */
export function applyStockMovement(
  currentStock: number,
  movementType: string,
  quantity: number,
): number {
  const absQty = Math.abs(quantity)
  switch (movementType) {
    case 'opening':
      return absQty
    case 'in':
    case 'return':
      return currentStock + absQty
    case 'out':
    case 'sales_deduction':
      validateStockDeduction(currentStock, absQty)
      return currentStock - absQty
    case 'adjustment':
      return absQty // adjustment sets absolute value
    default:
      throw new BusinessRuleError(`Unknown movement type: ${movementType}`, 'INVALID_MOVEMENT_TYPE')
  }
}

// ============================================================
// Order Number Generation
// ============================================================

/** Generate a human-readable, sortable order number */
export function generateOrderNumber(storeCode: string, date: Date, sequence: number): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const seq = String(sequence).padStart(4, '0')
  return `${storeCode.toUpperCase()}-${y}${m}${d}-${seq}`
}

// ============================================================
// Password Rules
// ============================================================

export function validatePasswordStrength(password: string): void {
  const messages: string[] = []
  if (!password || password.length < 8) messages.push('At least 8 characters')
  if (!/[A-Z]/.test(password))          messages.push('At least one uppercase letter')
  if (!/[0-9]/.test(password))          messages.push('At least one number')

  if (messages.length > 0) {
    throw new ValidationError(
      `Password does not meet requirements: ${messages.join(', ')}`,
      { password: messages.join(', ') },
      'password',
    )
  }
}

// ============================================================
// QRIS / EDC Payment Rules
// ============================================================

/** QRIS payment windows expire — validate before confirming */
export function validateQrisNotExpired(expiresAt: string | null): void {
  if (!expiresAt) return // Static QRIS — no expiry
  if (new Date(expiresAt) < new Date()) {
    throw new BusinessRuleError('QRIS payment has expired', 'QRIS_EXPIRED')
  }
}

/** EDC amount must match order grand total exactly (no partial) */
export function validateEdcAmount(requestAmount: number, orderGrandTotal: number): void {
  if (requestAmount !== orderGrandTotal) {
    throw new BusinessRuleError(
      `EDC amount (${requestAmount}) must match order total (${orderGrandTotal})`,
      'EDC_AMOUNT_MISMATCH',
    )
  }
}
