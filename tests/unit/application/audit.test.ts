// ============================================================
// Tests: AuditService
// ============================================================
import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { AuditService } from '~/application/services/AuditService'

describe('AuditService', () => {
  let db: InMemoryAdapter
  let service: AuditService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    service = new AuditService(db)
  })

  it('log() creates an audit record', async () => {
    await service.log({
      userId: 'user-1',
      userName: 'alice',
      entity: 'User',
      action: 'CREATE',
      description: 'Created user alice',
      entityId: 'user-1',
    })
    const logs = db.dump('audit_logs')
    expect(logs).toHaveLength(1)
    expect(logs[0]!['action']).toBe('CREATE')
    expect(logs[0]!['entity']).toBe('User')
  })

  it('log() stores beforeValue and afterValue as JSON strings', async () => {
    await service.log({
      entity: 'Product',
      action: 'UPDATE',
      description: 'Price changed',
      beforeValue: { price: 10000 },
      afterValue: { price: 15000 },
    })
    const logs = db.dump('audit_logs')
    expect(logs[0]!['before_value']).toBe('{"price":10000}')
    expect(logs[0]!['after_value']).toBe('{"price":15000}')
  })

  it('log() generates a unique id for each entry', async () => {
    await service.log({ entity: 'User', action: 'LOGIN', description: 'Login 1' })
    await service.log({ entity: 'User', action: 'LOGIN', description: 'Login 2' })
    const logs = db.dump('audit_logs')
    expect(logs).toHaveLength(2)
    expect(logs[0]!['id']).not.toBe(logs[1]!['id'])
  })

  it('log() records timestamp in ISO 8601 format', async () => {
    await service.log({ entity: 'Order', action: 'PAYMENT', description: 'Paid' })
    const logs = db.dump('audit_logs')
    const ts = logs[0]!['timestamp'] as string
    expect(() => new Date(ts).toISOString()).not.toThrow()
  })

  it('log() with no userId stores null', async () => {
    await service.log({ entity: 'System', action: 'CONFIG_CHANGE', description: 'Changed settings' })
    const logs = db.dump('audit_logs')
    expect(logs[0]!['user_id']).toBeNull()
  })
})
