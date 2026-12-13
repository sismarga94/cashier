// ============================================================
// Role Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Role, RolePermission } from '~/domain/entities/User'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { ConflictError, NotFoundError, BusinessRuleError } from '~/domain/errors/DomainErrors'

interface DbRole { id: string; name: string; description: string; created_at: string; updated_at: string }
interface DbPermission {
  id: string; role_id: string; menu_code: string
  can_view: number; can_create: number; can_edit: number; can_delete: number; can_configure: number
  updated_at: string
}

export class RoleRepository extends BaseRepository<Role> {
  protected readonly tableName = 'roles'

  protected mapRow(row: Record<string, unknown>): Role {
    const r = row as DbRole
    return { id: r.id, name: r.name, description: r.description, createdAt: r.created_at, updatedAt: r.updated_at }
  }

  async findAll(): Promise<Role[]> {
    const rows = await this.db.query<DbRole>('SELECT * FROM roles ORDER BY name ASC')
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findByName(name: string): Promise<Role | null> {
    const rows = await this.db.query<DbRole>('SELECT * FROM roles WHERE name = ?', [name])
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async isNameTaken(name: string, excludeId?: string): Promise<boolean> {
    // Simple single-table query — no JOIN needed
    const all = await this.db.query<{ id: string; name: string }>('SELECT id, name FROM roles')
    return all.some(r => r.name === name && (!excludeId || r.id !== excludeId))
  }

  async isInUse(id: string): Promise<boolean> {
    const all = await this.db.query<{ role_id: string; deleted_at: string | null }>('SELECT role_id, deleted_at FROM users')
    return all.some(r => r.role_id === id && r.deleted_at == null)
  }

  async save(role: Omit<Role, 'id' | 'createdAt' | 'updatedAt'>): Promise<Role> {
    if (await this.isNameTaken(role.name)) throw new ConflictError(`Role "${role.name}" already exists`)
    const now = this.now(); const id = uuidv4()
    await this.db.execute(
      'INSERT INTO roles (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [id, role.name, role.description, now, now],
    )
    return (await this.findById(id))!
  }

  async update(role: Partial<Role> & { id: string }): Promise<Role> {
    const existing = await this.findById(role.id)
    if (!existing) throw new NotFoundError('Role', role.id)
    if (role.name && role.name !== existing.name && await this.isNameTaken(role.name, role.id)) {
      throw new ConflictError(`Role "${role.name}" already exists`)
    }
    await this.db.execute(
      'UPDATE roles SET name = ?, description = ?, updated_at = ? WHERE id = ?',
      [role.name ?? existing.name, role.description ?? existing.description, this.now(), role.id],
    )
    return (await this.findById(role.id))!
  }

  async delete(id: string): Promise<void> {
    if (await this.isInUse(id)) throw new BusinessRuleError('Cannot delete role that is assigned to users', 'ROLE_IN_USE')
    await this.db.execute('DELETE FROM role_permissions WHERE role_id = ?', [id])
    await this.db.execute('DELETE FROM roles WHERE id = ?', [id])
  }

  async findPaginated(params: PaginationParams): Promise<PaginatedResult<Role>> {
    return this.paginate<DbRole>(params, 'SELECT * FROM roles', ['name', 'description'])
  }

  // ── Permissions ───────────────────────────────────────────

  private mapPermRow(row: Record<string, unknown>): RolePermission {
    const r = row as DbPermission
    return {
      id: r.id, roleId: r.role_id, menuCode: r.menu_code,
      canView: r.can_view === 1, canCreate: r.can_create === 1,
      canEdit: r.can_edit === 1, canDelete: r.can_delete === 1,
      canConfigure: r.can_configure === 1, updatedAt: r.updated_at,
    }
  }

  async getPermissions(roleId: string): Promise<RolePermission[]> {
    const rows = await this.db.query<DbPermission>(
      'SELECT * FROM role_permissions WHERE role_id = ? ORDER BY menu_code', [roleId],
    )
    return rows.map(r => this.mapPermRow(r as Record<string, unknown>))
  }

  async savePermissions(roleId: string, permissions: Array<Omit<RolePermission, 'id' | 'roleId' | 'updatedAt'>>): Promise<void> {
    const now = this.now()
    await this.db.transaction(async (tx) => {
      await tx.execute('DELETE FROM role_permissions WHERE role_id = ?', [roleId])
      for (const p of permissions) {
        await tx.execute(
          `INSERT INTO role_permissions (id, role_id, menu_code, can_view, can_create, can_edit, can_delete, can_configure, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [uuidv4(), roleId, p.menuCode, p.canView ? 1 : 0, p.canCreate ? 1 : 0,
           p.canEdit ? 1 : 0, p.canDelete ? 1 : 0, p.canConfigure ? 1 : 0, now],
        )
      }
    })
  }

  async hasPermission(roleId: string, menuCode: string, action: string): Promise<boolean> {
    const perms = await this.getPermissions(roleId)
    const perm = perms.find(p => p.menuCode === menuCode)
    if (!perm) return false
    const map: Record<string, boolean> = {
      view: perm.canView, create: perm.canCreate, edit: perm.canEdit,
      delete: perm.canDelete, configure: perm.canConfigure,
    }
    return map[action] ?? false
  }
}
