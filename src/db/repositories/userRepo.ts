import { getDb, withDbTransaction } from '../database';
import { User, UserRole } from '../../types';
import { verifyPin, hashPin, generateSalt } from '../../utils/crypto';

export async function authenticateUser(role: UserRole, pin: string): Promise<User | null> {
  const db = await getDb();
  const rows = await db.getAllAsync<User>(
    'SELECT * FROM users WHERE role = ? LIMIT 1',
    [role]
  );

  if (!rows || rows.length === 0) {
    return null;
  }

  const user = rows[0];
  const isValid = await verifyPin(pin, user.salt, user.pin_hash);
  if (!isValid) {
    return null;
  }

  return user;
}

export async function changeUserPin(role: UserRole, oldPin: string, newPin: string): Promise<{ success: boolean; message: string }> {
  const db = await getDb();
  const rows = await db.getAllAsync<User>(
    'SELECT * FROM users WHERE role = ? LIMIT 1',
    [role]
  );

  if (!rows || rows.length === 0) {
    return { success: false, message: 'User not found' };
  }

  const user = rows[0];
  const isValid = await verifyPin(oldPin, user.salt, user.pin_hash);
  if (!isValid) {
    return { success: false, message: 'Current PIN is incorrect' };
  }

  if (newPin.length < 4) {
    return { success: false, message: 'PIN must be at least 4 digits' };
  }

  const newSalt = await generateSalt();
  const newHash = await hashPin(newPin, newSalt);

  await db.runAsync(
    'UPDATE users SET pin_hash = ?, salt = ? WHERE role = ?',
    [newHash, newSalt, role]
  );

  return { success: true, message: 'PIN changed successfully' };
}
