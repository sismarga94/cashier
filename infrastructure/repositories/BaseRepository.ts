// ============================================================
// Base Repository
// Shared query-builder helpers used by all concrete repositories.
// Repositories must NEVER be called from Vue components directly —
// only from Application Services.
// ============================================================
import type { IDatabaseAdapter, PaginationParams, PaginatedResult } from '~/domain/interfaces/index'
import { DatabaseError } from '~/domain/errors/DomainErrors'

export abstract class BaseRepository<T extends { id: string }> {
  constructor(protected readonly db: IDatabaseAdapter) {}

  protected abstract readonly tableName: string

  // ── Helpers ───────────────────────────────────────────────

  /** Map snake_case DB row → camelCase entity */
  protected abstract mapRow(row: Record<string, unknown>): T

  protected now(): string {
    return new Date().toISOString()
  }

  async findById(id: string): Promise<T | null> {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT * FROM ${this.tableName} WHERE id = ?`,
      [id],
    )
    return rows[0] ? this.mapRow(rows[0]) : null
  }

  async exists(id: string): Promise<boolean> {
    const row = await this.findById(id)
    return row !== null
  }

  async delete(id: string): Promise<void> {
    await this.db.execute(
      `DELETE FROM ${this.tableName} WHERE id = ?`,
      [id],
    )
  }

  /** Build paginated SELECT with optional search and sort */
  protected async paginate<R extends Record<string, unknown>>(
    params: PaginationParams,
    baseSelect: string,
    searchColumns: string[] = [],
    extraConditions: string[] = [],
    extraParams: unknown[] = [],
  ): Promise<PaginatedResult<T>> {
    const conditions: string[] = [...extraConditions]
    const qParams: unknown[] = [...extraParams]

    if (params.search && searchColumns.length > 0) {
      const searchLike = `%${params.search}%`
      conditions.push(`(${searchColumns.map(c => `${c} LIKE ?`).join(' OR ')})`)
      searchColumns.forEach(() => qParams.push(searchLike))
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const sortBy = params.sortBy ?? 'created_at'
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const limit = params.limit
    const offset = (params.page - 1) * params.limit

    const countRows = await this.db.query<{ total: number }>(
      `SELECT COUNT(*) as total FROM (${baseSelect} ${where})`,
      qParams,
    )
    const total = countRows[0]?.total ?? 0

    const rows = await this.db.query<R>(
      `${baseSelect} ${where} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
      [...qParams, limit, offset],
    )

    return {
      data: rows.map(r => this.mapRow(r as Record<string, unknown>)),
      total,
      page: params.page,
      limit,
      totalPages: Math.ceil(total / limit),
    }
  }

  /** Safe guard: throw DatabaseError if db not ready */
  protected assertDb(): void {
    if (!this.db.isReady) {
      throw new DatabaseError(`Database not initialized (repository: ${this.tableName})`)
    }
  }
}
