// ============================================================
// Security Tests
// Covers: password validation, login throttle, session handling,
// duplicate username prevention, permission guards, audit integrity,
// and input boundary conditions.
// ============================================================
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { UserRepository } from '~/infrastructure/repositories/UserRepository'
import { RoleRepository } from '~/infrastructure/repositories/RoleRepository'
import { AuditService } from '~/application/services/AuditService'
import { AuthService } from '~/application/services/AuthService'
import { UserService } from '~/application/services/UserService'
import { PermissionGuard } from '~/application/services/PermissionGuard'
import { SettingsService } from '~/application/services/SettingsService'
import {
  validatePasswordStrength,
  validateQrisNotExpired,
  calculateChange,
  validateStockDeduction,
} from '~/domain/rules/businessRules'
import {
  ValidationError,
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
  BusinessRuleError,
} from '~/domain/errors/DomainErrors'

// ── Helpers ──────────────────────────────────────────────────

function seedRole(db: InMemoryAdapter) {
  db.seed('roles', {
    id: 'role-super-admin', name: 'Super Admin', description: '',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
  })
  db.seed('roles', {
    id: 'role-cashier', name: 'Cashier', description: '',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
  })
}

async function seedUserWithHash(db: InMemoryAdapter, authService: AuthService) {
  const hash = await authService.hashPassword('Secret123')
  db.seed('users', {
    id: 'user-1', username: 'alice', fullname: 'Alice Smith',
    email: 'alice@example.com', password_hash: hash,
    role_id: 'role-super-admin', status: 'active',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
  })
}

// ── Password Strength Validation ─────────────────────────────

describe('validatePasswordStrength', () => {
  it('passes for a strong password', () => {
    expect(() => validatePasswordStrength('Secret123')).not.toThrow()
  })

  it('fails for empty string', () => {
    expect(() => validatePasswordStrength('')).toThrow(ValidationError)
  })

  it('fails for less than 8 characters', () => {
    expect(() => validatePasswordStrength('Ab1')).toThrow(ValidationError)
  })

  it('fails for no uppercase letter', () => {
    expect(() => validatePasswordStrength('secret123')).toThrow(ValidationError)
  })

  it('fails for no digit', () => {
    expect(() => validatePasswordStrength('SecretABC')).toThrow(ValidationError)
  })

  it('reports ALL failures — not just the first one', () => {
    try {
      validatePasswordStrength('ab') // too short, no uppercase, no digit
      expect.fail('Should have thrown')
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError)
      const e = err as ValidationError
      // The errors.password message should mention multiple requirements
      expect(e.errors.password).toContain('uppercase')
      expect(e.errors.password).toContain('number')
    }
  })

  it('error message contains all missing requirements', () => {
    try {
      validatePasswordStrength('short')
    } catch (err) {
      const e = err as ValidationError
      // 'short' fails: length < 8, no uppercase, no digit
      const msg = e.message
      expect(msg).toContain('8 characters')
      expect(msg).toContain('uppercase')
      expect(msg).toContain('number')
    }
  })
})

// ── Login Throttle ────────────────────────────────────────────

describe('AuthService — login throttle', () => {
  let db: InMemoryAdapter
  let auth: AuthService
  let settings: SettingsService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    settings = new SettingsService(db)
    const audit = new AuditService(db)
    auth = new AuthService(db, audit, settings)
    await seedUserWithHash(db, auth)
  })

  it('succeeds with correct credentials', async () => {
    const user = await auth.login('alice', 'Secret123')
    expect(user.username).toBe('alice')
  })

  it('throws UnauthorizedError for wrong password', async () => {
    await expect(auth.login('alice', 'wrongpassword')).rejects.toThrow(UnauthorizedError)
  })

  it('throws UnauthorizedError for non-existent user', async () => {
    await expect(auth.login('nonexistent', 'Secret123')).rejects.toThrow(UnauthorizedError)
  })

  it('locks account after 5 failed attempts', async () => {
    // 5 failed attempts
    for (let i = 0; i < 5; i++) {
      await expect(auth.login('alice', 'wrong')).rejects.toThrow(UnauthorizedError)
    }
    // 6th attempt — should be throttled
    await expect(auth.login('alice', 'Secret123')).rejects.toThrow(
      /temporarily locked/i,
    )
  })

  it('allows login after successful auth (throttle reset)', async () => {
    // 2 failed attempts (not yet locked)
    await expect(auth.login('alice', 'wrong')).rejects.toThrow(UnauthorizedError)
    await expect(auth.login('alice', 'wrong')).rejects.toThrow(UnauthorizedError)
    // Correct password — resets the counter
    const user = await auth.login('alice', 'Secret123')
    expect(user.username).toBe('alice')
    // 2 more failures after reset — should NOT be locked
    await expect(auth.login('alice', 'wrong')).rejects.toThrow(UnauthorizedError)
    await expect(auth.login('alice', 'wrong')).rejects.toThrow(UnauthorizedError)
    // Can still login correctly
    await expect(auth.login('alice', 'Secret123')).resolves.toBeDefined()
  })

  it('throttle is per-username — different user is not affected', async () => {
    // Seed a second user
    const hash = await auth.hashPassword('Other456')
    db.seed('users', {
      id: 'user-2', username: 'bob', fullname: 'Bob Jones',
      email: 'bob@example.com', password_hash: hash,
      role_id: 'role-cashier', status: 'active',
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
    })

    // Lock alice
    for (let i = 0; i < 5; i++) {
      await expect(auth.login('alice', 'wrong')).rejects.toThrow(UnauthorizedError)
    }

    // Bob should still be able to login
    const user = await auth.login('bob', 'Other456')
    expect(user.username).toBe('bob')
  })

  it('deactivated user gets ForbiddenError, not throttled', async () => {
    db.seed('users', {
      id: 'user-disabled', username: 'disabled', fullname: 'Disabled User',
      email: 'd@example.com', password_hash: 'any',
      role_id: 'role-cashier', status: 'inactive',
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
    })
    // Multiple attempts on deactivated user — no throttle
    for (let i = 0; i < 6; i++) {
      await expect(auth.login('disabled', 'any')).rejects.toThrow(ForbiddenError)
    }
  })
})

// ── Duplicate Username Prevention ────────────────────────────

describe('UserService — duplicate username', () => {
  let db: InMemoryAdapter
  let userService: UserService
  let auth: AuthService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    const audit = new AuditService(db)
    const settings = new SettingsService(db)
    auth = new AuthService(db, audit, settings)
    const userRepo = new UserRepository(db)
    userService = new UserService(userRepo, auth, audit)
  })

  it('creates user successfully with unique username', async () => {
    const user = await userService.create({
      username: 'newuser', fullname: 'New User', email: 'new@example.com',
      password: 'Secret123', roleId: 'role-cashier',
    })
    expect(user.username).toBe('newuser')
  })

  it('throws ConflictError for duplicate username', async () => {
    await userService.create({
      username: 'dupuser', fullname: 'First', email: 'first@example.com',
      password: 'Secret123', roleId: 'role-cashier',
    })
    await expect(userService.create({
      username: 'dupuser', fullname: 'Second', email: 'second@example.com',
      password: 'Secret123', roleId: 'role-cashier',
    })).rejects.toThrow(ConflictError)
  })

  it('username comparison is case-insensitive', async () => {
    await userService.create({
      username: 'Admin', fullname: 'Admin User', email: 'admin@example.com',
      password: 'Secret123', roleId: 'role-cashier',
    })
    await expect(userService.create({
      username: 'ADMIN', fullname: 'Admin User 2', email: 'admin2@example.com',
      password: 'Secret123', roleId: 'role-cashier',
    })).rejects.toThrow(ConflictError)
  })
})

// ── Permission Guard ─────────────────────────────────────────

describe('PermissionGuard', () => {
  let db: InMemoryAdapter
  let auth: AuthService
  let guard: PermissionGuard

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    const audit = new AuditService(db)
    const settings = new SettingsService(db)
    auth = new AuthService(db, audit, settings)
    guard = new PermissionGuard(auth)
    await seedUserWithHash(db, auth)
  })

  it('requireAuthenticated() throws when not logged in', async () => {
    await expect(guard.requireAuthenticated()).rejects.toThrow(UnauthorizedError)
  })

  it('requireAuthenticated() passes when logged in', async () => {
    await auth.login('alice', 'Secret123')
    await expect(guard.requireAuthenticated()).resolves.toBeUndefined()
  })

  it('requirePermission() throws when not logged in', async () => {
    await expect(guard.requirePermission('users', 'create')).rejects.toThrow(UnauthorizedError)
  })

  it('requirePermission() allows Super Admin to pass any permission check', async () => {
    // alice has role-super-admin — hasPermission() returns true for all
    await auth.login('alice', 'Secret123')
    // No role_permissions rows needed — Super Admin bypasses
    await expect(guard.requirePermission('users', 'delete')).resolves.toBeUndefined()
  })

  it('requirePermission() throws ForbiddenError for Cashier without permission', async () => {
    // Create a cashier user
    const hash = await auth.hashPassword('Cashier123')
    db.seed('users', {
      id: 'user-cashier', username: 'cashier1', fullname: 'Cashier One',
      email: 'c@example.com', password_hash: hash,
      role_id: 'role-cashier', status: 'active',
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
    })
    // No permissions seeded for role-cashier on 'users'
    await auth.login('cashier1', 'Cashier123')
    await expect(guard.requirePermission('users', 'delete')).rejects.toThrow(ForbiddenError)
  })

  it('requirePermission() allows when permission row grants access', async () => {
    const hash = await auth.hashPassword('Manager123')
    db.seed('users', {
      id: 'user-mgr', username: 'manager1', fullname: 'Manager',
      email: 'm@example.com', password_hash: hash,
      role_id: 'role-cashier', status: 'active',
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
    })
    // Grant can_view on 'orders' for cashier
    db.seed('role_permissions', {
      id: 'rp-1', role_id: 'role-cashier', menu_code: 'orders',
      can_view: 1, can_create: 0, can_edit: 0, can_delete: 0, can_configure: 0,
      created_at: '', updated_at: '',
    })
    await auth.login('manager1', 'Manager123')
    await expect(guard.requirePermission('orders', 'view')).resolves.toBeUndefined()
  })
})

// ── resetPassword requiresActorId ────────────────────────────

describe('UserService.resetPassword — requires actorId', () => {
  let db: InMemoryAdapter
  let userService: UserService
  let auth: AuthService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    const audit = new AuditService(db)
    const settings = new SettingsService(db)
    auth = new AuthService(db, audit, settings)
    const userRepo = new UserRepository(db)
    userService = new UserService(userRepo, auth, audit)
    await seedUserWithHash(db, auth)
  })

  it('throws ForbiddenError when actorId is not provided', async () => {
    await expect(
      userService.resetPassword('user-1', 'NewSecret456'),
    ).rejects.toThrow(ForbiddenError)
  })

  it('succeeds when actorId is provided', async () => {
    await expect(
      userService.resetPassword('user-1', 'NewSecret456', 'user-admin', 'Admin'),
    ).resolves.toBeUndefined()
  })
})

// ── Self-deactivation Prevention ─────────────────────────────

describe('UserService.setStatus — cannot deactivate self', () => {
  let db: InMemoryAdapter
  let userService: UserService
  let auth: AuthService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    const audit = new AuditService(db)
    const settings = new SettingsService(db)
    auth = new AuthService(db, audit, settings)
    const userRepo = new UserRepository(db)
    userService = new UserService(userRepo, auth, audit)
    await seedUserWithHash(db, auth)
  })

  it('throws ForbiddenError when user tries to deactivate themselves', async () => {
    await expect(
      userService.setStatus('user-1', 'inactive', 'user-1'),
    ).rejects.toThrow(ForbiddenError)
  })

  it('allows admin to deactivate another user', async () => {
    db.seed('users', {
      id: 'user-2', username: 'bob', fullname: 'Bob',
      email: 'bob@example.com', password_hash: 'x',
      role_id: 'role-cashier', status: 'active',
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
    })
    const updated = await userService.setStatus('user-2', 'inactive', 'user-1')
    expect(updated.status).toBe('inactive')
  })
})

// ── Audit Log Integrity ──────────────────────────────────────

describe('AuditService — append-only guarantee', () => {
  let db: InMemoryAdapter
  let audit: AuditService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    audit = new AuditService(db)
  })

  it('log() always INSERTs — never UPDATEs existing entries', async () => {
    const executeSpy = vi.spyOn(db, 'execute')

    await audit.log({
      entity: 'User', action: 'LOGIN', description: 'Login event',
    })

    // All calls to execute() should be INSERT statements only
    const calls = executeSpy.mock.calls.map(c => (c[0] as string).trim().toUpperCase())
    const hasUpdate = calls.some(sql => sql.startsWith('UPDATE') || sql.startsWith('DELETE'))
    expect(hasUpdate).toBe(false)
    const hasInsert = calls.some(sql => sql.startsWith('INSERT'))
    expect(hasInsert).toBe(true)
  })

  it('log() generates unique IDs for each entry', async () => {
    await audit.log({ entity: 'Order', action: 'CREATE', description: 'Order 1' })
    await audit.log({ entity: 'Order', action: 'CREATE', description: 'Order 2' })
    await audit.log({ entity: 'Payment', action: 'PAYMENT', description: 'Pay 1' })

    const rows = await db.query('SELECT * FROM audit_logs')
    const ids = rows.map(r => (r as { id: string }).id)
    const unique = new Set(ids)
    expect(unique.size).toBe(ids.length)
  })
})

// ── Business Rule Security Boundaries ───────────────────────

describe('Business rule — calculateChange', () => {
  it('throws when receivedAmount is less than grandTotal', () => {
    expect(() => calculateChange(10000, 5000)).toThrow(BusinessRuleError)
  })

  it('allows exact payment (zero change)', () => {
    expect(calculateChange(10000, 10000)).toBe(0)
  })

  it('calculates correct change', () => {
    expect(calculateChange(10000, 15000)).toBe(5000)
  })
})

describe('Business rule — validateStockDeduction', () => {
  it('throws when quantity is zero', () => {
    expect(() => validateStockDeduction(10, 0)).toThrow(ValidationError)
  })

  it('throws when quantity is negative', () => {
    expect(() => validateStockDeduction(10, -5)).toThrow(ValidationError)
  })

  it('throws when stock is insufficient', () => {
    expect(() => validateStockDeduction(3, 5)).toThrow(BusinessRuleError)
  })

  it('passes when stock equals quantity', () => {
    expect(() => validateStockDeduction(5, 5)).not.toThrow()
  })
})

describe('Business rule — validateQrisNotExpired', () => {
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

// ── SQL Injection Prevention ──────────────────────────────────

describe('Input sanitization — parameterized queries', () => {
  let db: InMemoryAdapter
  let auth: AuthService
  let settings: SettingsService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    const audit = new AuditService(db)
    settings = new SettingsService(db)
    auth = new AuthService(db, audit, settings)
    await seedUserWithHash(db, auth)
  })

  it("SQL injection attempt in username does not bypass auth", async () => {
    // Classic injection: username = "' OR '1'='1"
    // With parameterized queries this is treated as a literal string — no user found
    await expect(
      auth.login("' OR '1'='1", 'anypassword'),
    ).rejects.toThrow(UnauthorizedError)
  })

  it("SQL injection attempt with comment does not bypass auth", async () => {
    await expect(
      auth.login("alice'--", 'anypassword'),
    ).rejects.toThrow(UnauthorizedError)
  })

  it("Union injection attempt does not return data", async () => {
    await expect(
      auth.login("alice' UNION SELECT * FROM users--", 'anypassword'),
    ).rejects.toThrow(UnauthorizedError)
  })
})

// ── Session Validation ───────────────────────────────────────

describe('AuthService — session lifecycle', () => {
  let db: InMemoryAdapter
  let auth: AuthService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedRole(db)
    const audit = new AuditService(db)
    const settings = new SettingsService(db)
    auth = new AuthService(db, audit, settings)
    await seedUserWithHash(db, auth)
  })

  it('getCurrentUser() returns null before login', async () => {
    const user = await auth.getCurrentUser()
    expect(user).toBeNull()
  })

  it('getCurrentUser() returns user after login', async () => {
    await auth.login('alice', 'Secret123')
    const user = await auth.getCurrentUser()
    expect(user).not.toBeNull()
    expect(user?.username).toBe('alice')
  })

  it('getCurrentUser() returns null after logout', async () => {
    await auth.login('alice', 'Secret123')
    await auth.logout()
    const user = await auth.getCurrentUser()
    expect(user).toBeNull()
  })

  it('logout() marks session inactive in database', async () => {
    await auth.login('alice', 'Secret123')
    const user = auth['currentSession']
    const sessionId = user?.sessionId
    await auth.logout()

    const rows = await db.query<{ is_active: number | string }>(
      'SELECT * FROM user_sessions WHERE id = ?',
      [sessionId],
    )
    // InMemoryAdapter stores numbers as strings from literal SQL SET values
    expect(Number(rows[0]?.is_active)).toBe(0)
  })

  it('hasPermission() returns false when not logged in', async () => {
    const allowed = await auth.hasPermission('orders', 'create')
    expect(allowed).toBe(false)
  })
})
