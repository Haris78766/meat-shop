import { getDb } from '../database';
import { ShopSettings } from '../../types';
import { DEFAULT_SETTINGS } from '../../constants';

export async function getShopSettings(): Promise<ShopSettings> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');

  const settings: any = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    try {
      settings[r.key] = JSON.parse(r.value);
    } catch {
      settings[r.key] = r.value;
    }
  }

  return settings as ShopSettings;
}

export async function updateShopSetting(key: string, value: any): Promise<void> {
  const db = await getDb();
  const valStr = typeof value === 'object' ? JSON.stringify(value) : String(value);
  const nowIso = new Date().toISOString();
  await db.runAsync(
    'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
    [key, valStr, nowIso]
  );
}

export async function updateAllSettings(newSettings: Partial<ShopSettings>): Promise<void> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  for (const [key, value] of Object.entries(newSettings)) {
    const valStr = typeof value === 'object' ? JSON.stringify(value) : String(value);
    await db.runAsync(
      'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
      [key, valStr, nowIso]
    );
  }
}
