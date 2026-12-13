// ============================================================
// Role Service
// ============================================================
import type { RoleRepository } from '~/infrastructure/repositories/RoleRepository'
import type { AuditService } from './AuditService'
import type { Role, RolePermission } from '~/domain/entities/User'
import type { CreateRoleDto, UpdateRoleDto, SavePermissionsDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError } from '~/domain/errors/DomainErrors'

export class RoleService {
  constructor(
    private readonly roleRepo: RoleRepository,
    private readonly audit: AuditService,
  ) {}

  async getAll(): Promise<Role[]> {
    return this.roleRepo.findAll()
  }

  async getPaginated(params: PaginationParams): Promise<PaginatedResult<Role>> {
    return this.roleRepo.findPaginated(params)
  }

  async getById(id: string): Promise<Role> {
    const role = await this.roleRepo.findById(id)
    if (!role) throw new NotFoundError('Role', id)
    return role
  }

  async create(dto: CreateRoleDto, actorId?: string, actorName?: string): Promise<Role> {
    if (!dto.name?.trim()) throw new ValidationError('Role name is required', { name: 'Required' })
    const role = await this.roleRepo.save({ name: dto.name.trim(), description: dto.description ?? '' })
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'Role', action: 'CREATE',
      description: `Created role "${role.name}"`, entityId: role.id,
      afterValue: { name: role.name },
    })
    return role
  }

  async update(dto: UpdateRoleDto, actorId?: string, actorName?: string): Promise<Role> {
    const existing = await this.roleRepo.findById(dto.id)
    if (!existing) throw new NotFoundError('Role', dto.id)
    const updated = await this.roleRepo.update(dto)
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'Role', action: 'UPDATE',
      description: `Updated role "${existing.name}"`, entityId: dto.id,
      beforeValue: { name: existing.name }, afterValue: { name: updated.name },
    })
    return updated
  }

  async delete(id: string, actorId?: string, actorName?: string): Promise<void> {
    const role = await this.roleRepo.findById(id)
    if (!role) throw new NotFoundError('Role', id)
    await this.roleRepo.delete(id)
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'Role', action: 'DELETE',
      description: `Deleted role "${role.name}"`, entityId: id,
      beforeValue: { name: role.name },
    })
  }

  async getPermissions(roleId: string): Promise<RolePermission[]> {
    return this.roleRepo.getPermissions(roleId)
  }

  async savePermissions(dto: SavePermissionsDto, actorId?: string, actorName?: string): Promise<void> {
    const role = await this.roleRepo.findById(dto.roleId)
    if (!role) throw new NotFoundError('Role', dto.roleId)
    await this.roleRepo.savePermissions(dto.roleId, dto.permissions)
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'RolePermission', action: 'CONFIG_CHANGE',
      description: `Updated permissions for role "${role.name}"`, entityId: dto.roleId,
      afterValue: dto.permissions,
    })
  }
}
