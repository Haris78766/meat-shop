import { SaleRecord, ShopSettings } from '../types';
import { formatCurrency, formatUnit, formatDisplayDate } from '../utils/formatters';

export function generateReceiptHtml(
  sale: SaleRecord,
  settings: ShopSettings,
  customerPreviousBalance: number = 0
): string {
  const itemsHtml = (sale.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td style="padding: 6px 0; border-bottom: 1px dashed #ddd; text-align: left;">
          ${idx + 1}. ${item.product_name}
        </td>
        <td style="padding: 6px 0; border-bottom: 1px dashed #ddd; text-align: center;">
          ${formatUnit(item.quantity, item.unit)}
        </td>
        <td style="padding: 6px 0; border-bottom: 1px dashed #ddd; text-align: right;">
          ${formatCurrency(item.unit_price)}
        </td>
        <td style="padding: 6px 0; border-bottom: 1px dashed #ddd; text-align: right; font-weight: bold;">
          ${formatCurrency(item.subtotal)}
        </td>
      </tr>
    `
    )
    .join('');

  const currentRemainingBalance = customerPreviousBalance + sale.credit_amount;

  return `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body {
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          color: #1a202c;
          padding: 24px;
          margin: 0;
          max-width: 420px;
          margin: 0 auto;
        }
        .header {
          text-align: center;
          border-bottom: 2px solid #6E1B24;
          padding-bottom: 12px;
          margin-bottom: 16px;
        }
        .brand-title {
          font-size: 22px;
          font-weight: 900;
          color: #6E1B24;
          margin: 0;
          letter-spacing: 1px;
        }
        .brand-urdu {
          font-size: 18px;
          font-weight: bold;
          color: #6E1B24;
          margin: 4px 0;
        }
        .shop-info {
          font-size: 11px;
          color: #4a5568;
          margin: 2px 0;
        }
        .meta-box {
          display: flex;
          justify-content: space-between;
          font-size: 12px;
          margin-bottom: 12px;
          background-color: #f7f8fa;
          padding: 8px 12px;
          border-radius: 6px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          margin-bottom: 16px;
        }
        th {
          border-bottom: 2px solid #6E1B24;
          padding: 6px 0;
          color: #6E1B24;
          font-size: 11px;
          text-transform: uppercase;
        }
        .totals-table {
          width: 100%;
          font-size: 12px;
          margin-top: 8px;
          border-top: 1px dashed #6E1B24;
          padding-top: 8px;
        }
        .totals-table td {
          padding: 3px 0;
        }
        .grand-total {
          font-size: 16px;
          font-weight: 900;
          color: #6E1B24;
          border-top: 2px solid #6E1B24;
          border-bottom: 2px solid #6E1B24;
          padding: 6px 0;
        }
        .footer {
          text-align: center;
          font-size: 11px;
          color: #718096;
          margin-top: 24px;
          border-top: 1px solid #e2e8f0;
          padding-top: 12px;
        }
        .barcode {
          letter-spacing: 4px;
          font-weight: bold;
          margin-top: 8px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1 class="brand-title">${settings.shop_name}</h1>
        <div class="brand-urdu">گلزار مٹن شاپ</div>
        <div class="shop-info">${settings.shop_subtitle}</div>
        <div class="shop-info">${settings.shop_address}</div>
        <div class="shop-info">Phone: ${settings.contact_number}</div>
      </div>

      <div class="meta-box">
        <div>
          <strong>Bill:</strong> ${sale.bill_no}<br />
          <strong>Token:</strong> #${sale.token_no}<br />
          <strong>Customer:</strong> ${sale.customer_name}
        </div>
        <div style="text-align: right;">
          <strong>Date:</strong> ${formatDisplayDate(sale.date)}<br />
          <strong>Pay Mode:</strong> ${sale.payment_method.toUpperCase()}<br />
          ${sale.customer_mobile ? `<strong>Mob:</strong> ${sale.customer_mobile}` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="text-align: left;">Item</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Rate</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <table class="totals-table">
        <tr>
          <td>Subtotal:</td>
          <td style="text-align: right; font-weight: 600;">${formatCurrency(sale.subtotal)}</td>
        </tr>
        ${
          sale.discount_amount > 0
            ? `
        <tr>
          <td>Membership Discount (${sale.discount_percent}%):</td>
          <td style="text-align: right; color: #15803D;">-${formatCurrency(sale.discount_amount)}</td>
        </tr>
        `
            : ''
        }
        <tr class="grand-total">
          <td>NET PAYABLE:</td>
          <td style="text-align: right;">${formatCurrency(sale.net_total)}</td>
        </tr>
        <tr>
          <td>Cash Received:</td>
          <td style="text-align: right; font-weight: bold;">${formatCurrency(sale.cash_received)}</td>
        </tr>
        ${
          sale.credit_amount > 0
            ? `
        <tr>
          <td style="color: #B91C1C;">Credit Added to Khata:</td>
          <td style="text-align: right; color: #B91C1C; font-weight: bold;">${formatCurrency(sale.credit_amount)}</td>
        </tr>
        `
            : ''
        }
        ${
          sale.customer_id
            ? `
        <tr>
          <td style="color: #718096;">Total Outstanding Balance:</td>
          <td style="text-align: right; font-weight: bold; color: ${
            currentRemainingBalance > 0 ? '#B91C1C' : '#15803D'
          };">
            ${formatCurrency(currentRemainingBalance)}
          </td>
        </tr>
        `
            : ''
        }
      </table>

      <div class="footer">
        <div>Thank you for choosing fresh & hygienic meat!</div>
        <div style="font-weight: bold; margin-top: 4px;">آپ کی تشریف آوری کا بہت شکریہ</div>
        <div class="barcode">*${sale.bill_no}*</div>
      </div>
    </body>
  </html>
  `;
}
