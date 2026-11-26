import * as Crypto from 'expo-crypto';

/**
 * Hash a PIN with a salt using SHA-256
 */
export async function hashPin(pin: string, salt: string): Promise<string> {
  const combined = `${salt}:${pin}:gulzar_mutton_shop_secure`;
  return await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, combined);
}

/**
 * Generate a random cryptographic hex salt
 */
export async function generateSalt(): Promise<string> {
  const randomBytes = await Crypto.getRandomBytesAsync(16);
  return Array.from(randomBytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Verify a PIN against a stored hash and salt
 */
export async function verifyPin(pin: string, salt: string, storedHash: string): Promise<boolean> {
  const computedHash = await hashPin(pin, salt);
  return computedHash.toLowerCase() === storedHash.toLowerCase();
}

/**
 * Generate a sequential or unique batch ID (e.g. G-0001)
 */
export function formatBatchNo(seqNumber: number): string {
  return `G-${seqNumber.toString().padStart(4, '0')}`;
}

/**
 * Generate a unique bill number (e.g. BILL-20261124-001)
 */
export function formatBillNo(dateStr: string, seqNumber: number): string {
  const cleanDate = dateStr.replace(/[^0-9]/g, '');
  return `BILL-${cleanDate}-${seqNumber.toString().padStart(3, '0')}`;
}
