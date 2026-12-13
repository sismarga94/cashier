// ============================================================
// Menu Service
// ============================================================
import type { MenuRepository } from '~/infrastructure/repositories/MenuRepository'
import type { AuditService } from './AuditService'
import type { Menu } from '~/domain/entities/User'
import type { CreateMenuDto, UpdateMenuDto } from '~/application/dto/index'
import type { PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { NotFoundError, ValidationError } from '~/domain/errors/DomainErrors'

export class MenuService {
  constructor(
    private readonly menuRepo: MenuRepository,
    private readonly audit: AuditService,
  ) {}

  async getAll(): Promise<Menu[]> {
    return this.menuRepo.findAll()
  }

  async getEnabled(): Promise<Menu[]> {
    return this.menuRepo.findEnabled()
  }

  async getGroups(): Promise<string[]> {
    return this.menuRepo.findGroups()
  }

  async getPaginated(params: PaginationParams): Promise<PaginatedResult<Menu>> {
    return this.menuRepo.findPaginated(params)
  }

  async getById(id: string): Promise<Menu> {
    const menu = await this.menuRepo.findById(id)
    if (!menu) throw new NotFoundError('Menu', id)
    return menu
  }

  async create(dto: CreateMenuDto, actorId?: string, actorName?: string): Promise<Menu> {
    if (!dto.code?.trim()) throw new ValidationError('Menu code is required', { code: 'Required' })
    if (!dto.name?.trim()) throw new ValidationError('Menu name is required', { name: 'Required' })
    const menu = await this.menuRepo.save(dto)
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'Menu', action: 'CREATE',
      description: `Created menu "${menu.name}" (${menu.code})`, entityId: menu.id,
    })
    return menu
  }

  async update(dto: UpdateMenuDto, actorId?: string, actorName?: string): Promise<Menu> {
    const existing = await this.menuRepo.findById(dto.id)
    if (!existing) throw new NotFoundError('Menu', dto.id)
    const updated = await this.menuRepo.update(dto)
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'Menu', action: 'UPDATE',
      description: `Updated menu "${existing.name}"`, entityId: dto.id,
    })
    return updated
  }

  async delete(id: string, actorId?: string, actorName?: string): Promise<void> {
    const menu = await this.menuRepo.findById(id)
    if (!menu) throw new NotFoundError('Menu', id)
    await this.menuRepo.delete(id)
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'Menu', action: 'DELETE',
      description: `Deleted menu "${menu.name}"`, entityId: id,
    })
  }

  async setEnabled(id: string, enabled: boolean, actorId?: string, actorName?: string): Promise<Menu> {
    const menu = await this.menuRepo.findById(id)
    if (!menu) throw new NotFoundError('Menu', id)
    const updated = await this.menuRepo.update({ id, isEnabled: enabled })
    await this.audit.log({
      userId: actorId, userName: actorName,
      entity: 'Menu', action: 'CONFIG_CHANGE',
      description: `${enabled ? 'Enabled' : 'Disabled'} menu "${menu.name}"`, entityId: id,
    })
    return updated
  }

  /** Build sidebar navigation tree grouped by group name */
  groupBySection(menus: Menu[]): Array<{ name: string; items: Menu[] }> {
    const groups = new Map<string, Menu[]>()
    for (const menu of menus.filter(m => m.isEnabled)) {
      if (!groups.has(menu.group)) groups.set(menu.group, [])
      groups.get(menu.group)!.push(menu)
    }
    return Array.from(groups.entries()).map(([name, items]) => ({ name, items }))
  }
}
