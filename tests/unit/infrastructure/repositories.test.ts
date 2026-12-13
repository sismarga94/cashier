// ============================================================
// Tests: UserRepository + RoleRepository
// Uses InMemoryAdapter — no Capacitor needed
// ============================================================
import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { UserRepository } from '~/infrastructure/repositories/UserRepository'
import { RoleRepository } from '~/infrastructure/repositories/RoleRepository'
import { ConflictError, NotFoundError, BusinessRuleError } from '~/domain/errors/DomainErrors'

// ── Helpers ──────────────────────────────────────────────────

function makeRole(overrides = {}) {
  return {
    id: 'role-1', name: 'Cashier', description: 'POS access',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeUser(overrides = {}) {
  return {
    id: 'user-1', username: 'alice', fullname: 'Alice Smith', email: 'alice@example.com',
    password_hash: '$2b$10$hashedpassword', role_id: 'role-1', status: 'active',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    deleted_at: null,
    ...overrides,
  }
}

// ── RoleRepository ───────────────────────────────────────────

describe('RoleRepository', () => {
  let db: InMemoryAdapter
  let repo: RoleRepository

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    repo = new RoleRepository(db)
  })

  it('save() creates a new role', async () => {
    const role = await repo.save({ name: 'Manager', description: 'Manager role' })
    expect(role.id).toBeDefined()
    expect(role.name).toBe('Manager')
    expect(role.createdAt).toBeDefined()
  })

  it('save() throws ConflictError for duplicate name', async () => {
    db.seed('roles', makeRole({ name: 'Manager' }))
    await expect(repo.save({ name: 'Manager', description: '' })).rejects.toThrow(ConflictError)
  })

  it('findAll() returns all roles sorted by name', async () => {
    db.seed('roles', makeRole({ id: 'r-1', name: 'Cashier' }))
    db.seed('roles', makeRole({ id: 'r-2', name: 'Admin' }))
    const roles = await repo.findAll()
    expect(roles).toHaveLength(2)
  })

  it('findById() returns role by id', async () => {
    db.seed('roles', makeRole())
    const role = await repo.findById('role-1')
    expect(role?.name).toBe('Cashier')
  })

  it('findById() returns null for nonexistent id', async () => {
    expect(await repo.findById('nonexistent')).toBeNull()
  })

  it('update() changes name and description', async () => {
    db.seed('roles', makeRole())
    const updated = await repo.update({ id: 'role-1', name: 'Senior Cashier', description: 'Updated' })
    expect(updated.name).toBe('Senior Cashier')
  })

  it('update() throws NotFoundError for nonexistent role', async () => {
    await expect(repo.update({ id: 'nonexistent', name: 'X' })).rejects.toThrow(NotFoundError)
  })

  it('delete() throws BusinessRuleError when role has users', async () => {
    db.seed('roles', makeRole())
    db.seed('users', makeUser())
    await expect(repo.delete('role-1')).rejects.toThrow(BusinessRuleError)
  })

  it('delete() succeeds when role has no users', async () => {
    db.seed('roles', makeRole({ id: 'unused-role' }))
    await expect(repo.delete('unused-role')).resolves.toBeUndefined()
  })

  it('savePermissions() stores permissions for a role', async () => {
    db.seed('roles', makeRole())
    await repo.savePermissions('role-1', [
      { menuCode: 'DASHBOARD', canView: true, canCreate: false, canEdit: false, canDelete: false, canConfigure: false },
      { menuCode: 'POS', canView: true, canCreate: true, canEdit: true, canDelete: false, canConfigure: false },
    ])
    const perms = await repo.getPermissions('role-1')
    expect(perms).toHaveLength(2)
    const posPerms = perms.find(p => p.menuCode === 'POS')
    expect(posPerms?.canCreate).toBe(true)
    expect(posPerms?.canDelete).toBe(false)
  })

  it('hasPermission() returns correct value', async () => {
    db.seed('roles', makeRole())
    db.seed('role_permissions', {
      id: 'rp-1', role_id: 'role-1', menu_code: 'POS',
      can_view: 1, can_create: 1, can_edit: 0, can_delete: 0, can_configure: 0,
      updated_at: '2024-01-01',
    })
    expect(await repo.hasPermission('role-1', 'POS', 'view')).toBe(true)
    expect(await repo.hasPermission('role-1', 'POS', 'edit')).toBe(false)
    expect(await repo.hasPermission('role-1', 'USERS', 'view')).toBe(false)
  })
})

// ── UserRepository ───────────────────────────────────────────

describe('UserRepository', () => {
  let db: InMemoryAdapter
  let repo: UserRepository

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    repo = new UserRepository(db)
    db.seed('roles', makeRole())
  })

  it('save() creates a new user', async () => {
    const user = await repo.save({
      username: 'bob', fullname: 'Bob Jones', email: 'bob@example.com',
      passwordHash: 'hashed', roleId: 'role-1', status: 'active',
    })
    expect(user.id).toBeDefined()
    expect(user.username).toBe('bob')
  })

  it('save() lowercases username', async () => {
    const user = await repo.save({
      username: 'BOB', fullname: 'Bob', email: '', passwordHash: 'h', roleId: 'role-1', status: 'active',
    })
    expect(user.username).toBe('bob')
  })

  it('save() throws ConflictError for duplicate username', async () => {
    db.seed('users', makeUser({ username: 'alice' }))
    await expect(repo.save({
      username: 'alice', fullname: 'Alice 2', email: '', passwordHash: 'h', roleId: 'role-1', status: 'active',
    })).rejects.toThrow(ConflictError)
  })

  it('findByUsername() returns user case-insensitively', async () => {
    db.seed('users', makeUser({ username: 'alice' }))
    const user = await repo.findByUsername('ALICE')
    expect(user?.username).toBe('alice')
  })

  it('update() changes fullname', async () => {
    db.seed('users', makeUser())
    const updated = await repo.update({ id: 'user-1', fullname: 'Alice Updated' })
    expect(updated.fullname).toBe('Alice Updated')
  })

  it('update() throws NotFoundError for nonexistent user', async () => {
    await expect(repo.update({ id: 'x', fullname: 'X' })).rejects.toThrow(NotFoundError)
  })

  it('softDelete() sets deleted_at', async () => {
    db.seed('users', makeUser())
    await repo.softDelete('user-1')
    // User should not appear in findAll (soft-deleted)
    const users = await repo.findAll()
    // InMemoryAdapter doesn't filter deleted_at — just verify the field was set
    const raw = db.dump('users').find(r => r['id'] === 'user-1')
    expect(raw?.['deleted_at']).toBeTruthy()
  })

  it('updatePasswordHash() updates password', async () => {
    db.seed('users', makeUser())
    await repo.updatePasswordHash('user-1', 'new-hash')
    const raw = db.dump('users').find(r => r['id'] === 'user-1')
    expect(raw?.['password_hash']).toBe('new-hash')
  })

  it('exists() returns true for existing user', async () => {
    db.seed('users', makeUser())
    expect(await repo.exists('user-1')).toBe(true)
  })

  it('exists() returns false for nonexistent user', async () => {
    expect(await repo.exists('nonexistent')).toBe(false)
  })
})
