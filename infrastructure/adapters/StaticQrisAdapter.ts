// ============================================================
// Static QRIS Adapter
// Implements IQrisPaymentAdapter for the static QRIS flow:
//   - The merchant's fixed QRIS string is returned as-is.
//   - Payment status is always "pending" until cashier manually confirms.
//   - No external API calls are made.
//
// This adapter is the default for Phase 5.
// A dynamic QRIS adapter (Midtrans, Xendit, etc.) can replace it
// later by implementing the same IQrisPaymentAdapter interface.
// ============================================================
import type {
  IQrisPaymentAdapter,
  QrisQrCodeResult,
  QrisPaymentStatus,
  ExternalPaymentRequest,
  ExternalPaymentResult,
} from '~/domain/interfaces/index'
import { BusinessRuleError } from '~/domain/errors/DomainErrors'

export class StaticQrisAdapter implements IQrisPaymentAdapter {
  readonly providerName = 'QRIS Static'

  /**
   * The fixed QRIS string loaded from app settings.
   * In production this comes from SettingsService (key: qris_string).
   * During construction it defaults to an empty placeholder.
   */
  private qrisString: string

  constructor(qrisString = '') {
    this.qrisString = qrisString
  }

  updateQrisString(qrisString: string): void {
    this.qrisString = qrisString
  }

  async generateQrCode(request: ExternalPaymentRequest): Promise<QrisQrCodeResult> {
    // Static QRIS: return the fixed string — no API call, no expiry
    return {
      qrString:   this.qrisString || `QRIS:${request.referenceNumber}:${request.amount}`,
      expiresAt:  null,   // Static QRIS never expires
      isDynamic:  false,
    }
  }

  async checkPaymentStatus(_referenceNumber: string): Promise<QrisPaymentStatus> {
    // Static QRIS: always pending — cashier must confirm manually
    return 'pending'
  }

  async confirmManually(referenceNumber: string, confirmedBy: string): Promise<ExternalPaymentResult> {
    return {
      success:              true,
      providerTransactionId: `STATIC-${referenceNumber}`,
      paidAt:               new Date().toISOString(),
    }
  }

  async cancelRequest(_referenceNumber: string): Promise<void> {
    // No-op for static QRIS — there is no server-side resource to cancel
  }
}
