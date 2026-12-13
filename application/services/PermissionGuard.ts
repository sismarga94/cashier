// ============================================================
// Permission Guard — Service-layer authorization helper
//
// Services call requirePermission() to enforce RBAC at the
// application layer, not just at the UI layer.
//
// This provides defense-in-depth:
//   UI layer hides/shows buttons (UX convenience)
//   Service layer throws ForbiddenError (actual enforcement)
//
// Security note: Local authorization controls app-level access.
// Physical device owners with root access can bypass any
// client-side control. For sensitive operations requiring
// tamper-proof authorization, a remote trusted backend is needed.
// ============================================================
import type { ISessionService, PermissionAction } from '~/domain/interfaces/index'
import { ForbiddenError, UnauthorizedError } from '~/domain/errors/DomainErrors'

export class PermissionGuard {
  constructor(private readonly sessionService: ISessionService) {}

  /**
   * Throws if the current user does not have the required permission.
   * Super Admin bypasses all checks (handled inside hasPermission).
   */
  async requirePermission(menuCode: string, action: PermissionAction): Promise<void> {
    const user = await this.sessionService.getCurrentUser()
    if (!user) {
      throw new UnauthorizedError('You must be logged in to perform this action')
    }

    const allowed = await this.sessionService.hasPermission(menuCode, action)
    if (!allowed) {
      throw new ForbiddenError(
        `You do not have permission to ${action} on "${menuCode}"`,
      )
    }
  }

  /**
   * Throws if no user is authenticated at all (no permission code required).
   */
  async requireAuthenticated(): Promise<void> {
    const user = await this.sessionService.getCurrentUser()
    if (!user) {
      throw new UnauthorizedError('You must be logged in to perform this action')
    }
  }
}
