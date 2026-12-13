// ============================================================
// Domain Entities — Store & Inventory
// ============================================================

export type StoreStatus = 'active' | 'inactive'

export interface Store {
  id: string
  code: string
  name: string
  address: string
  phone: string
  email: string
  status: StoreStatus
  createdAt: string
  updatedAt: string
}

export interface ProductCategory {
  id: string
  name: string
  description: string
  color: string       // hex — used in POS category panel
  icon: string
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface Product {
  id: string
  code: string
  name: string
  categoryId: string
  categoryName?: string   // joined
  description: string
  unit: string
  purchasePrice: number   // integer Rupiah
  sellingPrice: number    // integer Rupiah
  stock: number           // current stock level
  minimumStock: number    // threshold for low-stock alert
  isActive: boolean
  imageUrl?: string
  createdAt: string
  updatedAt: string
  deletedAt?: string
}

export type StockMovementType =
  | 'opening'
  | 'in'
  | 'out'
  | 'adjustment'
  | 'sales_deduction'
  | 'return'

export interface StockMovement {
  id: string
  storeId: string
  productId: string
  productName?: string   // joined
  movementType: StockMovementType
  quantity: number       // positive for in/opening/return, negative for out/sales_deduction/adjustment
  previousStock: number
  currentStock: number
  referenceNumber?: string
  notes?: string
  createdBy: string
  createdAt: string
}
