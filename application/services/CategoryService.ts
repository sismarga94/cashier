// ============================================================
// Category Service (product_categories)
// ============================================================
import type { CategoryRepository } from '~/infrastructure/repositories/CategoryRepository'
import type { AuditService } from './AuditService'
import type { ProductCategory } from '~/domain/entities/Inventory'
import type { CreateCategoryDto, UpdateCategoryDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError, ConflictError } from '~/domain/errors/DomainErrors'

export class CategoryService {
  constructor(
    private readonly categoryRepo: CategoryRepository,
    private readonly audit: AuditService,
  ) {}

  async getAll(activeOnly = false): Promise<ProductCategory[]> {
    return this.categoryRepo.findAll(activeOnly)
  }

  async getPaginated(params: PaginationParams & { isActive?: boolean }): Promise<PaginatedResult<ProductCategory>> {
    return this.categoryRepo.findPaginated(params)
  }

  async getById(id: string): Promise<ProductCategory> {
    const cat = await this.categoryRepo.findById(id)
    if (!cat) throw new NotFoundError('Category', id)
    return cat
  }

  async create(dto: CreateCategoryDto, actorId?: string, actorName?: string): Promise<ProductCategory> {
    this.validate(dto)
    const cat = await this.categoryRepo.save({
      name:        dto.name.trim(),
      description: dto.description?.trim() ?? '',
      color:       dto.color   || '#4f6ef7',
      icon:        dto.icon    || 'pi pi-tag',
      sortOrder:   dto.sortOrder ?? 0,
      isActive:    true,
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Category',
      action:      'CREATE',
      description: `Created category "${cat.name}"`,
      entityId:    cat.id,
      afterValue:  { name: cat.name },
    })

    return cat
  }

  async update(dto: UpdateCategoryDto, actorId?: string, actorName?: string): Promise<ProductCategory> {
    const existing = await this.categoryRepo.findById(dto.id)
    if (!existing) throw new NotFoundError('Category', dto.id)

    if (dto.name) {
      const taken = await this.categoryRepo.isNameTaken(dto.name, dto.id)
      if (taken) throw new ConflictError(`Category name "${dto.name}" already exists`)
    }

    const updated = await this.categoryRepo.update({
      id:          dto.id,
      name:        dto.name,
      description: dto.description,
      color:       dto.color,
      icon:        dto.icon,
      sortOrder:   dto.sortOrder,
      isActive:    dto.isActive,
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Category',
      action:      'UPDATE',
      description: `Updated category "${existing.name}"`,
      entityId:    dto.id,
      beforeValue: { name: existing.name, isActive: existing.isActive },
      afterValue:  { name: updated.name,  isActive: updated.isActive },
    })

    return updated
  }

  async setActive(
    id: string,
    isActive: boolean,
    actorId?: string,
    actorName?: string,
  ): Promise<ProductCategory> {
    const existing = await this.categoryRepo.findById(id)
    if (!existing) throw new NotFoundError('Category', id)

    const updated = await this.categoryRepo.update({ id, isActive })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Category',
      action:      'UPDATE',
      description: `${isActive ? 'Activated' : 'Deactivated'} category "${existing.name}"`,
      entityId:    id,
      beforeValue: { isActive: existing.isActive },
      afterValue:  { isActive },
    })

    return updated
  }

  async delete(id: string, actorId?: string, actorName?: string): Promise<void> {
    const existing = await this.categoryRepo.findById(id)
    if (!existing) throw new NotFoundError('Category', id)

    await this.categoryRepo.delete(id)

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Category',
      action:      'DELETE',
      description: `Deleted category "${existing.name}"`,
      entityId:    id,
      beforeValue: { name: existing.name },
    })
  }

  // ── Validation ─────────────────────────────────────────────

  private validate(dto: CreateCategoryDto): void {
    const errors: Record<string, string> = {}
    if (!dto.name?.trim()) errors.name = 'Category name is required'
    if (dto.color && !/^#[0-9a-fA-F]{6}$/.test(dto.color)) errors.color = 'Color must be a valid hex color (e.g. #4f6ef7)'
    if (Object.keys(errors).length > 0) throw new ValidationError('Category data is invalid', errors)
  }
}
