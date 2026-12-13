// ============================================================
// In-Memory Database Adapter for Tests
// Map-based SQL emulator. Supports the SQL patterns used by
// all repositories and services without needing Capacitor.
// ============================================================
import type { IDatabaseAdapter, IQueryResult, ITransaction } from '~/domain/interfaces/index'

type Row = Record<string, unknown>
type Store = Map<string, Row>

export class InMemoryAdapter implements IDatabaseAdapter {
  private stores = new Map<string, Store>()
  private _version = 0
  private _isReady = false

  get isReady(): boolean { return this._isReady }

  async initialize(): Promise<void> { this._isReady = true }

  private getStore(table: string): Store {
    if (!this.stores.has(table)) this.stores.set(table, new Map())
    return this.stores.get(table)!
  }

  async query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
    const table = extractTable(sql)
    if (!table) return []

    const store = this.getStore(table)
    let rows = Array.from(store.values()) as Row[]

    // COUNT(*) with GROUP BY (e.g. countByStatus)
    if (/SELECT\s+\S+,\s*COUNT\(\*\)\s+as\s+\S+\s+FROM/i.test(sql) && /GROUP\s+BY/i.test(sql)) {
      const groupByM = sql.match(/GROUP\s+BY\s+(\w+)/i)
      const groupCol = groupByM ? colName(groupByM[1]) : null
      const countAliasM = sql.match(/COUNT\(\*\)\s+as\s+(\w+)/i)
      const countAlias = countAliasM ? countAliasM[1] : 'cnt'
      const colM = sql.match(/SELECT\s+(\w+)\s*,/i)
      const selCol = colM ? colName(colM[1]) : groupCol

      if (selCol && groupCol) {
        const grouped = new Map<unknown, number>()
        for (const r of rows) {
          const key = r[groupCol]
          grouped.set(key, (grouped.get(key) ?? 0) + 1)
        }
        return Array.from(grouped.entries()).map(([key, count]) => ({
          [selCol]: key,
          [countAlias]: count,
        })) as unknown as T[]
      }
    }

    // COUNT(*) — handle before any filtering
    if (/SELECT\s+COUNT\(\*\)/i.test(sql)) {
      rows = applyWhere(rows, sql, params)
      return [{ total: rows.length } as unknown as T]
    }

    // Apply WHERE conditions
    rows = applyWhere(rows, sql, params)

    // ORDER BY col ASC/DESC (simple single-column sort for ISO date strings)
    const orderByM = sql.match(/ORDER\s+BY\s+(\w+)\s+(ASC|DESC)/i)
    if (orderByM) {
      const sortCol = orderByM[1]
      const sortDir = orderByM[2].toUpperCase()
      rows = [...rows].sort((a, b) => {
        const av = String(a[sortCol] ?? '')
        const bv = String(b[sortCol] ?? '')
        return sortDir === 'ASC' ? av.localeCompare(bv) : bv.localeCompare(av)
      })
    } else {
      // Default: ORDER BY created_at / started_at ASC when no ORDER BY specified
      // No-op — insertion order is preserved in Map
    }

    // LIMIT / OFFSET
    const limitMatch = sql.match(/LIMIT\s+\?/i)
    // Handle both LIMIT ? and LIMIT <literal number>
    const limitLiteralM = !limitMatch ? sql.match(/LIMIT\s+(\d+)/i) : null
    const offsetMatch = sql.match(/OFFSET\s+\?/i)
    if (limitLiteralM) {
      rows = rows.slice(0, Number(limitLiteralM[1]))
    } else if (limitMatch || offsetMatch) {
      // Find param indices for LIMIT/OFFSET by counting ? before them
      const questionMarks = sql.split('?')
      const limitIdx = questionMarks.findIndex((_, i) =>
        questionMarks.slice(0, i).join('?').match(/LIMIT\s*$/i),
      ) - 1
      const offsetIdx = questionMarks.findIndex((_, i) =>
        questionMarks.slice(0, i).join('?').match(/OFFSET\s*$/i),
      ) - 1
      const limit  = limitIdx  >= 0 ? Number(params[limitIdx])  : rows.length
      const offset = offsetIdx >= 0 ? Number(params[offsetIdx]) : 0
      rows = rows.slice(offset, offset + limit)
    }

    return rows as T[]
  }

  async execute(sql: string, params: unknown[] = []): Promise<IQueryResult<unknown>> {
    const table = extractTable(sql)
    if (!table) return { rows: [], rowsAffected: 0 }

    const store = this.getStore(table)
    const upper = sql.trim().toUpperCase()

    if (upper.startsWith('INSERT')) {
      const row = buildRowFromInsert(sql, params)
      const id = (row['id'] ?? params[0]) as string
      store.set(id, row)
      return { rows: [], rowsAffected: 1, insertId: id }
    }

    if (upper.startsWith('UPDATE')) {
      // Find all rows matching WHERE clause, then apply SET
      const all = Array.from(store.values())
      const matching = applyWhere(all, sql, params)
      const setPairs = extractSetPairs(sql)

      // Collect parameterized values in order
      const paramValues = params.slice(0, setPairs.filter(p => p.isParam).length)
      let paramIdx = 0

      let count = 0
      for (const row of matching) {
        const updated = { ...row }
        for (const pair of setPairs) {
          if (pair.isParam) {
            updated[pair.col] = paramValues[paramIdx++]
          } else {
            updated[pair.col] = pair.literal
          }
        }
        // Reset paramIdx for each row so each row gets same param values
        paramIdx = 0
        store.set(row['id'] as string, updated)
        count++
      }
      return { rows: [], rowsAffected: count }
    }

    if (upper.startsWith('DELETE')) {
      const all = Array.from(store.values())
      const matching = applyWhere(all, sql, params)
      for (const row of matching) {
        store.delete(row['id'] as string)
      }
      return { rows: [], rowsAffected: matching.length }
    }

    // DDL / PRAGMA — no-op
    return { rows: [], rowsAffected: 0 }
  }

  async transaction(fn: (tx: ITransaction) => Promise<void>): Promise<void> {
    const snapshot = new Map(Array.from(this.stores.entries()).map(([k, v]) => [k, new Map(v)]))
    try {
      const tx: ITransaction = {
        execute: (sql, p) => this.execute(sql, p).then(() => undefined),
        query:   (sql, p) => this.query(sql, p),
      }
      await fn(tx)
    } catch (err) {
      this.stores = snapshot
      throw err
    }
  }

  async close(): Promise<void> { this._isReady = false }
  async getVersion(): Promise<number> { return this._version }
  async setVersion(v: number): Promise<void> { this._version = v }

  seed(table: string, row: Row): void {
    this.getStore(table).set(row['id'] as string, row)
  }

  dump(table: string): Row[] {
    return Array.from(this.getStore(table).values())
  }

  clear(): void { this.stores.clear() }
}

// ── SQL helpers ───────────────────────────────────────────────

function extractTable(sql: string): string | null {
  const m = sql.match(/(?:FROM|INTO|UPDATE|DELETE\s+FROM)\s+["'`]?(\w+)["'`]?/i)
  return m?.[1] ?? null
}

/**
 * Parse WHERE clause and filter rows.
 * Supports:
 *   col = ?         (equality)
 *   col != ?        (inequality)
 *   col IS NULL     (null check)
 *   col IS NOT NULL (not-null check)
 *   col LIKE ?      (substring — % treated as wildcard)
 *   (col LIKE ? OR col LIKE ?)
 * Multiple conditions joined by AND.
 */
function applyWhere(rows: Row[], sql: string, params: unknown[]): Row[] {
  // Extract the WHERE portion (stop at ORDER/LIMIT/OFFSET/GROUP)
  const whereMatch = sql.match(/WHERE\s+([\s\S]+?)(?:\s+(?:ORDER|LIMIT|OFFSET|GROUP)\s|$)/i)
  if (!whereMatch) return rows

  const whereClause = whereMatch[1].trim()
  // We'll parse individual conditions by splitting on AND (outside parens)
  const conditions = splitAndConditions(whereClause)

  const baseParamIdx = countParamsBefore(sql, 'WHERE') // params before WHERE belong to SET clause

  return rows.filter(row => {
    // Reset paramIdx for EACH row — it must not carry over between rows
    let paramIdx = baseParamIdx
    return conditions.every(cond => {
      const result = evalCondition(cond.trim(), row, params, paramIdx)
      paramIdx += result.consumed
      return result.match
    })
  })
}

function countParamsBefore(sql: string, keyword: string): number {
  const idx = sql.toUpperCase().indexOf(keyword.toUpperCase())
  if (idx === -1) return 0
  return (sql.slice(0, idx).match(/\?/g) ?? []).length
}

function splitAndConditions(clause: string): string[] {
  const conditions: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < clause.length; i++) {
    if (clause[i] === '(') depth++
    else if (clause[i] === ')') depth--
    else if (depth === 0 && clause.slice(i, i + 4).toUpperCase() === ' AND') {
      conditions.push(clause.slice(start, i))
      i += 4
      start = i
    }
  }
  conditions.push(clause.slice(start))
  return conditions.filter(c => c.trim())
}

function evalCondition(
  cond: string,
  row: Row,
  params: unknown[],
  baseIdx: number,
): { match: boolean; consumed: number } {
  // IS NOT NULL
  const isNotNullM = cond.match(/^(\w+(?:\.\w+)?)\s+IS\s+NOT\s+NULL$/i)
  if (isNotNullM) {
    const col = colName(isNotNullM[1])
    return { match: row[col] !== null && row[col] !== undefined, consumed: 0 }
  }

  // IS NULL
  const isNullM = cond.match(/^(\w+(?:\.\w+)?)\s+IS\s+NULL$/i)
  if (isNullM) {
    const col = colName(isNullM[1])
    return { match: row[col] === null || row[col] === undefined, consumed: 0 }
  }

  // col != ? or col <> ? (parameterized)
  const neqM = cond.match(/^(\w+(?:\.\w+)?)\s+(?:!=|<>)\s+\?$/i)
  if (neqM) {
    const col = colName(neqM[1])
    return { match: row[col] !== params[baseIdx], consumed: 1 }
  }

  // col != 'literal' or col <> 'literal'
  const neqLitM = cond.match(/^(\w+(?:\.\w+)?)\s+(?:!=|<>)\s+(?:'([^']*)'|"([^"]*)"|([\w.]+))$/i)
  if (neqLitM) {
    const col   = colName(neqLitM[1])
    const value = neqLitM[2] ?? neqLitM[3] ?? neqLitM[4]
    return { match: String(row[col]) !== String(value), consumed: 0 }
  }

  // col = ? (parameterized)
  const eqM = cond.match(/^(\w+(?:\.\w+)?)\s*=\s*\?$/i)
  if (eqM) {
    const col = colName(eqM[1])
    // Type-coerce: DB may store numbers as integers (0/1) while params are boolean
    return { match: String(row[col]) === String(params[baseIdx]), consumed: 1 }
  }

  // col = 'literal' or col = literal (number/unquoted)
  const eqLitM = cond.match(/^(\w+(?:\.\w+)?)\s*=\s*(?:'([^']*)'|"([^"]*)"|([\w.]+))$/i)
  if (eqLitM) {
    const col   = colName(eqLitM[1])
    const value = eqLitM[2] ?? eqLitM[3] ?? eqLitM[4]
    return { match: String(row[col]) === String(value), consumed: 0 }
  }

  // col <= literal (e.g. stock <= minimum_stock — both are column names)
  const leColM = cond.match(/^(\w+(?:\.\w+)?)\s*<=\s*(\w+(?:\.\w+)?)$/i)
  if (leColM) {
    const colL = colName(leColM[1])
    const colR = colName(leColM[2])
    return { match: Number(row[colL]) <= Number(row[colR]), consumed: 0 }
  }

  // col < ? (less-than parameterized — used for date range cutoff)
  const ltM = cond.match(/^(\w+(?:\.\w+)?)\s*<\s*\?$/i)
  if (ltM) {
    const col = colName(ltM[1])
    // Compare as strings — works for ISO dates because they're lexicographically ordered
    return { match: String(row[col] ?? '') < String(params[baseIdx]), consumed: 1 }
  }

  // col > ? (greater-than parameterized)
  const gtM = cond.match(/^(\w+(?:\.\w+)?)\s*>\s*\?$/i)
  if (gtM) {
    const col = colName(gtM[1])
    return { match: String(row[col] ?? '') > String(params[baseIdx]), consumed: 1 }
  }

  // col IN (?,?,?) — variable-length parameterized IN
  const inM = cond.match(/^(\w+(?:\.\w+)?)\s+IN\s*\(([^)]+)\)$/i)
  if (inM) {
    const col    = colName(inM[1])
    const valStr = inM[2]
    // Count how many params the IN list consumes
    const qCount = (valStr.match(/\?/g) ?? []).length
    const consumed = qCount
    // Build the value set — mix of ? and literals
    const inValues: unknown[] = []
    let pIdx = baseIdx
    for (const v of valStr.split(',').map(s => s.trim())) {
      if (v === '?') {
        inValues.push(params[pIdx++])
      } else if (/^'.*'$/.test(v)) {
        inValues.push(v.slice(1, -1))
      } else if (!isNaN(Number(v))) {
        inValues.push(Number(v))
      } else {
        inValues.push(v)
      }
    }
    const rowVal = String(row[col])
    return { match: inValues.some(v => String(v) === rowVal), consumed }
  }

  // col NOT IN ('a','b') — literal-only
  const notInM = cond.match(/^(\w+(?:\.\w+)?)\s+NOT\s+IN\s*\(([^)]+)\)$/i)
  if (notInM) {
    const col    = colName(notInM[1])
    const vals   = notInM[2].split(',').map(s => s.trim().replace(/^'|'$/g, ''))
    return { match: !vals.includes(String(row[col])), consumed: 0 }
  }

  // col LIKE ?
  const likeM = cond.match(/^(\w+(?:\.\w+)?)\s+LIKE\s+\?$/i)
  if (likeM) {
    const col = colName(likeM[1])
    const pattern = String(params[baseIdx]).replace(/%/g, '.*').replace(/_/g, '.')
    const re = new RegExp(`^${pattern}$`, 'i')
    return { match: re.test(String(row[col] ?? '')), consumed: 1 }
  }

  // (col LIKE ? OR col LIKE ? OR ...)
  const orLikeM = cond.match(/^\((.+)\)$/i)
  if (orLikeM) {
    const inner = orLikeM[1]
    const parts = inner.split(/\s+OR\s+/i)
    let consumed = 0
    const match = parts.some(part => {
      const r = evalCondition(part.trim(), row, params, baseIdx + consumed)
      consumed += r.consumed
      return r.match
    })
    return { match, consumed }
  }

  // Unknown condition — pass through (don't filter out)
  return { match: true, consumed: 0 }
}

/** Strip table prefix: u.role_id → role_id */
function colName(raw: string): string {
  return raw.includes('.') ? raw.split('.').pop()! : raw
}

/**
 * Build a row object from an INSERT statement.
 * VALUES may contain a mix of ? (parameterized) and literal strings/numbers.
 * Example: INSERT INTO t (a,b,c) VALUES (?,'literal',?)
 */
function buildRowFromInsert(sql: string, params: unknown[]): Row {
  // Extract columns
  const colMatch = sql.match(/\(([^)]+)\)\s+VALUES/i)
  if (!colMatch) return { id: params[0] }
  const cols = colMatch[1].split(',').map(c => c.trim().replace(/["'`]/g, ''))

  // Extract values list — handle nested parens in VALUES(...)
  const valuesStart = sql.toUpperCase().indexOf('VALUES')
  const afterValues = sql.slice(valuesStart + 6).trim()
  // Strip outer parens
  const innerMatch = afterValues.match(/^\((.+)\)$/s)
  const innerValues = innerMatch ? innerMatch[1] : afterValues

  // Split by comma respecting single-quoted strings
  const valueParts = splitValueList(innerValues)

  const row: Row = {}
  let paramIdx = 0
  cols.forEach((col, i) => {
    const part = (valueParts[i] ?? '').trim()
    if (part === '?') {
      row[col] = params[paramIdx++]
    } else if (/^'.*'$/.test(part)) {
      // Single-quoted string literal
      row[col] = part.slice(1, -1)
    } else if (part === 'NULL') {
      row[col] = null
    } else if (!isNaN(Number(part)) && part !== '') {
      row[col] = Number(part)
    } else {
      row[col] = part
    }
  })
  return row
}

/** Split a comma-separated value list, respecting single-quoted strings */
function splitValueList(s: string): string[] {
  const parts: string[] = []
  let current = ''
  let inQuote = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === "'" && !inQuote)  { inQuote = true;  current += ch }
    else if (ch === "'" && inQuote) { inQuote = false; current += ch }
    else if (ch === ',' && !inQuote) { parts.push(current); current = '' }
    else { current += ch }
  }
  parts.push(current)
  return parts
}

/**
 * Extract SET column=value pairs from an UPDATE statement.
 * Handles both parameterized (col = ?) and literal (col = 'val') values.
 * Returns [{ col, isParam, literal }] so the executor can apply correctly.
 */
function extractSetPairs(sql: string): Array<{ col: string; isParam: boolean; literal: unknown }> {
  const setMatch = sql.match(/SET\s+([\s\S]+?)\s+WHERE/i)
  if (!setMatch) return []
  const pairs: Array<{ col: string; isParam: boolean; literal: unknown }> = []
  for (const part of setMatch[1].split(',')) {
    const eqIdx = part.indexOf('=')
    if (eqIdx === -1) continue
    const col   = part.slice(0, eqIdx).trim().replace(/["'`]/g, '')
    const value = part.slice(eqIdx + 1).trim()
    if (value === '?') {
      pairs.push({ col, isParam: true, literal: undefined })
    } else if (/^'.*'$/.test(value)) {
      pairs.push({ col, isParam: false, literal: value.slice(1, -1) })
    } else if (value === 'NULL') {
      pairs.push({ col, isParam: false, literal: null })
    } else {
      pairs.push({ col, isParam: false, literal: value })
    }
  }
  return pairs
}

function extractSetColumns(sql: string): string[] {
  return extractSetPairs(sql).filter(p => p.isParam).map(p => p.col)
}
