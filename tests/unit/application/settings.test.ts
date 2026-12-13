// ============================================================
// Tests: SettingsService
// ============================================================
import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { SettingsService } from '~/application/services/SettingsService'

describe('SettingsService', () => {
  let db: InMemoryAdapter
  let service: SettingsService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    service = new SettingsService(db)
  })

  it('get() returns default when key missing', async () => {
    expect(await service.get('missing_key', 'default_val')).toBe('default_val')
  })

  it('set() stores a value and get() retrieves it', async () => {
    await service.set('restaurant_name', 'Warung Pak Budi')
    expect(await service.get('restaurant_name')).toBe('Warung Pak Budi')
  })

  it('set() updates existing value', async () => {
    await service.set('restaurant_name', 'First Name')
    await service.set('restaurant_name', 'Updated Name')
    expect(await service.get('restaurant_name')).toBe('Updated Name')
  })

  it('getNumber() returns numeric value', async () => {
    await service.set('tax_percent', '11')
    expect(await service.getNumber('tax_percent')).toBe(11)
  })

  it('getNumber() returns default for non-numeric', async () => {
    await service.set('bad_key', 'not-a-number')
    expect(await service.getNumber('bad_key', 99)).toBe(99)
  })

  it('getBoolean() returns true for "1"', async () => {
    await service.set('sync_enabled', '1')
    expect(await service.getBoolean('sync_enabled')).toBe(true)
  })

  it('getBoolean() returns false for "0"', async () => {
    await service.set('sync_enabled', '0')
    expect(await service.getBoolean('sync_enabled')).toBe(false)
  })

  it('setMany() stores multiple values atomically', async () => {
    await service.setMany({ key_a: 'val_a', key_b: 'val_b' })
    expect(await service.get('key_a')).toBe('val_a')
    expect(await service.get('key_b')).toBe('val_b')
  })

  it('invalidateCache() forces re-read from db on next access', async () => {
    await service.set('restaurant_name', 'Old Name')
    // Directly mutate DB to simulate an external change
    await db.execute(
      'UPDATE system_settings SET value = ? WHERE id = ?',
      ['New Name', 'restaurant_name'],
    )
    service.invalidateCache()
    // After invalidation, service must re-load
    // (InMemoryAdapter UPDATE uses id, not key — seed directly for test)
    db.seed('system_settings', { id: 'restaurant_name', key: 'restaurant_name', value: 'Direct Name', updated_at: '' })
    service.invalidateCache()
    expect(await service.get('restaurant_name')).toBe('Direct Name')
  })
})
