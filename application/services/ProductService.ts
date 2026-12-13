// ============================================================
// Product Service
// ============================================================
import type { ProductRepository } from '~/infrastructure/repositories/ProductRepository'
import type { CategoryRepository } from '~/infrastructure/repositories/CategoryRepository'
import type { AuditService } from './AuditService'
import type { Product } from '~/domain/entities/Inventory'
import type { CreateProductDto, UpdateProductDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError } from '~/domain/errors/DomainErrors'

export class ProductService {
  constructor(
    private readonly productRepo: ProductRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly audit: AuditService,
  ) {}

  async getAll(activeOnly = false): Promise<Product[]> {
    return this.productRepo.findAll(activeOnly)
  }

  async getPaginated(
    params: PaginationParams & { categoryId?: string; isActive?: boolean },
  ): Promise<PaginatedResult<Product>> {
    return this.productRepo.findPaginated(params)
  }

  async getById(id: string): Promise<Product> {
    const product = await this.productRepo.findById(id)
    if (!product) throw new NotFoundError('Product', id)
    return product
  }

  async getByCategory(categoryId: string): Promise<Product[]> {
    return this.productRepo.findByCategory(categoryId)
  }

  async getLowStock(): Promise<Product[]> {
    return this.productRepo.findLowStock()
  }

  async create(dto: CreateProductDto, actorId?: string, actorName?: string): Promise<Product> {
    await this.validateCreate(dto)

    const product = await this.productRepo.save({
      code:          dto.code.trim().toUpperCase(),
      name:          dto.name.trim(),
      categoryId:    dto.categoryId,
      description:   dto.description?.trim() ?? '',
      unit:          dto.unit?.trim()         ?? 'pcs',
      purchasePrice: dto.purchasePrice,
      sellingPrice:  dto.sellingPrice,
      stock:         0,            // stock starts at 0 — set via StockMovement
      minimumStock:  dto.minimumStock ?? 0,
      isActive:      true,
      imageUrl:      dto.imageUrl,
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Product',
      action:      'CREATE',
      description: `Created product "${product.name}" (${product.code})`,
      entityId:    product.id,
      afterValue:  { code: product.code, name: product.name, sellingPrice: product.sellingPrice },
    })

    return product
  }

  async update(dto: UpdateProductDto, actorId?: string, actorName?: string): Promise<Product> {
    const existing = await this.productRepo.findById(dto.id)
    if (!existing) throw new NotFoundError('Product', dto.id)

    await this.validateUpdate(dto)

    const updated = await this.productRepo.update({
      id:            dto.id,
      code:          dto.code,
      name:          dto.name,
      categoryId:    dto.categoryId,
      description:   dto.description,
      unit:          dto.unit,
      purchasePrice: dto.purchasePrice,
      sellingPrice:  dto.sellingPrice,
      minimumStock:  dto.minimumStock,
      isActive:      dto.isActive,
      imageUrl:      dto.imageUrl,
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Product',
      action:      'UPDATE',
      description: `Updated product "${existing.name}"`,
      entityId:    dto.id,
      beforeValue: { name: existing.name, sellingPrice: existing.sellingPrice, isActive: existing.isActive },
      afterValue:  { name: updated.name,  sellingPrice: updated.sellingPrice,  isActive: updated.isActive },
    })

    return updated
  }

  async setActive(
    productId: string,
    isActive: boolean,
    actorId?: string,
    actorName?: string,
  ): Promise<Product> {
    const product = await this.productRepo.findById(productId)
    if (!product) throw new NotFoundError('Product', productId)

    const updated = await this.productRepo.update({ id: productId, isActive })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Product',
      action:      'UPDATE',
      description: `${isActive ? 'Activated' : 'Deactivated'} product "${product.name}"`,
      entityId:    productId,
      beforeValue: { isActive: product.isActive },
      afterValue:  { isActive },
    })

    return updated
  }

  async softDelete(productId: string, actorId?: string, actorName?: string): Promise<void> {
    const product = await this.productRepo.findById(productId)
    if (!product) throw new NotFoundError('Product', productId)

    await this.productRepo.softDelete(productId)

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Product',
      action:      'DELETE',
      description: `Deleted product "${product.name}" (${product.code})`,
      entityId:    productId,
      beforeValue: { name: product.name, code: product.code },
    })
  }

  // ── Validation ─────────────────────────────────────────────

  private async validateCreate(dto: CreateProductDto): Promise<void> {
    const errors: Record<string, string> = {}
    if (!dto.code?.trim())     errors.code     = 'Product code is required'
    if (!dto.name?.trim())     errors.name     = 'Product name is required'
    if (!dto.categoryId)       errors.category = 'Category is required'
    if (dto.purchasePrice < 0) errors.purchasePrice = 'Purchase price cannot be negative'
    if (dto.sellingPrice  < 0) errors.sellingPrice  = 'Selling price cannot be negative'
    if (!Number.isInteger(dto.purchasePrice)) errors.purchasePrice = 'Purchase price must be a whole number (Rupiah)'
    if (!Number.isInteger(dto.sellingPrice))  errors.sellingPrice  = 'Selling price must be a whole number (Rupiah)'

    if (dto.categoryId) {
      const cat = await this.categoryRepo.findById(dto.categoryId)
      if (!cat) errors.category = 'Selected category does not exist'
    }

    if (Object.keys(errors).length > 0) throw new ValidationError('Product data is invalid', errors)
  }

  private async validateUpdate(dto: UpdateProductDto): Promise<void> {
    const errors: Record<string, string> = {}
    if (dto.purchasePrice !== undefined && dto.purchasePrice < 0) errors.purchasePrice = 'Purchase price cannot be negative'
    if (dto.sellingPrice  !== undefined && dto.sellingPrice  < 0) errors.sellingPrice  = 'Selling price cannot be negative'
    if (dto.purchasePrice !== undefined && !Number.isInteger(dto.purchasePrice)) errors.purchasePrice = 'Purchase price must be a whole number'
    if (dto.sellingPrice  !== undefined && !Number.isInteger(dto.sellingPrice))  errors.sellingPrice  = 'Selling price must be a whole number'

    if (dto.categoryId) {
      const cat = await this.categoryRepo.findById(dto.categoryId)
      if (!cat) errors.category = 'Selected category does not exist'
    }

    if (Object.keys(errors).length > 0) throw new ValidationError('Product data is invalid', errors)
  }
}
