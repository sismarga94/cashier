// ============================================================
// User Service
// All user management business logic lives here.
// Vue components never touch repositories directly.
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import type { UserRepository } from '~/infrastructure/repositories/UserRepository'
import type { AuthService } from './AuthService'
import type { AuditService } from './AuditService'
import type { User } from '~/domain/entities/User'
import type { CreateUserDto, UpdateUserDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ForbiddenError, ValidationError, ConflictError } from '~/domain/errors/DomainErrors'
import { validatePasswordStrength } from '~/domain/rules/businessRules'

export class UserService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  async getAll(): Promise<User[]> {
    return this.userRepo.findAll()
  }

  async getPaginated(
    params: PaginationParams & { roleId?: string; status?: string },
  ): Promise<PaginatedResult<User>> {
    return this.userRepo.findPaginated(params)
  }

  async getById(id: string): Promise<User> {
    const user = await this.userRepo.findById(id)
    if (!user) throw new NotFoundError('User', id)
    return user
  }

  async create(dto: CreateUserDto, actorId?: string, actorName?: string): Promise<User> {
    this.validateCreateDto(dto)
    validatePasswordStrength(dto.password)

    // Check for duplicate username before attempting INSERT
    const normalizedUsername = dto.username.trim().toLowerCase()
    const existing = await this.userRepo.findByUsername(normalizedUsername)
    if (existing) {
      throw new ConflictError(`Username "${normalizedUsername}" is already taken`)
    }

    const passwordHash = await this.auth.hashPassword(dto.password)
    const user = await this.userRepo.save({
      username: dto.username.trim().toLowerCase(),
      fullname: dto.fullname.trim(),
      email:    dto.email?.trim() ?? '',
      passwordHash,
      roleId:   dto.roleId,
      status:   'active',
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'User',
      action:      'CREATE',
      description: `Created user "${user.username}"`,
      entityId:    user.id,
      afterValue:  { username: user.username, roleId: user.roleId },
    })

    return user
  }

  async update(dto: UpdateUserDto, actorId?: string, actorName?: string): Promise<User> {
    const existing = await this.userRepo.findById(dto.id)
    if (!existing) throw new NotFoundError('User', dto.id)

    if (dto.email !== undefined && dto.email !== '' && !this.isValidEmail(dto.email)) {
      throw new ValidationError('Invalid email address', { email: 'Invalid email format' })
    }

    const updated = await this.userRepo.update({
      id:       dto.id,
      fullname: dto.fullname,
      email:    dto.email,
      roleId:   dto.roleId,
      status:   dto.status,
    })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'User',
      action:      'UPDATE',
      description: `Updated user "${existing.username}"`,
      entityId:    dto.id,
      beforeValue: { fullname: existing.fullname, roleId: existing.roleId, status: existing.status },
      afterValue:  { fullname: updated.fullname,  roleId: updated.roleId,  status: updated.status },
    })

    return updated
  }

  async setStatus(
    userId: string,
    status: 'active' | 'inactive',
    actorId?: string,
    actorName?: string,
  ): Promise<User> {
    const user = await this.userRepo.findById(userId)
    if (!user) throw new NotFoundError('User', userId)

    // Prevent deactivating yourself — even Super Admin cannot lock themselves out
    if (actorId === userId && status === 'inactive') {
      throw new ForbiddenError('You cannot deactivate your own account')
    }

    const updated = await this.userRepo.update({ id: userId, status })

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'User',
      action:      'UPDATE',
      description: `${status === 'active' ? 'Activated' : 'Deactivated'} user "${user.username}"`,
      entityId:    userId,
      beforeValue: { status: user.status },
      afterValue:  { status },
    })

    return updated
  }

  async resetPassword(
    userId: string,
    newPassword: string,
    actorId?: string,
    actorName?: string,
  ): Promise<void> {
    // Only allow self-reset or by an admin (caller must pass their own id as actorId)
    // The service itself does not resolve permissions — the caller (page/composable)
    // must have already verified the actor has 'edit' on 'users' via AuthService.hasPermission.
    // This guard ensures at minimum that actorId is provided (not anonymous call).
    if (!actorId) {
      throw new ForbiddenError('Authentication required to reset passwords')
    }

    const user = await this.userRepo.findById(userId)
    if (!user) throw new NotFoundError('User', userId)

    validatePasswordStrength(newPassword)
    const hash = await this.auth.hashPassword(newPassword)
    await this.userRepo.updatePasswordHash(userId, hash)

    await this.audit.log({
      userId:      actorId,
      userName:    actorName,
      entity:      'User',
      action:      'PASSWORD_CHANGE',
      description: `Password reset for user "${user.username}"`,
      entityId:    userId,
    })
  }

  // ── Validation helpers ─────────────────────────────────────

  private validateCreateDto(dto: CreateUserDto): void {
    const errors: Record<string, string> = {}
    if (!dto.username?.trim())  errors.username = 'Username is required'
    if (!dto.fullname?.trim())  errors.fullname = 'Full name is required'
    if (!dto.password)          errors.password = 'Password is required'
    if (!dto.roleId)            errors.roleId   = 'Role is required'
    if (dto.email && !this.isValidEmail(dto.email)) errors.email = 'Invalid email format'
    if (Object.keys(errors).length > 0) {
      throw new ValidationError('User data is invalid', errors)
    }
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  }
}
