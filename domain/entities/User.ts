// ============================================================
// Domain Entities — User & Auth
// ============================================================

export type UserStatus = 'active' | 'inactive'

export interface User {
  id: string
  username: string
  fullname: string
  email: string
  passwordHash: string
  roleId: string
  roleName?: string   // joined field — not stored on user row
  status: UserStatus
  createdAt: string   // ISO 8601
  updatedAt: string
  deletedAt?: string  // soft delete
}

export interface Role {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
}

export interface Menu {
  id: string
  code: string        // unique identifier used in permission checks
  name: string
  route: string
  icon: string
  group: string
  sortOrder: number
  description: string
  isEnabled: boolean
  isPublic: boolean   // visible without authentication
  createdAt: string
  updatedAt: string
}

export interface RolePermission {
  id: string
  roleId: string
  menuCode: string
  canView: boolean
  canCreate: boolean
  canEdit: boolean
  canDelete: boolean
  canConfigure: boolean
  updatedAt: string
}

export interface UserSession {
  id: string
  userId: string
  username?: string   // joined
  fullname?: string   // joined
  roleName?: string   // joined
  deviceInfo: string
  createdAt: string
  lastSeenAt: string
  isActive: boolean
  expiresAt: string
}

export interface AuditLog {
  id: string
  timestamp: string
  source: string
  userId?: string
  userName?: string
  entity: string
  action: string
  description: string
  entityId?: string
  beforeValue?: string  // JSON string
  afterValue?: string   // JSON string
}
