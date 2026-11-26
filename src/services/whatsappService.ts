import { normalizePakistaniPhone, formatCurrency, formatUnit } from '../utils/formatters';
import { DailyRatesMap, Customer, SaleRecord, ShopSettings } from '../types';
import { PRODUCT_CATALOG } from '../constants';

/**
 * Generate official WhatsApp URL: https://wa.me/92300XXXXXXX?text=ENCODED_MESSAGE
 */
export function buildWhatsAppLink(phone: string, message: string): string {
  const cleanPhone = normalizePakistaniPhone(phone);
  const encodedText = encodeURIComponent(message);
  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

/**
 * Message Template 1: Daily Product Rates
 */
export function createDailyRatesMessage(rates: DailyRatesMap, settings: ShopSettings): string {
  const lines: string[] = [
    `*Assalam-o-Alaikum!*`,
    `✨ *Today's Rates at ${settings.shop_name}* ✨`,
    `📍 ${settings.shop_address}`,
    `📅 ${new Date().toLocaleDateString('en-GB')}`,
    `----------------------------------------`,
  ];

  // Group by category
  lines.push(`🥩 *Meat & Mince (فی کلو):*`);
  if (rates['dressed_meat']) lines.push(`• Dressed Meat (صاف گوشت): Rs. ${rates['dressed_meat']}/kg`);
  if (rates['mince']) lines.push(`• Fresh Mince (قیمہ): Rs. ${rates['mince']}/kg`);
  if (rates['liver']) lines.push(`• Liver (کلیجی): Rs. ${rates['liver']}/kg`);
  if (rates['fat']) lines.push(`• Fat (چربی): Rs. ${rates['fat']}/kg`);

  lines.push(``);
  lines.push(`🍲 *Fresh By-Products (پیک / عدد):*`);
  if (rates['heart']) lines.push(`• Heart (دل): Rs. ${rates['heart']}/nos`);
  if (rates['kidneys']) lines.push(`• Kidneys (گردے): Rs. ${rates['kidneys']}/nos`);
  if (rates['brain']) lines.push(`• Brain (مغز): Rs. ${rates['brain']}/each`);
  if (rates['head']) lines.push(`• Head (سری): Rs. ${rates['head']}/each`);
  if (rates['trotters']) lines.push(`• Trotters (پائے): Rs. ${rates['trotters']}/set`);
  if (rates['tripe']) lines.push(`• Tripe (اوجھڑی): Rs. ${rates['tripe']}/nos`);

  lines.push(`----------------------------------------`);
  lines.push(`🌟 100% Halal, Fresh & Super Cleaned.`);
  lines.push(`📞 Order / Inquiry: ${settings.contact_number}`);
  lines.push(`Thank you for choosing *${settings.shop_name}*!`);

  return lines.join('\n');
}

/**
 * Message Template 2: Outstanding Credit Reminder
 */
export function createCreditReminderMessage(customer: Customer, settings: ShopSettings): string {
  return [
    `*Assalam-o-Alaikum ${customer.name} Sahib,*`,
    ``,
    `This is a gentle reminder regarding your credit balance at *${settings.shop_name}*.`,
    ``,
    `💰 *Current Outstanding Balance:* ${formatCurrency(customer.current_balance)}`,
    ``,
    `Kindly clear your dues at your earliest convenience to maintain your smooth credit account.`,
    ``,
    `Thank you for your valued patronage.`,
    `📞 *Shop Contact:* ${settings.contact_number}`,
    `*Gulzar Mutton Shop Management*`,
  ].join('\n');
}

/**
 * Message Template 3: Customer Bill Receipt
 */
export function createBillReceiptMessage(sale: SaleRecord, settings: ShopSettings, currentBalance?: number): string {
  const itemLines = (sale.items || [])
    .map((item) => `• ${item.product_name}: ${formatUnit(item.quantity, item.unit)} @ Rs. ${item.unit_price} = Rs. ${item.subtotal}`)
    .join('\n');

  const lines = [
    `🧾 *Receipt - ${settings.shop_name}*`,
    `*Bill No:* ${sale.bill_no} (Token #${sale.token_no})`,
    `*Date:* ${sale.date}`,
    `*Customer:* ${sale.customer_name}`,
    `----------------------------------------`,
    itemLines,
    `----------------------------------------`,
    `*Subtotal:* ${formatCurrency(sale.subtotal)}`,
  ];

  if (sale.discount_amount > 0) {
    lines.push(`*Discount (${sale.discount_percent}%):* -${formatCurrency(sale.discount_amount)}`);
  }

  lines.push(`*Net Total:* ${formatCurrency(sale.net_total)}`);
  lines.push(`*Cash Paid:* ${formatCurrency(sale.cash_received)}`);

  if (sale.credit_amount > 0) {
    lines.push(`*Credit Added:* ${formatCurrency(sale.credit_amount)}`);
  }

  if (currentBalance !== undefined && currentBalance > 0) {
    lines.push(`*Total Balance Due:* ${formatCurrency(currentBalance)}`);
  }

  lines.push(`----------------------------------------`);
  lines.push(`Thank you for shopping with us! Have a blessed day.`);

  return lines.join('\n');
}

/**
 * Message Template 4: Daily Business Summary (Admin Outreach)
 */
export function createDailyBusinessSummaryMessage(
  date: string,
  totalSales: number,
  cashCollected: number,
  creditSales: number,
  recoveredPayments: number,
  settings: ShopSettings
): string {
  return [
    `📊 *Daily Business Summary - ${settings.shop_name}*`,
    `📅 *Date:* ${date}`,
    `----------------------------------------`,
    `💰 *Total Sales:* ${formatCurrency(totalSales)}`,
    `💵 *Cash Collected:* ${formatCurrency(cashCollected)}`,
    `📝 *New Credit Given:* ${formatCurrency(creditSales)}`,
    `🤝 *Credit Recovered:* ${formatCurrency(recoveredPayments)}`,
    `----------------------------------------`,
    `End of day closing summary automatically generated.`,
  ].join('\n');
}
