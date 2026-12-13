// ============================================================
// Tests: Phase 4 — Store, Category, Product, Stock Services
// ============================================================
import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryAdapter } from '~/tests/utils/InMemoryAdapter'
import { StoreRepository } from '~/infrastructure/repositories/StoreRepository'
import { CategoryRepository } from '~/infrastructure/repositories/CategoryRepository'
import { ProductRepository } from '~/infrastructure/repositories/ProductRepository'
import { StockMovementRepository } from '~/infrastructure/repositories/StockMovementRepository'
import { AuditService } from '~/application/services/AuditService'
import { StoreService } from '~/application/services/StoreService'
import { CategoryService } from '~/application/services/CategoryService'
import { ProductService } from '~/application/services/ProductService'
import { StockService } from '~/application/services/StockService'
import { ValidationError, ConflictError, NotFoundError } from '~/domain/errors/DomainErrors'

// ── Seed helpers ──────────────────────────────────────────────

function seedStore(db: InMemoryAdapter, overrides: Partial<Record<string, unknown>> = {}) {
  db.seed('stores', {
    id: 'store-1', code: 'STR01', name: 'Main Store',
    address: 'Jl. Sudirman 1', phone: '021-1234', email: 'main@store.com',
    status: 'active',
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    ...overrides,
  })
}

function seedCategory(db: InMemoryAdapter, overrides: Partial<Record<string, unknown>> = {}) {
  db.seed('product_categories', {
    id: 'cat-1', name: 'Food', description: 'Food items',
    color: '#ff5722', icon: 'pi pi-tag', sort_order: 1, is_active: 1,
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    ...overrides,
  })
}

function seedProduct(db: InMemoryAdapter, overrides: Partial<Record<string, unknown>> = {}) {
  db.seed('products', {
    id: 'prod-1', code: 'PRD001', name: 'Nasi Goreng',
    category_id: 'cat-1', description: 'Fried rice', unit: 'portion',
    purchase_price: 10000, selling_price: 25000, stock: 50,
    minimum_stock: 5, is_active: 1, image_url: null,
    created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    deleted_at: null,
    ...overrides,
  })
}

// ── StoreService ─────────────────────────────────────────────

describe('StoreService', () => {
  let db: InMemoryAdapter
  let service: StoreService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    const repo  = new StoreRepository(db)
    const audit = new AuditService(db)
    service = new StoreService(repo, audit)
  })

  it('create() creates a store with uppercase code', async () => {
    const store = await service.create({ code: 'str01', name: 'Main Store', address: '', phone: '', email: '' })
    expect(store.code).toBe('STR01')
    expect(store.name).toBe('Main Store')
    expect(store.status).toBe('active')
  })

  it('create() throws ValidationError when code is missing', async () => {
    await expect(service.create({ code: '', name: 'Test', address: '', phone: '', email: '' }))
      .rejects.toThrow(ValidationError)
  })

  it('create() throws ConflictError for duplicate code', async () => {
    seedStore(db)
    await expect(service.create({ code: 'STR01', name: 'Other Store', address: '', phone: '', email: '' }))
      .rejects.toThrow(ConflictError)
  })

  it('update() updates store fields', async () => {
    seedStore(db)
    const updated = await service.update({ id: 'store-1', name: 'Updated Store', address: 'New Address', phone: '', email: '' })
    expect(updated.name).toBe('Updated Store')
    expect(updated.address).toBe('New Address')
  })

  it('setStatus() toggles store status', async () => {
    seedStore(db)
    const updated = await service.setStatus('store-1', 'inactive')
    expect(updated.status).toBe('inactive')
  })

  it('getAll() returns all stores', async () => {
    seedStore(db)
    const stores = await service.getAll()
    expect(stores).toHaveLength(1)
  })

  it('getAll(activeOnly=true) returns only active stores', async () => {
    seedStore(db)
    db.seed('stores', {
      id: 'store-2', code: 'STR02', name: 'Inactive Store',
      address: '', phone: '', email: '', status: 'inactive',
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    })
    const active = await service.getAll(true)
    expect(active).toHaveLength(1)
    expect(active[0].code).toBe('STR01')
  })

  it('getById() throws NotFoundError for unknown id', async () => {
    await expect(service.getById('nonexistent')).rejects.toThrow(NotFoundError)
  })
})

// ── CategoryService ──────────────────────────────────────────

describe('CategoryService', () => {
  let db: InMemoryAdapter
  let service: CategoryService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    const repo  = new CategoryRepository(db)
    const audit = new AuditService(db)
    service = new CategoryService(repo, audit)
  })

  it('create() creates a category with defaults', async () => {
    const cat = await service.create({ name: 'Beverages', description: '', color: '#4f6ef7', icon: 'pi pi-coffee', sortOrder: 0 })
    expect(cat.name).toBe('Beverages')
    expect(cat.isActive).toBe(true)
  })

  it('create() throws ValidationError when name is empty', async () => {
    await expect(service.create({ name: '', description: '', color: '#4f6ef7', icon: '', sortOrder: 0 }))
      .rejects.toThrow(ValidationError)
  })

  it('create() throws ValidationError for invalid hex color', async () => {
    await expect(service.create({ name: 'Test', description: '', color: 'red', icon: '', sortOrder: 0 }))
      .rejects.toThrow(ValidationError)
  })

  it('create() throws ConflictError for duplicate name', async () => {
    seedCategory(db)
    await expect(service.create({ name: 'Food', description: '', color: '#4f6ef7', icon: '', sortOrder: 0 }))
      .rejects.toThrow(ConflictError)
  })

  it('update() updates category fields', async () => {
    seedCategory(db)
    const updated = await service.update({ id: 'cat-1', name: 'Desserts', sortOrder: 5 })
    expect(updated.name).toBe('Desserts')
    expect(updated.sortOrder).toBe(5)
  })

  it('setActive() toggles category active state', async () => {
    seedCategory(db)
    const updated = await service.setActive('cat-1', false)
    expect(updated.isActive).toBe(false)
  })

  it('delete() removes a category', async () => {
    seedCategory(db)
    await service.delete('cat-1')
    await expect(service.getById('cat-1')).rejects.toThrow(NotFoundError)
  })

  it('getAll(activeOnly=true) returns only active categories', async () => {
    seedCategory(db)
    db.seed('product_categories', {
      id: 'cat-2', name: 'Inactive Cat', description: '', color: '#000', icon: '', sort_order: 0, is_active: 0,
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z',
    })
    const active = await service.getAll(true)
    expect(active.every(c => c.isActive)).toBe(true)
  })
})

// ── ProductService ───────────────────────────────────────────

describe('ProductService', () => {
  let db: InMemoryAdapter
  let service: ProductService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedCategory(db)
    const productRepo  = new ProductRepository(db)
    const categoryRepo = new CategoryRepository(db)
    const audit        = new AuditService(db)
    service = new ProductService(productRepo, categoryRepo, audit)
  })

  it('create() creates a product with uppercase code', async () => {
    const product = await service.create({
      code: 'prd001', name: 'Nasi Goreng', categoryId: 'cat-1',
      description: 'Fried rice', unit: 'portion',
      purchasePrice: 10000, sellingPrice: 25000, minimumStock: 5,
    })
    expect(product.code).toBe('PRD001')
    expect(product.stock).toBe(0)   // initial stock always 0
    expect(product.isActive).toBe(true)
  })

  it('create() throws ValidationError when code is missing', async () => {
    await expect(service.create({
      code: '', name: 'Mie Goreng', categoryId: 'cat-1',
      description: '', unit: 'pcs', purchasePrice: 5000, sellingPrice: 15000, minimumStock: 0,
    })).rejects.toThrow(ValidationError)
  })

  it('create() throws ValidationError for negative selling price', async () => {
    await expect(service.create({
      code: 'P001', name: 'Invalid', categoryId: 'cat-1',
      description: '', unit: 'pcs', purchasePrice: 1000, sellingPrice: -1, minimumStock: 0,
    })).rejects.toThrow(ValidationError)
  })

  it('create() throws ValidationError for float selling price', async () => {
    await expect(service.create({
      code: 'P002', name: 'Float Price', categoryId: 'cat-1',
      description: '', unit: 'pcs', purchasePrice: 1000, sellingPrice: 10000.5, minimumStock: 0,
    })).rejects.toThrow(ValidationError)
  })

  it('create() throws ConflictError for duplicate code', async () => {
    seedProduct(db)
    await expect(service.create({
      code: 'PRD001', name: 'Duplicate', categoryId: 'cat-1',
      description: '', unit: 'pcs', purchasePrice: 1000, sellingPrice: 2000, minimumStock: 0,
    })).rejects.toThrow(ConflictError)
  })

  it('update() updates product fields without touching stock', async () => {
    seedProduct(db)
    const updated = await service.update({ id: 'prod-1', sellingPrice: 30000 })
    expect(updated.sellingPrice).toBe(30000)
    expect(updated.stock).toBe(50)   // stock unchanged
  })

  it('setActive() toggles product status', async () => {
    seedProduct(db)
    const updated = await service.setActive('prod-1', false)
    expect(updated.isActive).toBe(false)
  })

  it('getLowStock() returns products at or below minimum stock', async () => {
    seedProduct(db, { stock: 3, minimum_stock: 5 })   // 3 <= 5 — low
    db.seed('products', {
      id: 'prod-2', code: 'PRD002', name: 'Mie Goreng',
      category_id: 'cat-1', description: '', unit: 'pcs',
      purchase_price: 5000, selling_price: 15000,
      stock: 20, minimum_stock: 5,   // 20 > 5 — OK
      is_active: 1, image_url: null,
      created_at: '2024-01-01T00:00:00.000Z', updated_at: '2024-01-01T00:00:00.000Z', deleted_at: null,
    })
    const low = await service.getLowStock()
    expect(low).toHaveLength(1)
    expect(low[0].code).toBe('PRD001')
  })

  it('softDelete() marks product as deleted', async () => {
    seedProduct(db)
    await service.softDelete('prod-1')
    await expect(service.getById('prod-1')).rejects.toThrow(NotFoundError)
  })
})

// ── StockService ─────────────────────────────────────────────

describe('StockService', () => {
  let db: InMemoryAdapter
  let service: StockService

  beforeEach(async () => {
    db = new InMemoryAdapter()
    await db.initialize()
    seedStore(db)
    seedCategory(db)
    seedProduct(db)   // stock: 50
    const productRepo  = new ProductRepository(db)
    const movementRepo = new StockMovementRepository(db)
    const audit        = new AuditService(db)
    service = new StockService(db, productRepo, movementRepo, audit)
  })

  it('recordMovement(in) increases stock and saves movement', async () => {
    const movement = await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'in',
      quantity: 10, notes: 'Delivery',
    }, 'user-admin')

    expect(movement.previousStock).toBe(50)
    expect(movement.currentStock).toBe(60)
    expect(movement.quantity).toBe(10)
    expect(movement.movementType).toBe('in')
  })

  it('recordMovement(out) decreases stock', async () => {
    const movement = await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'out',
      quantity: 15,
    }, 'user-admin')

    expect(movement.previousStock).toBe(50)
    expect(movement.currentStock).toBe(35)
    expect(movement.quantity).toBe(-15)   // out is stored as negative
  })

  it('recordMovement(out) throws when insufficient stock', async () => {
    await expect(service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'out',
      quantity: 100,   // more than 50
    }, 'user-admin')).rejects.toThrow(ValidationError)
  })

  it('recordMovement(adjustment) allows signed quantity', async () => {
    // Negative adjustment decreases stock
    const movement = await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'adjustment',
      quantity: -5,
    }, 'user-admin')

    expect(movement.currentStock).toBe(45)
  })

  it('recordMovement(opening) always adds absolute quantity', async () => {
    const movement = await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'opening',
      quantity: 20,
    }, 'user-admin')

    expect(movement.quantity).toBe(20)
    expect(movement.currentStock).toBe(70)
  })

  it('recordMovement(return) increases stock', async () => {
    const movement = await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'return',
      quantity: 3, referenceNumber: 'RET-001',
    }, 'user-admin')

    expect(movement.currentStock).toBe(53)
    expect(movement.referenceNumber).toBe('RET-001')
  })

  it('recordMovement() throws for zero quantity', async () => {
    await expect(service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'in',
      quantity: 0,
    }, 'user-admin')).rejects.toThrow(ValidationError)
  })

  it('recordMovement() throws NotFoundError for unknown product', async () => {
    await expect(service.recordMovement({
      storeId: 'store-1', productId: 'nonexistent', movementType: 'in',
      quantity: 10,
    }, 'user-admin')).rejects.toThrow(NotFoundError)
  })

  it('getMovementsByProduct() returns movement history', async () => {
    await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'in', quantity: 10,
    }, 'user-admin')
    await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'out', quantity: 5,
    }, 'user-admin')

    const history = await service.getMovementsByProduct('prod-1')
    expect(history).toHaveLength(2)
  })

  it('stock is updated on the product record after movement', async () => {
    await service.recordMovement({
      storeId: 'store-1', productId: 'prod-1', movementType: 'in', quantity: 25,
    }, 'user-admin')

    const productRepo = new ProductRepository(db)
    const product = await productRepo.findById('prod-1')
    expect(product?.stock).toBe(75)
  })
})
