// ============================================================
// Stock Service
// Manages stock movements with database transactions.
// Every stock change must go through this service — never
// update products.stock directly from outside this service.
// ============================================================
import type { IDatabaseAdapter } from '~/domain/interfaces/index'
import type { ProductRepository } from '~/infrastructure/repositories/ProductRepository'
import type { StockMovementRepository } from '~/infrastructure/repositories/StockMovementRepository'
import type { AuditService } from './AuditService'
import type { StockMovement } from '~/domain/entities/Inventory'
import type { StockMovementDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError } from '~/domain/errors/DomainErrors'

export class StockService {
  constructor(
    private readonly db: IDatabaseAdapter,
    private readonly productRepo: ProductRepository,
    private readonly movementRepo: StockMovementRepository,
    private readonly audit: AuditService,
  ) {}

  /**
   * Record a stock movement and update the product's stock level atomically.
   * Uses a database transaction — if either operation fails, both are rolled back.
   */
  async recordMovement(
    dto: StockMovementDto,
    actorId: string,
    actorName?: string,
  ): Promise<StockMovement> {
    // Validate product exists
    const product = await this.productRepo.findById(dto.productId)
    if (!product) throw new NotFoundError('Product', dto.productId)

    // Validate quantity
    if (dto.quantity === 0) {
      throw new ValidationError('Quantity cannot be zero', { quantity: 'Quantity must be non-zero' })
    }

    // Determine effective quantity sign based on movement type
    const effectiveQty = this.effectiveQuantity(dto.movementType, dto.quantity)

    const previousStock = product.stock
    const currentStock  = previousStock + effectiveQty

    if (currentStock < 0) {
      throw new ValidationError(
        `Insufficient stock for "${product.name}" (available: ${previousStock}, requested: ${Math.abs(effectiveQty)})`,
        { quantity: `Available stock is only ${previousStock}` },
      )
    }

    // Execute atomically
    await this.db.transaction(async () => {
      await this.productRepo.updateStock(dto.productId, currentStock)
      await this.movementRepo.save({
        storeId:         dto.storeId,
        productId:       dto.productId,
        movementType:    dto.movementType,
        quantity:        effectiveQty,
        previousStock,
        currentStock,
        referenceNumber: dto.referenceNumber,
        notes:           dto.notes,
        createdBy:       actorId,
        createdAt:       new Date().toISOString(),
      })
    })

    // Fetch the saved movement (with product name join)
    const movements = await this.movementRepo.findByProduct(dto.productId, 1)
    const movement  = movements[0]!

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Stock',
      action:      'STOCK_ADJUSTMENT',
      description: `Stock ${dto.movementType} for "${product.name}": ${previousStock} → ${currentStock} (qty: ${effectiveQty})`,
      entityId:    dto.productId,
      beforeValue: { stock: previousStock },
      afterValue:  { stock: currentStock, movementType: dto.movementType, quantity: effectiveQty },
    })

    return movement
  }

  async getMovementsByProduct(productId: string, limit = 50): Promise<StockMovement[]> {
    return this.movementRepo.findByProduct(productId, limit)
  }

  async getMovementsByStore(storeId: string, limit = 100): Promise<StockMovement[]> {
    return this.movementRepo.findByStore(storeId, limit)
  }

  async getMovementsPaginated(
    params: PaginationParams & {
      storeId?: string
      productId?: string
      movementType?: string
      dateFrom?: string
      dateTo?: string
    },
  ): Promise<PaginatedResult<StockMovement>> {
    return this.movementRepo.findPaginated(params)
  }

  async getMovementById(id: string): Promise<StockMovement> {
    const m = await this.movementRepo.findById(id)
    if (!m) throw new NotFoundError('StockMovement', id)
    return m
  }

  // ── Helpers ───────────────────────────────────────────────

  /**
   * Returns the signed quantity change for a given movement type.
   * Input quantity should always be positive from the caller.
   */
  private effectiveQuantity(type: StockMovementDto['movementType'], qty: number): number {
    switch (type) {
      case 'opening':    return Math.abs(qty)   // set opening stock — always positive
      case 'in':         return Math.abs(qty)
      case 'return':     return Math.abs(qty)
      case 'out':        return -Math.abs(qty)
      case 'adjustment': return qty             // caller passes signed value for adjustments
      default:           return qty
    }
  }
}
