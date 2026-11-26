import { getDb, withDbTransaction } from '../database';
import { Customer, CustomerLedgerEntry } from '../../types';

export async function getAllCustomers(): Promise<Customer[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    name: string;
    mobile: string;
    address: string;
    membership_status: number;
    discount_percent: number;
    opening_balance: number;
    current_balance: number;
    created_at: string;
  }>('SELECT * FROM customers ORDER BY name ASC');

  return rows.map((r) => ({
    ...r,
    membership_status: Boolean(r.membership_status),
  }));
}

export async function searchCustomers(query: string): Promise<Customer[]> {
  const db = await getDb();
  const term = `%${query.trim()}%`;
  const rows = await db.getAllAsync<{
    id: number;
    name: string;
    mobile: string;
    address: string;
    membership_status: number;
    discount_percent: number;
    opening_balance: number;
    current_balance: number;
    created_at: string;
  }>(
    'SELECT * FROM customers WHERE name LIKE ? OR mobile LIKE ? ORDER BY name ASC LIMIT 20',
    [term, term]
  );

  return rows.map((r) => ({
    ...r,
    membership_status: Boolean(r.membership_status),
  }));
}

export async function getCustomerById(id: number): Promise<Customer | null> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    name: string;
    mobile: string;
    address: string;
    membership_status: number;
    discount_percent: number;
    opening_balance: number;
    current_balance: number;
    created_at: string;
  }>('SELECT * FROM customers WHERE id = ? LIMIT 1', [id]);

  if (!rows || rows.length === 0) return null;
  return {
    ...rows[0],
    membership_status: Boolean(rows[0].membership_status),
  };
}

export async function createCustomer(params: {
  name: string;
  mobile: string;
  address?: string;
  membership_status?: boolean;
  discount_percent?: number;
  opening_balance?: number;
}): Promise<Customer> {
  if (!params.name.trim()) throw new Error('Customer name is required');
  if (!params.mobile.trim()) throw new Error('Customer mobile number is required');

  const nowIso = new Date().toISOString();
  const opening = params.opening_balance || 0;
  const isMember = params.membership_status ? 1 : 0;
  const discount = params.discount_percent || (params.membership_status ? 5 : 0);

  return await withDbTransaction(async (tx) => {
    const res = await tx.runAsync(
      `INSERT INTO customers 
       (name, mobile, address, membership_status, discount_percent, opening_balance, current_balance, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.name.trim(),
        params.mobile.trim(),
        params.address || '',
        isMember,
        discount,
        opening,
        opening,
        nowIso,
      ]
    );

    const custId = res.lastInsertRowId;

    if (opening > 0) {
      const today = nowIso.split('T')[0];
      await tx.runAsync(
        `INSERT INTO customer_ledger (customer_id, date, type, amount, balance_after, reference_id, notes) 
         VALUES (?, ?, 'opening_balance', ?, ?, 'OPENING', 'Opening balance record')`,
        [custId, today, opening, opening]
      );
    }

    return {
      id: custId,
      name: params.name.trim(),
      mobile: params.mobile.trim(),
      address: params.address || '',
      membership_status: Boolean(params.membership_status),
      discount_percent: discount,
      opening_balance: opening,
      current_balance: opening,
      created_at: nowIso,
    };
  });
}

export async function receiveCustomerPayment(params: {
  customerId: number;
  date: string;
  amount: number;
  paymentMethod?: string;
  notes?: string;
}): Promise<{ newBalance: number }> {
  if (params.amount <= 0) throw new Error('Payment amount must be greater than 0');

  return await withDbTransaction(async (tx) => {
    const custRows = await tx.getAllAsync<{ current_balance: number; name: string }>(
      'SELECT current_balance, name FROM customers WHERE id = ?',
      [params.customerId]
    );

    if (!custRows || custRows.length === 0) {
      throw new Error('Customer not found');
    }

    const currentBal = custRows[0].current_balance;
    if (params.amount > currentBal) {
      throw new Error(
        `Payment (Rs. ${params.amount}) exceeds outstanding balance (Rs. ${currentBal}). Advance payment is not enabled.`
      );
    }

    const newBal = currentBal - params.amount;

    // 1. Insert payment record
    await tx.runAsync(
      `INSERT INTO payments (customer_id, payment_date, amount, payment_method, notes) 
       VALUES (?, ?, ?, ?, ?)`,
      [params.customerId, params.date, params.amount, params.paymentMethod || 'Cash', params.notes || 'Payment recovery']
    );

    // 2. Update customer balance
    await tx.runAsync('UPDATE customers SET current_balance = ? WHERE id = ?', [newBal, params.customerId]);

    // 3. Insert customer ledger entry
    await tx.runAsync(
      `INSERT INTO customer_ledger (customer_id, date, type, amount, balance_after, reference_id, notes) 
       VALUES (?, ?, 'payment_received', ?, ?, 'PAYMENT', ?)`,
      [params.customerId, params.date, params.amount, newBal, params.notes || 'Payment received']
    );

    return { newBalance: newBal };
  });
}

export async function getCustomerLedger(customerId: number): Promise<CustomerLedgerEntry[]> {
  const db = await getDb();
  return await db.getAllAsync<CustomerLedgerEntry>(
    'SELECT * FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, id DESC',
    [customerId]
  );
}
