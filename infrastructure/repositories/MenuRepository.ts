// ============================================================
// Menu Repository
// ============================================================
import { v4 as uuidv4 } from 'uuid'
import { BaseRepository } from './BaseRepository'
import type { Menu } from '~/domain/entities/User'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { ConflictError, NotFoundError } from '~/domain/errors/DomainErrors'

interface DbMenu {
  id: string; code: string; name: string; route: string; icon: string
  group: string; sort_order: number; description: string
  is_enabled: number; is_public: number; created_at: string; updated_at: string
}

export class MenuRepository extends BaseRepository<Menu> {
  protected readonly tableName = 'menus'

  protected mapRow(row: Record<string, unknown>): Menu {
    const r = row as DbMenu
    return {
      id: r.id, code: r.code, name: r.name, route: r.route, icon: r.icon,
      group: r.group, sortOrder: r.sort_order, description: r.description,
      isEnabled: r.is_enabled === 1, isPublic: r.is_public === 1,
      createdAt: r.created_at, updatedAt: r.updated_at,
    }
  }

  async findAll(): Promise<Menu[]> {
    const rows = await this.db.query<DbMenu>('SELECT * FROM menus ORDER BY sort_order ASC, name ASC')
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findEnabled(): Promise<Menu[]> {
    const rows = await this.db.query<DbMenu>('SELECT * FROM menus WHERE is_enabled = 1 ORDER BY sort_order ASC')
    return rows.map(r => this.mapRow(r as Record<string, unknown>))
  }

  async findByCode(code: string): Promise<Menu | null> {
    const rows = await this.db.query<DbMenu>('SELECT * FROM menus WHERE code = ?', [code])
    return rows[0] ? this.mapRow(rows[0] as Record<string, unknown>) : null
  }

  async isCodeTaken(code: string, excludeId?: string): Promise<boolean> {
    const params: unknown[] = [code]
    const clause = excludeId ? ' AND id != ?' : ''
    if (excludeId) params.push(excludeId)
    const rows = await this.db.query<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM menus WHERE code = ?${clause}`, params)
    return (rows[0]?.cnt ?? 0) > 0
  }

  async findGroups(): Promise<string[]> {
    const rows = await this.db.query<{ group: string }>(
      `SELECT DISTINCT "group" FROM menus WHERE is_enabled = 1 ORDER BY "group" ASC`,
    )
    return rows.map(r => r.group).filter(Boolean)
  }

  async save(menu: Omit<Menu, 'id' | 'createdAt' | 'updatedAt'>): Promise<Menu> {
    if (await this.isCodeTaken(menu.code)) throw new ConflictError(`Menu code "${menu.code}" already exists`)
    const now = this.now(); const id = uuidv4()
    await this.db.execute(
      `INSERT INTO menus (id, code, name, route, icon, "group", sort_order, description, is_enabled, is_public, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, menu.code.toUpperCase(), menu.name, menu.route, menu.icon, menu.group,
       menu.sortOrder, menu.description, menu.isEnabled ? 1 : 0, menu.isPublic ? 1 : 0, now, now],
    )
    return (await this.findById(id))!
  }

  async update(menu: Partial<Menu> & { id: string }): Promise<Menu> {
    const existing = await this.findById(menu.id)
    if (!existing) throw new NotFoundError('Menu', menu.id)
    if (menu.code && menu.code !== existing.code && await this.isCodeTaken(menu.code, menu.id)) {
      throw new ConflictError(`Menu code "${menu.code}" already exists`)
    }
    await this.db.execute(
      `UPDATE menus SET name = ?, route = ?, icon = ?, "group" = ?, sort_order = ?,
       description = ?, is_enabled = ?, is_public = ?, updated_at = ? WHERE id = ?`,
      [menu.name ?? existing.name, menu.route ?? existing.route, menu.icon ?? existing.icon,
       menu.group ?? existing.group, menu.sortOrder ?? existing.sortOrder,
       menu.description ?? existing.description,
       (menu.isEnabled ?? existing.isEnabled) ? 1 : 0,
       (menu.isPublic  ?? existing.isPublic)  ? 1 : 0,
       this.now(), menu.id],
    )
    return (await this.findById(menu.id))!
  }

  async findPaginated(params: PaginationParams): Promise<PaginatedResult<Menu>> {
    return this.paginate<DbMenu>(params, 'SELECT * FROM menus', ['name', 'code', '"group"'])
  }
}
