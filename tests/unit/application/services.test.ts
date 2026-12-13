// ============================================================
// Tests: UserService + RoleService
// ============================================================
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { UserRepository } from '~/infrastructure/repositories/UserRepository'
import { RoleRepository } from '~/infrastructure/repositories/RoleRepository'
import { AuditService } from '~/application/services/AuditService'
import { UserService } from '~/application/services/UserService'
import { RoleService } from '~/application/services/RoleService'
import { ValidationError, ConflictError, NotFoundError, ForbiddenError } from '~/domain/errors/DomainErrors'
import type { AuthService } from '~/application/services/AuthService'

// ── Minimal AuthService mock ─────────────────────────────────
function makeAuthMock(): AuthService {
  return {
    hashPassword: vi.fn(async (p: string) => `hashed:${p}`),
    changePassword: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    getCurrentUser: vi.fn(async () => null),
    hasPermission: vi.fn(async () => false),
    invalidate: vi.fn(),
  } as unknown as AuthService
}

function seedRole(db: InMemoryAdapter) {
  db.seed('roles', { id: 'role-cashier', name: 'Cashier', description: '', created_at: '', updated_at: '' })
}

function seedUser(db: InMemoryAdapter) {
  db.seed('users', {
    id: 'user-1', username: 'alice', fullname: 'Alice Smith',
    email: 'alice@example.com', password_hash: 'hashed:Secret123',
    role_id: 'role-cashier', status: 'active',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
  })
}

// ── UserService ──────────────────────────────────────────────

describe('UserService', () => {
  let db: InMemoryAdapter
  let service: UserService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    const userRepo = new UserRepository(db)
    const audit    = new AuditService(db)
    const auth     = makeAuthMock()
    service = new UserService(userRepo, auth, audit)
  })

  it('create() creates a user with hashed password', async () => {
    const user = await service.create({
      username: 'bob', fullname: 'Bob Jones', email: 'bob@example.com',
      password: 'Secret123', roleId: 'role-cashier',
    })
    expect(user.username).toBe('bob')
    expect(user.passwordHash).toBe('hashed:Secret123')
  })

  it('create() throws ValidationError for missing required fields', async () => {
    await expect(service.create({ username: '', fullname: '', email: '', password: '', roleId: '' }))
      .rejects.toThrow(ValidationError)
  })

  it('create() throws ValidationError for weak password', async () => {
    await expect(service.create({
      username: 'bob', fullname: 'Bob Jones', email: '', password: 'weak', roleId: 'role-cashier',
    })).rejects.toThrow(ValidationError)
  })

  it('create() throws ConflictError for duplicate username', async () => {
    seedUser(db)
    await expect(service.create({
      username: 'alice', fullname: 'Alice 2', email: '', password: 'Secret123', roleId: 'role-cashier',
    })).rejects.toThrow(ConflictError)
  })

  it('create() logs audit entry', async () => {
    await service.create({ username: 'carol', fullname: 'Carol', email: '', password: 'Secret123', roleId: 'role-cashier' }, 'actor-1', 'admin')
    const logs = db.dump('audit_logs')
    expect(logs.some(l => l['action'] === 'CREATE' && l['entity'] === 'User')).toBe(true)
  })

  it('getById() throws NotFoundError for nonexistent user', async () => {
    await expect(service.getById('nonexistent')).rejects.toThrow(NotFoundError)
  })

  it('update() updates user fields', async () => {
    seedUser(db)
    const updated = await service.update({ id: 'user-1', fullname: 'Alice Updated' })
    expect(updated.fullname).toBe('Alice Updated')
  })

  it('setStatus() activates a user', async () => {
    db.seed('users', {
      id: 'user-2', username: 'bob', fullname: 'Bob', email: '', password_hash: 'h',
      role_id: 'role-cashier', status: 'inactive',
      created_at: '', updated_at: '', deleted_at: null,
    })
    const updated = await service.setStatus('user-2', 'active')
    expect(updated.status).toBe('active')
  })

  it('setStatus() throws ForbiddenError when deactivating self', async () => {
    seedUser(db)
    await expect(service.setStatus('user-1', 'inactive', 'user-1', 'alice'))
      .rejects.toThrow(ForbiddenError)
  })

  it('resetPassword() updates password hash', async () => {
    seedUser(db)
    await service.resetPassword('user-1', 'NewPass123', 'actor', 'admin')
    const raw = db.dump('users').find(r => r['id'] === 'user-1')
    expect(raw?.['password_hash']).toBe('hashed:NewPass123')
  })
})

// ── RoleService ──────────────────────────────────────────────

describe('RoleService', () => {
  let db: InMemoryAdapter
  let service: RoleService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    const roleRepo = new RoleRepository(db)
    const audit    = new AuditService(db)
    service = new RoleService(roleRepo, audit)
  })

  it('create() creates a role and logs it', async () => {
    const role = await service.create({ name: 'Manager', description: 'Manager role' }, 'admin', 'admin')
    expect(role.name).toBe('Manager')
    const logs = db.dump('audit_logs')
    expect(logs.some(l => l['action'] === 'CREATE' && l['entity'] === 'Role')).toBe(true)
  })

  it('create() throws ValidationError for empty name', async () => {
    await expect(service.create({ name: '', description: '' })).rejects.toThrow(ValidationError)
  })

  it('delete() throws NotFoundError for nonexistent role', async () => {
    await expect(service.delete('nonexistent')).rejects.toThrow(NotFoundError)
  })

  it('savePermissions() persists permissions', async () => {
    seedRole(db)
    await service.savePermissions({
      roleId: 'role-cashier',
      permissions: [
        { menuCode: 'DASHBOARD', canView: true, canCreate: false, canEdit: false, canDelete: false, canConfigure: false },
      ],
    })
    const perms = await service.getPermissions('role-cashier')
    expect(perms).toHaveLength(1)
    expect(perms[0]!.canView).toBe(true)
  })
})
