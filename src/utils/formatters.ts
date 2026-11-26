/**
 * Format currency in Pakistani Rupees (PKR)
 */
export function formatCurrency(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return 'Rs. 0';
  const rounded = Math.round(amount);
  return `Rs. ${rounded.toLocaleString('en-PK')}`;
}

/**
 * Format numbers with unit (e.g. 12.50 kg, 4 nos)
 */
export function formatUnit(amount: number, unit: string): string {
  if (isNaN(amount) || amount === null || amount === undefined) return `0 ${unit}`;
  if (unit === 'kg') {
    return `${Number(amount.toFixed(2))} kg`;
  }
  return `${Math.round(amount)} ${unit}`;
}

/**
 * Format percentage (e.g. 52.5%)
 */
export function formatPercent(rate: number): string {
  if (isNaN(rate) || rate === null || rate === undefined) return '0.0%';
  return `${rate.toFixed(1)}%`;
}

/**
 * Normalize Pakistani phone number for WhatsApp wa.me links
 * Handles 03001234567 -> 923001234567
 * +923001234567 -> 923001234567
 * 0300-1234567 -> 923001234567
 */
export function normalizePakistaniPhone(phone: string): string {
  if (!phone) return '';
  const digitsOnly = phone.replace(/[^0-9]/g, '');
  if (digitsOnly.startsWith('92')) {
    return digitsOnly;
  }
  if (digitsOnly.startsWith('0')) {
    return `92${digitsOnly.substring(1)}`;
  }
  if (digitsOnly.length === 10) {
    return `92${digitsOnly}`;
  }
  return digitsOnly;
}

/**
 * Get current date string in YYYY-MM-DD
 */
export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Format human readable date
 */
export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      return d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

/**
 * Calculate Net Landed Cost
 */
export function calculateNetLandedCost(
  purchaseCost: number,
  transportCost: number,
  laborCost: number,
  adminCost: number
): number {
  return (purchaseCost || 0) + (transportCost || 0) + (laborCost || 0) + (adminCost || 0);
}

/**
 * Calculate Cost per live kg
 */
export function calculateCostPerLiveKg(netLandedCost: number, liveWeightKg: number): number {
  if (!liveWeightKg || liveWeightKg <= 0) return 0;
  return Number((netLandedCost / liveWeightKg).toFixed(2));
}

/**
 * Calculate Dressing Percentage
 */
export function calculateDressingPercentage(dressedWeightKg: number, liveWeightKg: number): number {
  if (!liveWeightKg || liveWeightKg <= 0) return 0;
  return Number(((dressedWeightKg / liveWeightKg) * 100).toFixed(2));
}
