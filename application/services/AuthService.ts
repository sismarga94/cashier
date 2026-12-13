// ============================================================
// Auth Service
// Local authentication — no network required.
// Uses bcrypt-ts for password hashing (pure TS, no Node crypto).
// Sessions stored in SQLite / IndexedDB via user_sessions table.
// ============================================================
import { hash as bcryptHash, compare as bcryptCompare } from 'bcrypt-ts'
import { v4 as uuidv4 } from 'uuid'
import { Preferences } from '@capacitor/preferences'
import type { IDatabaseAdapter, ISessionService, SessionUser, PermissionAction } from '~/domain/interfaces/index'
import type { AuditService } from './AuditService'
import type { SettingsService } from './SettingsService'
import { UnauthorizedError, NotFoundError, ForbiddenError, ValidationError } from '~/domain/errors/DomainErrors'
import { validatePasswordStrength } from '~/domain/rules/businessRules'
import { platformDetector } from '~/infrastructure/platform/PlatformDetector'

const SESSION_KEY = 'pos_session_id'
const BCRYPT_ROUNDS = 10

// ── Throttle constants ───────────────────────────────────────
// Brute-force throttle: 5 failed attempts → 15-minute lockout.
// Throttle state is per-instance so each AuthService (and each
// unit test) has an independent counter.
// NOTE: Application-level guard only. Physical device owners with
//       root access can bypass by clearing app data.
const MAX_ATTEMPTS = 5
const LOCKOUT_MS   = 15 * 60 * 1000 // 15 minutes

interface ThrottleEntry {
  attempts: number
  lockedUntil: number | null
}

interface DbUser {
  id: string
  username: string
  fullname: string
  email: string
  password_hash: string
  role_id: string
  status: string
}

interface DbRole {
  id: string
  name: string
}

interface DbPermission {
  can_view: number
  can_create: number
  can_edit: number
  can_delete: number
  can_configure: number
}

interface DbSession {
  id: string
  user_id: string
  device_info: string
  created_at: string
  last_seen_at: string
  is_active: number
  expires_at: string
}

export class AuthService implements ISessionService {
  private currentSession: SessionUser | null = null

  // Per-instance throttle map — isolated per AuthService instance (and per test)
  private readonly loginThrottle = new Map<string, ThrottleEntry>()

  constructor(
    private readonly db: IDatabaseAdapter,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  // ── Throttle helpers ─────────────────────────────────────────

  private checkThrottle(username: string): void {
    const entry = this.loginThrottle.get(username)
    if (!entry) return
    // Lockout period expired — auto-reset
    if (entry.lockedUntil && Date.now() >= entry.lockedUntil) {
      this.loginThrottle.delete(username)
      return
    }
    if (entry.lockedUntil && Date.now() < entry.lockedUntil) {
      const remaining = Math.ceil((entry.lockedUntil - Date.now()) / 60000)
      throw new Error(`THROTTLED:${remaining}`)
    }
  }

  private recordFailedAttempt(username: string): void {
    const entry = this.loginThrottle.get(username) ?? { attempts: 0, lockedUntil: null }
    entry.attempts += 1
    if (entry.attempts >= MAX_ATTEMPTS) {
      entry.lockedUntil = Date.now() + LOCKOUT_MS
    }
    this.loginThrottle.set(username, entry)
  }

  private clearLoginThrottle(username: string): void {
    this.loginThrottle.delete(username)
  }

  // --- ISessionService implementation ---

  async getCurrentUser(): Promise<SessionUser | null> {
    if (this.currentSession) return this.currentSession

    // Try to restore session from persistent storage
    const sessionId = await this.loadSessionId()
    if (!sessionId) return null

    return this.restoreSession(sessionId)
  }

  async hasPermission(menuCode: string, action: PermissionAction): Promise<boolean> {
    const user = await this.getCurrentUser()
    if (!user) return false

    // Super Admin bypasses all permission checks
    const rows = await this.db.query<{ name: string }>(
      'SELECT name FROM roles WHERE id = ?',
      [user.roleId],
    )
    if (rows[0]?.name === 'Super Admin') return true

    const col = {
      view:      'can_view',
      create:    'can_create',
      edit:      'can_edit',
      delete:    'can_delete',
      configure: 'can_configure',
    }[action]

    const perms = await this.db.query<DbPermission>(
      `SELECT ${col} FROM role_permissions WHERE role_id = ? AND menu_code = ?`,
      [user.roleId, menuCode],
    )

    return (perms[0]?.[col as keyof DbPermission] ?? 0) === 1
  }

  async invalidate(): Promise<void> {
    if (!this.currentSession) return
    await this.logout(this.currentSession.sessionId)
  }

  // --- Login / Logout ---

  async login(username: string, password: string, rememberMe = false): Promise<SessionUser> {
    if (!username?.trim() || !password) {
      throw new ValidationError('Username and password are required', {
        username: !username?.trim() ? 'Required' : '',
        password: !password ? 'Required' : '',
      })
    }

    const normalizedUsername = username.trim().toLowerCase()

    // ── Throttle check ───────────────────────────────────────
    try {
      this.checkThrottle(normalizedUsername)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.startsWith('THROTTLED:')) {
        const remaining = msg.split(':')[1]
        throw new UnauthorizedError(
          `Account temporarily locked due to too many failed attempts. Try again in ${remaining} minute(s).`,
        )
      }
      throw err
    }

    const users = await this.db.query<DbUser>(
      'SELECT id, username, fullname, email, password_hash, role_id, status FROM users WHERE username = ? AND deleted_at IS NULL',
      [normalizedUsername],
    )

    const user = users[0]
    if (!user) {
      this.recordFailedAttempt(normalizedUsername)
      throw new UnauthorizedError('Invalid username or password')
    }

    if (user.status !== 'active') {
      // Don't throttle on deactivated — different error path
      throw new ForbiddenError('Your account has been deactivated. Please contact administrator.')
    }

    const passwordMatch = await bcryptCompare(password, user.password_hash)
    if (!passwordMatch) {
      this.recordFailedAttempt(normalizedUsername)
      throw new UnauthorizedError('Invalid username or password')
    }

    // Successful login — clear throttle
    this.clearLoginThrottle(normalizedUsername)

    // Load role
    const roles = await this.db.query<DbRole>(
      'SELECT id, name FROM roles WHERE id = ?',
      [user.role_id],
    )
    const role = roles[0]
    if (!role) {
      throw new NotFoundError('Role', user.role_id)
    }

    // Create session
    const sessionId = uuidv4()
    const timeoutHours = await this.settings.getNumber('session_timeout_hours', 8)
    const expiresAt = new Date(Date.now() + timeoutHours * 60 * 60 * 1000).toISOString()
    const now = new Date().toISOString()
    const deviceInfo = this.getDeviceInfo()

    await this.db.execute(
      `INSERT INTO user_sessions (id, user_id, device_info, created_at, last_seen_at, is_active, expires_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
      [sessionId, user.id, deviceInfo, now, now, expiresAt],
    )

    const sessionUser: SessionUser = {
      userId:    user.id,
      username:  user.username,
      fullname:  user.fullname,
      roleId:    role.id,
      roleName:  role.name,
      sessionId,
    }

    this.currentSession = sessionUser
    await this.persistSessionId(sessionId, rememberMe)

    await this.audit.log({
      userId:      user.id,
      userName:    user.username,
      entity:      'UserSession',
      action:      'LOGIN',
      description: `User "${user.username}" logged in`,
      entityId:    sessionId,
    })

    return sessionUser
  }

  async logout(sessionId?: string): Promise<void> {
    const sid = sessionId ?? this.currentSession?.sessionId
    if (!sid) return

    const user = this.currentSession

    await this.db.execute(
      'UPDATE user_sessions SET is_active = 0, last_seen_at = ? WHERE id = ?',
      [new Date().toISOString(), sid],
    )

    this.currentSession = null
    await this.clearPersistedSessionId()

    if (user) {
      await this.audit.log({
        userId:      user.userId,
        userName:    user.username,
        entity:      'UserSession',
        action:      'LOGOUT',
        description: `User "${user.username}" logged out`,
        entityId:    sid,
      })
    }
  }

  // --- Password ---

  async hashPassword(password: string): Promise<string> {
    return bcryptHash(password, BCRYPT_ROUNDS)
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const users = await this.db.query<DbUser>(
      'SELECT id, username, password_hash FROM users WHERE id = ? AND deleted_at IS NULL',
      [userId],
    )
    const user = users[0]
    if (!user) throw new NotFoundError('User', userId)

    const match = await bcryptCompare(currentPassword, user.password_hash)
    if (!match) {
      throw new ValidationError('Current password is incorrect', { currentPassword: 'Incorrect password' })
    }

    validatePasswordStrength(newPassword)

    const newHash = await bcryptHash(newPassword, BCRYPT_ROUNDS)
    await this.db.execute(
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
      [newHash, new Date().toISOString(), userId],
    )

    await this.audit.log({
      userId:      user.id,
      userName:    user.username,
      entity:      'User',
      action:      'PASSWORD_CHANGE',
      description: `Password changed for user "${user.username}"`,
      entityId:    userId,
    })
  }

  // --- Session helpers ---

  private async restoreSession(sessionId: string): Promise<SessionUser | null> {
    const rows = await this.db.query<DbSession>(
      'SELECT * FROM user_sessions WHERE id = ? AND is_active = 1',
      [sessionId],
    )
    const session = rows[0]
    if (!session) return null

    // Check expiry
    if (new Date(session.expires_at) < new Date()) {
      await this.db.execute(
        'UPDATE user_sessions SET is_active = 0 WHERE id = ?',
        [sessionId],
      )
      await this.clearPersistedSessionId()
      return null
    }

    const users = await this.db.query<DbUser>(
      'SELECT id, username, fullname, role_id, status FROM users WHERE id = ? AND deleted_at IS NULL',
      [session.user_id],
    )
    const user = users[0]
    if (!user || user.status !== 'active') return null

    const roles = await this.db.query<DbRole>(
      'SELECT id, name FROM roles WHERE id = ?',
      [user.role_id],
    )
    const role = roles[0]
    if (!role) return null

    // Update last seen
    await this.db.execute(
      'UPDATE user_sessions SET last_seen_at = ? WHERE id = ?',
      [new Date().toISOString(), sessionId],
    )

    this.currentSession = {
      userId:    user.id,
      username:  user.username,
      fullname:  user.fullname,
      roleId:    role.id,
      roleName:  role.name,
      sessionId: session.id,
    }

    return this.currentSession
  }

  private async persistSessionId(sessionId: string, rememberMe: boolean): Promise<void> {
    if (platformDetector.isAndroid()) {
      // On Android, Preferences are always persisted (Capacitor Preferences uses
      // SharedPreferences under the hood). rememberMe only affects whether we
      // persist across installs, but for a local app we always persist.
      await Preferences.set({ key: SESSION_KEY, value: sessionId })
    } else if (rememberMe) {
      // Browser + rememberMe: persist across tabs and browser restarts
      localStorage.setItem(SESSION_KEY, sessionId)
    } else {
      // Browser + no rememberMe: session lives for the tab lifetime only
      sessionStorage.setItem(SESSION_KEY, sessionId)
    }
  }

  private async loadSessionId(): Promise<string | null> {
    if (platformDetector.isAndroid()) {
      const result = await Preferences.get({ key: SESSION_KEY })
      return result.value
    } else {
      // Check sessionStorage first (non-remember session), then localStorage (remember-me session)
      return sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY)
    }
  }

  private async clearPersistedSessionId(): Promise<void> {
    if (platformDetector.isAndroid()) {
      await Preferences.remove({ key: SESSION_KEY })
    } else {
      localStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(SESSION_KEY)
    }
  }

  private getDeviceInfo(): string {
    if (typeof navigator === 'undefined') return 'unknown'
    return navigator.userAgent.substring(0, 200)
  }
}
