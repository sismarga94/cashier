// ============================================================
// Receipt Service
// Generates printable receipt text and HTML preview.
// Does NOT perform I/O — that is the printer adapter's job.
// ============================================================
import type { SettingsService } from './SettingsService'
import type { Order, OrderItem, Payment } from '~/domain/entities/Order'

export interface ReceiptData {
  order:    Order
  items:    OrderItem[]
  payment:  Payment
}

export interface ReceiptConfig {
  restaurantName:  string
  restaurantAddress: string
  restaurantPhone: string
  storeName:       string
  footerMessage:   string
  printerWidth:    58 | 80
  taxPercent:      number
  serviceChargePercent: number
}

export class ReceiptService {
  constructor(private readonly settings: SettingsService) {}

  async getConfig(): Promise<ReceiptConfig> {
    const [
      restaurantName,
      restaurantAddress,
      restaurantPhone,
      footerMessage,
      printerWidth,
      taxPercent,
      serviceChargePercent,
    ] = await Promise.all([
      this.settings.get('restaurant_name',  'Restaurant POS'),
      this.settings.get('restaurant_address', ''),
      this.settings.get('restaurant_phone',   ''),
      this.settings.get('receipt_footer',     'Thank you for dining with us!'),
      this.settings.getNumber('printer_width', 80),
      this.settings.getNumber('tax_percent', 0),
      this.settings.getNumber('service_charge_percent', 0),
    ])
    return {
      restaurantName,
      restaurantAddress,
      restaurantPhone,
      storeName:  '',   // set per-receipt from order.storeName
      footerMessage,
      printerWidth: (printerWidth === 58 ? 58 : 80) as 58 | 80,
      taxPercent,
      serviceChargePercent,
    }
  }

  /**
   * Generate a plain-text receipt for thermal printers.
   * Line width depends on printer (58mm → ~32 chars, 80mm → ~48 chars).
   */
  generateText(data: ReceiptData, config: ReceiptConfig): string {
    const w = config.printerWidth === 58 ? 32 : 48
    const sep = '-'.repeat(w)
    const dbl = '='.repeat(w)
    const { order, items, payment } = data

    const lines: string[] = []

    // Header
    lines.push(center(config.restaurantName, w))
    if (config.restaurantAddress) lines.push(center(config.restaurantAddress, w))
    if (config.restaurantPhone)   lines.push(center(`Tel: ${config.restaurantPhone}`, w))
    if (order.storeName)          lines.push(center(order.storeName, w))
    lines.push(dbl)

    // Order info
    lines.push(pair('Order No', order.orderNumber, w))
    lines.push(pair('Date', formatDate(order.orderDate), w))
    lines.push(pair('Time', formatTime(order.orderDate), w))
    lines.push(pair('Cashier', order.cashierName ?? order.cashierId, w))
    lines.push(pair('Type', order.orderType === 'dine_in' ? 'Dine In' : 'Take Away', w))
    if (order.tableNumber)   lines.push(pair('Table', order.tableNumber, w))
    if (order.customerName)  lines.push(pair('Customer', order.customerName, w))
    lines.push(sep)

    // Items
    for (const item of items) {
      lines.push(item.productName.slice(0, w))
      const qtyPrice = `  ${item.quantity} x ${formatRp(item.unitPrice)}`
      const subtotal = formatRp(item.subtotal)
      lines.push(pair(qtyPrice, subtotal, w))
      if (item.discountAmount > 0) {
        lines.push(pair('  Discount', `-${formatRp(item.discountAmount)}`, w))
      }
      if (item.notes) lines.push(`  (${item.notes})`)
    }
    lines.push(sep)

    // Totals
    lines.push(pair('Subtotal', formatRp(order.subtotal), w))
    if (order.discountAmount > 0) {
      lines.push(pair(`Discount${order.discountPercent > 0 ? ` (${order.discountPercent}%)` : ''}`, `-${formatRp(order.discountAmount)}`, w))
    }
    if (order.taxAmount > 0) {
      lines.push(pair(`Tax (${order.taxPercent}%)`, formatRp(order.taxAmount), w))
    }
    if (order.serviceChargeAmount > 0) {
      lines.push(pair(`Service (${order.serviceChargePercent}%)`, formatRp(order.serviceChargeAmount), w))
    }
    lines.push(dbl)
    lines.push(pair('TOTAL', formatRp(order.grandTotal), w))
    lines.push(dbl)

    // Payment
    lines.push(pair('Payment', paymentMethodLabel(payment.paymentMethod), w))
    if (payment.receivedAmount !== undefined) {
      lines.push(pair('Received', formatRp(payment.receivedAmount), w))
      lines.push(pair('Change', formatRp(payment.changeAmount ?? 0), w))
    }
    if (payment.qrisReferenceNumber) {
      lines.push(pair('Ref', payment.qrisReferenceNumber, w))
    }
    lines.push(sep)

    // Footer
    if (config.footerMessage) {
      lines.push(center(config.footerMessage, w))
    }
    lines.push('')
    lines.push('')

    return lines.join('\n')
  }

  /**
   * Generate an HTML receipt for browser preview / PDF export.
   */
  generateHtml(data: ReceiptData, config: ReceiptConfig): string {
    const { order, items, payment } = data
    const widthPx = config.printerWidth === 58 ? '210px' : '300px'

    const itemRows = items.map(item => `
      <tr>
        <td colspan="3" class="item-name">${escHtml(item.productName)}</td>
      </tr>
      <tr>
        <td class="item-qty">${item.quantity} × ${formatRp(item.unitPrice)}</td>
        <td></td>
        <td class="item-sub">${formatRp(item.subtotal)}</td>
      </tr>
      ${item.discountAmount > 0 ? `<tr><td colspan="2" class="item-discount">Discount</td><td class="item-sub">-${formatRp(item.discountAmount)}</td></tr>` : ''}
      ${item.notes ? `<tr><td colspan="3" class="item-note">(${escHtml(item.notes)})</td></tr>` : ''}
    `).join('')

    return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Courier New', monospace; font-size: 11px; width: ${widthPx}; padding: 8px; }
  .center { text-align: center; }
  .header { margin-bottom: 6px; }
  .sep { border-top: 1px dashed #000; margin: 4px 0; }
  .dbl { border-top: 2px solid #000; margin: 4px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { vertical-align: top; padding: 1px 0; }
  .label { width: 55%; }
  .value { width: 45%; text-align: right; font-weight: bold; }
  .item-name { font-weight: bold; padding-top: 3px; }
  .item-qty { color: #555; }
  .item-sub { text-align: right; }
  .item-discount { color: #c00; }
  .item-note { color: #777; font-style: italic; }
  .total-row td { font-weight: bold; font-size: 13px; }
  .footer { text-align: center; margin-top: 6px; font-style: italic; color: #555; }
</style>
</head>
<body>
  <div class="header">
    <p class="center"><strong>${escHtml(config.restaurantName)}</strong></p>
    ${config.restaurantAddress ? `<p class="center">${escHtml(config.restaurantAddress)}</p>` : ''}
    ${config.restaurantPhone   ? `<p class="center">Tel: ${escHtml(config.restaurantPhone)}</p>` : ''}
    ${order.storeName          ? `<p class="center">${escHtml(order.storeName)}</p>` : ''}
  </div>
  <div class="dbl"></div>
  <table>
    <tr><td class="label">No</td><td class="value">${escHtml(order.orderNumber)}</td></tr>
    <tr><td class="label">Date</td><td class="value">${formatDate(order.orderDate)}</td></tr>
    <tr><td class="label">Time</td><td class="value">${formatTime(order.orderDate)}</td></tr>
    <tr><td class="label">Cashier</td><td class="value">${escHtml(order.cashierName ?? order.cashierId)}</td></tr>
    <tr><td class="label">Type</td><td class="value">${order.orderType === 'dine_in' ? 'Dine In' : 'Take Away'}</td></tr>
    ${order.tableNumber  ? `<tr><td class="label">Table</td><td class="value">${escHtml(order.tableNumber)}</td></tr>` : ''}
    ${order.customerName ? `<tr><td class="label">Customer</td><td class="value">${escHtml(order.customerName)}</td></tr>` : ''}
  </table>
  <div class="sep"></div>
  <table>${itemRows}</table>
  <div class="sep"></div>
  <table>
    <tr><td class="label">Subtotal</td><td class="value">${formatRp(order.subtotal)}</td></tr>
    ${order.discountAmount > 0 ? `<tr><td class="label">Discount</td><td class="value">-${formatRp(order.discountAmount)}</td></tr>` : ''}
    ${order.taxAmount > 0 ? `<tr><td class="label">Tax (${order.taxPercent}%)</td><td class="value">${formatRp(order.taxAmount)}</td></tr>` : ''}
    ${order.serviceChargeAmount > 0 ? `<tr><td class="label">Service (${order.serviceChargePercent}%)</td><td class="value">${formatRp(order.serviceChargeAmount)}</td></tr>` : ''}
  </table>
  <div class="dbl"></div>
  <table class="total-row">
    <tr><td class="label">TOTAL</td><td class="value">${formatRp(order.grandTotal)}</td></tr>
  </table>
  <div class="dbl"></div>
  <table>
    <tr><td class="label">Payment</td><td class="value">${paymentMethodLabel(payment.paymentMethod)}</td></tr>
    ${payment.receivedAmount !== undefined ? `<tr><td class="label">Received</td><td class="value">${formatRp(payment.receivedAmount)}</td></tr>` : ''}
    ${payment.changeAmount   !== undefined ? `<tr><td class="label">Change</td><td class="value">${formatRp(payment.changeAmount)}</td></tr>` : ''}
    ${payment.qrisReferenceNumber ? `<tr><td class="label">Ref</td><td class="value">${escHtml(payment.qrisReferenceNumber)}</td></tr>` : ''}
  </table>
  <div class="sep"></div>
  ${config.footerMessage ? `<p class="footer">${escHtml(config.footerMessage)}</p>` : ''}
</body>
</html>`
  }
}

// ── Helpers ───────────────────────────────────────────────────

function center(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width)
  const padding = Math.floor((width - text.length) / 2)
  return ' '.repeat(padding) + text
}

function pair(label: string, value: string, width: number): string {
  const space = width - label.length - value.length
  if (space <= 0) return `${label} ${value}`
  return label + ' '.repeat(space) + value
}

function formatRp(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

function paymentMethodLabel(method: string): string {
  const map: Record<string, string> = {
    cash: 'Tunai', qris: 'QRIS',
    edc_debit: 'Debit', edc_credit: 'Kredit', transfer: 'Transfer',
  }
  return map[method] ?? method
}

function escHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
