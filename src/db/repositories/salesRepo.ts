import { getDb, withDbTransaction } from '../database';
import { SaleRecord, CartItem, PaymentMethod } from '../../types';
import { formatBillNo } from '../../utils/crypto';

export async function getNextBillNumber(dateStr: string): Promise<string> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ count: number }>(
    'SELECT count(*) as count FROM sales WHERE date = ?',
    [dateStr]
  );
  const nextSeq = (rows[0]?.count || 0) + 1;
  return formatBillNo(dateStr, nextSeq);
}

export async function getNextTokenNumber(dateStr: string): Promise<number> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ max_token: number }>(
    'SELECT COALESCE(MAX(token_no), 100) as max_token FROM sales WHERE date = ?',
    [dateStr]
  );
  return (rows[0]?.max_token || 100) + 1;
}

export async function getAllSales(limit: number = 50): Promise<SaleRecord[]> {
  const db = await getDb();
  const sales = await db.getAllAsync<SaleRecord>(
    'SELECT * FROM sales ORDER BY id DESC LIMIT ?',
    [limit]
  );

  for (const s of sales) {
    s.items = await db.getAllAsync(
      'SELECT * FROM sale_items WHERE sale_id = ?',
      [s.id]
    );
  }

  return sales;
}

export async function getSaleById(saleId: number): Promise<SaleRecord | null> {
  const db = await getDb();
  const rows = await db.getAllAsync<SaleRecord>('SELECT * FROM sales WHERE id = ?', [saleId]);
  if (!rows || rows.length === 0) return null;

  const sale = rows[0];
  sale.items = await db.getAllAsync('SELECT * FROM sale_items WHERE sale_id = ?', [sale.id]);
  return sale;
}

export async function saveSaleTransaction(params: {
  date: string;
  customerId?: number | null;
  customerName: string;
  customerMobile?: string;
  items: CartItem[];
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  netTotal: number;
  cashReceived: number;
  creditAmount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
}): Promise<{ saleId: number; billNo: string; tokenNo: number }> {
  if (!params.items || params.items.length === 0) {
    throw new Error('Cart is empty. Please add items before saving.');
  }

  if (params.creditAmount > 0 && !params.customerId) {
    throw new Error('Customer selection is required for credit transactions.');
  }

  const expectedNet = Math.round(params.subtotal - params.discountAmount);
  const totalAllocated = Math.round(params.cashReceived + params.creditAmount);

  if (Math.abs(expectedNet - totalAllocated) > 1) {
    throw new Error(
      `Payment allocation mismatch. Net Bill is Rs. ${expectedNet}, but allocated cash + credit is Rs. ${totalAllocated}.`
    );
  }

  return await withDbTransaction(async (tx) => {
    // 1. Verify stock availability for each item
    for (const item of params.items) {
      if (item.product_id === 'mincing_charge') continue; // Service fee, no inventory deduction

      const invRows = await tx.getAllAsync<{ current_stock: number; product_name: string }>(
        'SELECT current_stock, product_name FROM inventory WHERE product_id = ?',
        [item.product_id]
      );

      if (invRows && invRows.length > 0) {
        const available = invRows[0].current_stock;
        if (available < item.quantity) {
          throw new Error(
            `Insufficient stock for "${item.product_name}". Available: ${available} ${item.unit}, Requested: ${item.quantity} ${item.unit}.`
          );
        }
      }
    }

    const billNo = await getNextBillNumber(params.date);
    const tokenNo = await getNextTokenNumber(params.date);
    const nowIso = new Date().toISOString();

    // 2. Insert Sale Header
    const saleRes = await tx.runAsync(
      `INSERT INTO sales 
       (bill_no, date, customer_id, customer_name, customer_mobile, subtotal, discount_percent, discount_amount, 
        net_total, cash_received, credit_amount, payment_method, token_no, notes) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        billNo,
        params.date,
        params.customerId || null,
        params.customerName,
        params.customerMobile || '',
        params.subtotal,
        params.discountPercent,
        params.discountAmount,
        params.netTotal,
        params.cashReceived,
        params.creditAmount,
        params.paymentMethod,
        tokenNo,
        params.notes || '',
      ]
    );

    const saleId = saleRes.lastInsertRowId;

    // 3. Insert Sale Line Items and Deduct Inventory
    for (const item of params.items) {
      await tx.runAsync(
        `INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [saleId, item.product_id, item.product_name, item.quantity, item.unit, item.unit_price, item.subtotal]
      );

      if (item.product_id !== 'mincing_charge') {
        await tx.runAsync(
          'UPDATE inventory SET current_stock = current_stock - ?, last_updated = ? WHERE product_id = ?',
          [item.quantity, nowIso, item.product_id]
        );

        const newStockRow = await tx.getAllAsync<{ current_stock: number }>(
          'SELECT current_stock FROM inventory WHERE product_id = ?',
          [item.product_id]
        );
        const newBal = newStockRow[0]?.current_stock || 0;

        await tx.runAsync(
          `INSERT INTO inventory_movements (product_id, reference_type, reference_id, quantity, unit, balance_after, created_at, notes) 
           VALUES (?, 'sale', ?, ?, ?, ?, ?, ?)`,
          [item.product_id, billNo, item.quantity, item.unit, newBal, nowIso, `Sale Bill ${billNo}`]
        );
      }
    }

    // 4. If credit extended, update customer balance & ledger
    if (params.creditAmount > 0 && params.customerId) {
      await tx.runAsync(
        'UPDATE customers SET current_balance = current_balance + ? WHERE id = ?',
        [params.creditAmount, params.customerId]
      );

      const custRow = await tx.getAllAsync<{ current_balance: number }>(
        'SELECT current_balance FROM customers WHERE id = ?',
        [params.customerId]
      );
      const newCustBal = custRow[0]?.current_balance || params.creditAmount;

      await tx.runAsync(
        `INSERT INTO customer_ledger (customer_id, date, type, amount, balance_after, reference_id, notes) 
         VALUES (?, ?, 'sale_credit', ?, ?, ?, ?)`,
        [params.customerId, params.date, params.creditAmount, newCustBal, billNo, `Credit Sale ${billNo}`]
      );
    }

    // 5. If cash was received, record payment
    if (params.cashReceived > 0 && params.customerId) {
      await tx.runAsync(
        `INSERT INTO payments (customer_id, sale_id, payment_date, amount, payment_method, notes) 
         VALUES (?, ?, ?, ?, 'Cash', ?)`,
        [params.customerId, saleId, params.date, params.cashReceived, `Sale Bill ${billNo} Cash Settlement`]
      );
    }

    return { saleId, billNo, tokenNo };
  });
}
