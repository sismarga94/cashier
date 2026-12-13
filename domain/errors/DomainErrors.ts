// ============================================================
// Domain Errors
// All errors thrown within domain / application layers
// ============================================================

export class DomainError extends Error {
  readonly code: string
  readonly statusCode: number

  constructor(message: string, code: string, statusCode = 400) {
    super(message)
    this.name = 'DomainError'
    this.code = code
    this.statusCode = statusCode
    // Restore prototype chain (TypeScript + extends Error quirk)
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export class ValidationError extends DomainError {
  readonly field?: string
  readonly errors: Record<string, string>

  constructor(message: string, errors: Record<string, string> = {}, field?: string) {
    super(message, 'VALIDATION_ERROR', 422)
    this.name = 'ValidationError'
    this.field = field
    this.errors = errors
  }
}

export class NotFoundError extends DomainError {
  constructor(entity: string, id?: string) {
    super(
      id ? `${entity} with id "${id}" not found` : `${entity} not found`,
      'NOT_FOUND',
      404,
    )
    this.name = 'NotFoundError'
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'Unauthorized') {
    super(message, 'UNAUTHORIZED', 401)
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'You do not have permission to perform this action') {
    super(message, 'FORBIDDEN', 403)
    this.name = 'ForbiddenError'
  }
}

export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message, 'CONFLICT', 409)
    this.name = 'ConflictError'
  }
}

export class BusinessRuleError extends DomainError {
  constructor(message: string, code = 'BUSINESS_RULE_VIOLATION') {
    super(message, code, 422)
    this.name = 'BusinessRuleError'
  }
}

export class DatabaseError extends DomainError {
  constructor(message: string, cause?: unknown) {
    super(message, 'DATABASE_ERROR', 500)
    this.name = 'DatabaseError'
    if (cause instanceof Error) {
      this.stack = `${this.stack}\nCaused by: ${cause.stack}`
    }
  }
}
