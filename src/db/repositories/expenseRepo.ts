import { getDb } from '../database';
import { ExpenseRecord, ExpenseCategory } from '../../types';

export async function getAllExpenses(limit: number = 50): Promise<ExpenseRecord[]> {
  const db = await getDb();
  return await db.getAllAsync<ExpenseRecord>(
    'SELECT * FROM expenses ORDER BY date DESC, id DESC LIMIT ?',
    [limit]
  );
}

export async function getExpensesForRange(startDate: string, endDate: string): Promise<ExpenseRecord[]> {
  const db = await getDb();
  return await db.getAllAsync<ExpenseRecord>(
    'SELECT * FROM expenses WHERE date >= ? AND date <= ? ORDER BY date DESC, id DESC',
    [startDate, endDate]
  );
}

export async function addExpense(params: {
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  notes?: string;
}): Promise<ExpenseRecord> {
  if (params.amount <= 0) throw new Error('Expense amount must be greater than 0');
  if (!params.description.trim()) throw new Error('Expense description is required');

  const db = await getDb();
  const res = await db.runAsync(
    `INSERT INTO expenses (date, category, description, amount, notes) 
     VALUES (?, ?, ?, ?, ?)`,
    [params.date, params.category, params.description.trim(), params.amount, params.notes || '']
  );

  return {
    id: res.lastInsertRowId,
    date: params.date,
    category: params.category,
    description: params.description.trim(),
    amount: params.amount,
    notes: params.notes,
  };
}

export async function deleteExpense(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM expenses WHERE id = ?', [id]);
}

export async function getExpensesSummary(startDate: string, endDate: string): Promise<{
  total: number;
  byCategory: { category: string; total: number }[];
}> {
  const db = await getDb();
  const catRows = await db.getAllAsync<{ category: string; total: number }>(
    `SELECT category, SUM(amount) as total 
     FROM expenses 
     WHERE date >= ? AND date <= ? 
     GROUP BY category 
     ORDER BY total DESC`,
    [startDate, endDate]
  );

  const total = catRows.reduce((sum, r) => sum + r.total, 0);
  return { total, byCategory: catRows };
}
