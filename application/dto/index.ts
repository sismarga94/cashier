// ============================================================
// Application Layer — DTOs
// Data Transfer Objects for all service boundaries.
// Plain objects — no class inheritance, no decorators.
// ============================================================

// --- Auth DTOs ---
export interface LoginDto {
  username: string
  password: string
  rememberMe?: boolean
}

export interface ChangePasswordDto {
  userId: string
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

// --- User DTOs ---
export interface CreateUserDto {
  username: string
  fullname: string
  email: string
  password: string
  roleId: string
}

export interface UpdateUserDto {
  id: string
  fullname?: string
  email?: string
  roleId?: string
  status?: 'active' | 'inactive'
}

// --- Role DTOs ---
export interface CreateRoleDto {
  name: string
  description: string
}

export interface UpdateRoleDto {
  id: string
  name?: string
  description?: string
}

// --- Menu DTOs ---
export interface CreateMenuDto {
  code: string
  name: string
  route: string
  icon: string
  group: string
  sortOrder: number
  description: string
  isEnabled: boolean
  isPublic: boolean
}

export interface UpdateMenuDto extends Partial<CreateMenuDto> {
  id: string
}

// --- Permission DTOs ---
export interface SavePermissionsDto {
  roleId: string
  permissions: Array<{
    menuCode: string
    canView: boolean
    canCreate: boolean
    canEdit: boolean
    canDelete: boolean
    canConfigure: boolean
  }>
}

// --- Store DTOs ---
export interface CreateStoreDto {
  code: string
  name: string
  address: string
  phone: string
  email: string
}

export interface UpdateStoreDto extends Partial<CreateStoreDto> {
  id: string
  status?: 'active' | 'inactive'
}

// --- Product DTOs ---
export interface CreateProductDto {
  code: string
  name: string
  categoryId: string
  description: string
  unit: string
  purchasePrice: number
  sellingPrice: number
  minimumStock: number
  imageUrl?: string
}

export interface UpdateProductDto extends Partial<CreateProductDto> {
  id: string
  isActive?: boolean
}

// --- Category DTOs ---
export interface CreateCategoryDto {
  name: string
  description: string
  color: string
  icon: string
  sortOrder: number
}

export interface UpdateCategoryDto extends Partial<CreateCategoryDto> {
  id: string
  isActive?: boolean
}

// --- Stock DTOs ---
export interface StockMovementDto {
  storeId: string
  productId: string
  movementType: 'opening' | 'in' | 'out' | 'adjustment' | 'return'
  quantity: number
  referenceNumber?: string
  notes?: string
}

// --- Order DTOs ---
export interface CreateOrderDto {
  storeId: string
  orderType: 'dine_in' | 'take_away'
  tableNumber?: string
  customerName?: string
  cashierId: string
  discountPercent?: number
  discountFixed?: number
  notes?: string
}

export interface AddOrderItemDto {
  orderId: string
  productId: string
  quantity: number
  notes?: string
  discountAmount?: number
}

export interface UpdateOrderItemDto {
  itemId: string
  quantity?: number
  notes?: string
  discountAmount?: number
}

export interface CancelOrderDto {
  orderId: string
  reason: string
  cancelledBy: string
}

// --- Payment DTOs ---
export interface ProcessCashPaymentDto {
  orderId: string
  receivedAmount: number
  cashierId: string
}

export interface InitiateQrisPaymentDto {
  orderId: string
  cashierId: string
}

export interface ConfirmQrisPaymentDto {
  paymentId: string
  confirmedBy: string
  providerTransactionId?: string
}

export interface InitiateEdcPaymentDto {
  orderId: string
  terminalId: string
  cardType: 'debit' | 'credit'
  cashierId: string
}

export interface InitiateTransferPaymentDto {
  orderId: string
  bankCode: string
  cashierId: string
}

// --- Settings DTOs ---
export interface UpdateSettingsDto {
  [key: string]: string
}

// --- Sync DTOs ---
export interface SyncConfigDto {
  apiUrl: string
  enabled: boolean
  intervalMinutes: number
}
