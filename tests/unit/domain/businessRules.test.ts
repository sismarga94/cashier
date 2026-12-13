// ============================================================
// Tests: Domain Business Rules
// Pure functions — no DB, no framework
// ============================================================
import { describe, it, expect } from 'vitest'
import {
  calculateOrderTotals,
  calculateChange,
  applyStockMovement,
  validateStockDeduction,
  generateOrderNumber,
  validatePasswordStrength,
  validateQrisNotExpired,
  validateEdcAmount,
} from '~/domain/rules/businessRules'
import { BusinessRuleError, ValidationError } from '~/domain/errors/DomainErrors'

describe('calculateOrderTotals', () => {
  it('calculates subtotal, tax, and grand total correctly using integer arithmetic', () => {
    const result = calculateOrderTotals({
      items: [
        { quantity: 2, unitPrice: 25000, discountAmount: 0 },
        { quantity: 1, unitPrice: 15000, discountAmount: 0 },
      ],
      discountPercent: 0,
      discountFixed: 0,
      taxPercent: 11,
      serviceChargePercent: 0,
    })
    expect(result.subtotal).toBe(65000)
    expect(result.taxAmount).toBe(7150)         // 65000 * 11% = 7150
    expect(result.grandTotal).toBe(72150)
  })

  it('applies fixed discount before tax', () => {
    const result = calculateOrderTotals({
      items: [{ quantity: 1, unitPrice: 100000, discountAmount: 0 }],
      discountPercent: 0,
      discountFixed: 10000,
      taxPercent: 10,
      serviceChargePercent: 0,
    })
    expect(result.discountAmount).toBe(10000)
    expect(result.taxAmount).toBe(9000)          // (100000 - 10000) * 10% = 9000
    expect(result.grandTotal).toBe(99000)
  })

  it('applies percent discount when no fixed discount', () => {
    const result = calculateOrderTotals({
      items: [{ quantity: 1, unitPrice: 100000, discountAmount: 0 }],
      discountPercent: 10,
      discountFixed: 0,
      taxPercent: 0,
      serviceChargePercent: 0,
    })
    expect(result.discountAmount).toBe(10000)
    expect(result.grandTotal).toBe(90000)
  })

  it('includes service charge in grand total', () => {
    const result = calculateOrderTotals({
      items: [{ quantity: 1, unitPrice: 100000, discountAmount: 0 }],
      discountPercent: 0,
      discountFixed: 0,
      taxPercent: 0,
      serviceChargePercent: 5,
    })
    expect(result.serviceChargeAmount).toBe(5000)
    expect(result.grandTotal).toBe(105000)
  })

  it('grand total is never negative', () => {
    const result = calculateOrderTotals({
      items: [{ quantity: 1, unitPrice: 10000, discountAmount: 0 }],
      discountFixed: 20000, // larger than subtotal
      discountPercent: 0,
      taxPercent: 0,
      serviceChargePercent: 0,
    })
    expect(result.grandTotal).toBeGreaterThanOrEqual(0)
  })
})

describe('calculateChange', () => {
  it('returns correct change', () => {
    expect(calculateChange(72150, 100000)).toBe(27850)
  })

  it('allows exact payment (zero change)', () => {
    expect(calculateChange(72150, 72150)).toBe(0)
  })

  it('throws BusinessRuleError when received less than total', () => {
    expect(() => calculateChange(72150, 50000)).toThrow(BusinessRuleError)
    expect(() => calculateChange(72150, 50000)).toThrow('less than grand total')
  })
})

describe('applyStockMovement', () => {
  it('opening sets absolute stock', () => {
    expect(applyStockMovement(0, 'opening', 100)).toBe(100)
  })

  it('in adds to stock', () => {
    expect(applyStockMovement(50, 'in', 20)).toBe(70)
  })

  it('out deducts from stock', () => {
    expect(applyStockMovement(50, 'out', 20)).toBe(30)
  })

  it('return adds to stock', () => {
    expect(applyStockMovement(50, 'return', 5)).toBe(55)
  })

  it('adjustment sets absolute stock', () => {
    expect(applyStockMovement(50, 'adjustment', 30)).toBe(30)
  })

  it('throws when deducting more than available', () => {
    expect(() => applyStockMovement(10, 'out', 20)).toThrow(BusinessRuleError)
  })

  it('throws for unknown movement type', () => {
    expect(() => applyStockMovement(10, 'unknown', 5)).toThrow(BusinessRuleError)
  })
})

describe('validateStockDeduction', () => {
  it('passes for valid deduction', () => {
    expect(() => validateStockDeduction(100, 50)).not.toThrow()
  })

  it('throws for zero quantity', () => {
    expect(() => validateStockDeduction(100, 0)).toThrow(ValidationError)
  })

  it('throws for negative quantity', () => {
    expect(() => validateStockDeduction(100, -5)).toThrow(ValidationError)
  })

  it('throws for insufficient stock', () => {
    expect(() => validateStockDeduction(10, 20)).toThrow(BusinessRuleError)
  })
})

describe('generateOrderNumber', () => {
  it('generates correct format', () => {
    const date = new Date('2024-11-01')
    const num = generateOrderNumber('MAIN', date, 42)
    expect(num).toBe('MAIN-20241101-0042')
  })

  it('pads sequence to 4 digits', () => {
    const date = new Date('2024-11-01')
    expect(generateOrderNumber('A', date, 1)).toMatch(/-0001$/)
    expect(generateOrderNumber('A', date, 9999)).toMatch(/-9999$/)
  })

  it('uppercases store code', () => {
    const date = new Date('2024-11-01')
    expect(generateOrderNumber('main', date, 1)).toMatch(/^MAIN-/)
  })
})

describe('validatePasswordStrength', () => {
  it('passes for strong password', () => {
    expect(() => validatePasswordStrength('Secret123')).not.toThrow()
  })

  it('throws for too short password', () => {
    expect(() => validatePasswordStrength('Ab1')).toThrow(ValidationError)
  })

  it('throws for no uppercase', () => {
    expect(() => validatePasswordStrength('secret123')).toThrow(ValidationError)
  })

  it('throws for no number', () => {
    expect(() => validatePasswordStrength('SecretPass')).toThrow(ValidationError)
  })
})

describe('validateQrisNotExpired', () => {
  it('passes for null expiry (static QRIS)', () => {
    expect(() => validateQrisNotExpired(null)).not.toThrow()
  })

  it('passes for future expiry', () => {
    const future = new Date(Date.now() + 60000).toISOString()
    expect(() => validateQrisNotExpired(future)).not.toThrow()
  })

  it('throws for past expiry', () => {
    const past = new Date(Date.now() - 60000).toISOString()
    expect(() => validateQrisNotExpired(past)).toThrow(BusinessRuleError)
  })
})

describe('validateEdcAmount', () => {
  it('passes when amounts match', () => {
    expect(() => validateEdcAmount(72150, 72150)).not.toThrow()
  })

  it('throws when amounts differ', () => {
    expect(() => validateEdcAmount(70000, 72150)).toThrow(BusinessRuleError)
  })
})
