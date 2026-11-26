import { getDb } from '../database';
import { DailyRatesMap, DailyRatesRecord } from '../../types';
import { PRODUCT_CATALOG } from '../../constants';
import { getTodayDateString } from '../../utils/formatters';

export async function getRatesForDate(dateStr: string): Promise<DailyRatesMap> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ rates_json: string }>(
    'SELECT rates_json FROM daily_rates WHERE effective_date = ? LIMIT 1',
    [dateStr]
  );

  if (rows && rows.length > 0) {
    try {
      return JSON.parse(rows[0].rates_json);
    } catch {
      // Fallback
    }
  }

  // If no rates exist for today, check yesterday's rates
  const prevRows = await db.getAllAsync<{ rates_json: string }>(
    'SELECT rates_json FROM daily_rates WHERE effective_date < ? ORDER BY effective_date DESC LIMIT 1',
    [dateStr]
  );

  if (prevRows && prevRows.length > 0) {
    try {
      return JSON.parse(prevRows[0].rates_json);
    } catch {
      // Fallback
    }
  }

  // Fallback to default catalog rates
  const defaultRates: DailyRatesMap = {};
  PRODUCT_CATALOG.forEach((p) => {
    defaultRates[p.id] = p.default_rate;
  });
  return defaultRates;
}

export async function saveDailyRates(dateStr: string, rates: DailyRatesMap): Promise<void> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  await db.runAsync(
    'INSERT OR REPLACE INTO daily_rates (effective_date, rates_json, created_at) VALUES (?, ?, ?)',
    [dateStr, JSON.stringify(rates), nowIso]
  );
}

export async function getHistoricalRates(limit: number = 30): Promise<DailyRatesRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: number; effective_date: string; rates_json: string; created_at: string }>(
    'SELECT * FROM daily_rates ORDER BY effective_date DESC LIMIT ?',
    [limit]
  );

  return rows.map((r) => ({
    id: r.id,
    effective_date: r.effective_date,
    rates: JSON.parse(r.rates_json),
    created_at: r.created_at,
  }));
}

export async function copyYesterdayRates(targetDate: string): Promise<DailyRatesMap> {
  const db = await getDb();
  const prevRows = await db.getAllAsync<{ rates_json: string }>(
    'SELECT rates_json FROM daily_rates WHERE effective_date < ? ORDER BY effective_date DESC LIMIT 1',
    [targetDate]
  );

  let ratesToCopy: DailyRatesMap = {};
  if (prevRows && prevRows.length > 0) {
    ratesToCopy = JSON.parse(prevRows[0].rates_json);
  } else {
    PRODUCT_CATALOG.forEach((p) => {
      ratesToCopy[p.id] = p.default_rate;
    });
  }

  await saveDailyRates(targetDate, ratesToCopy);
  return ratesToCopy;
}
