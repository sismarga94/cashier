// ============================================================
// Store Service
// ============================================================
import type { StoreRepository } from '~/infrastructure/repositories/StoreRepository'
import type { AuditService } from './AuditService'
import type { Store } from '~/domain/entities/Inventory'
import type { CreateStoreDto, UpdateStoreDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError } from '~/domain/errors/DomainErrors'

export class StoreService {
  constructor(
    private readonly storeRepo: StoreRepository,
    private readonly audit: AuditService,
  ) {}

  async getAll(activeOnly = false): Promise<Store[]> {
    return this.storeRepo.findAll(activeOnly)
  }

  async getPaginated(params: PaginationParams & { status?: string }): Promise<PaginatedResult<Store>> {
    return this.storeRepo.findPaginated(params)
  }

  async getById(id: string): Promise<Store> {
    const store = await this.storeRepo.findById(id)
    if (!store) throw new NotFoundError('Store', id)
    return store
  }

  async create(dto: CreateStoreDto, actorId?: string, actorName?: string): Promise<Store> {
    this.validate(dto)
    const store = await this.storeRepo.save({
      code:    dto.code.trim().toUpperCase(),
      name:    dto.name.trim(),
      address: dto.address?.trim() ?? '',
      phone:   dto.phone?.trim()   ?? '',
      email:   dto.email?.trim()   ?? '',
      status:  'active',
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Store',
      action:      'CREATE',
      description: `Created store "${store.name}" (${store.code})`,
      entityId:    store.id,
      afterValue:  { code: store.code, name: store.name },
    })

    return store
  }

  async update(dto: UpdateStoreDto, actorId?: string, actorName?: string): Promise<Store> {
    const existing = await this.storeRepo.findById(dto.id)
    if (!existing) throw new NotFoundError('Store', dto.id)

    if (dto.email && !this.isValidEmail(dto.email)) {
      throw new ValidationError('Invalid email address', { email: 'Invalid email format' })
    }

    const updated = await this.storeRepo.update({
      id:      dto.id,
      code:    dto.code,
      name:    dto.name,
      address: dto.address,
      phone:   dto.phone,
      email:   dto.email,
      status:  dto.status,
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Store',
      action:      'UPDATE',
      description: `Updated store "${existing.name}"`,
      entityId:    dto.id,
      beforeValue: { name: existing.name, status: existing.status },
      afterValue:  { name: updated.name,  status: updated.status },
    })

    return updated
  }

  async setStatus(
    storeId: string,
    status: 'active' | 'inactive',
    actorId?: string,
    actorName?: string,
  ): Promise<Store> {
    const store = await this.storeRepo.findById(storeId)
    if (!store) throw new NotFoundError('Store', storeId)

    const updated = await this.storeRepo.update({ id: storeId, status })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'Store',
      action:      'UPDATE',
      description: `${status === 'active' ? 'Activated' : 'Deactivated'} store "${store.name}"`,
      entityId:    storeId,
      beforeValue: { status: store.status },
      afterValue:  { status },
    })

    return updated
  }

  // ── Validation ─────────────────────────────────────────────

  private validate(dto: CreateStoreDto): void {
    const errors: Record<string, string> = {}
    if (!dto.code?.trim()) errors.code = 'Store code is required'
    if (!dto.name?.trim()) errors.name = 'Store name is required'
    if (dto.email && !this.isValidEmail(dto.email)) errors.email = 'Invalid email format'
    if (Object.keys(errors).length > 0) throw new ValidationError('Store data is invalid', errors)
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  }
}
