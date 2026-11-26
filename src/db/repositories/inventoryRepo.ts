import { getDb, withDbTransaction } from '../database';
import { InventoryItem, InventoryMovement } from '../../types';

export async function getAllInventory(): Promise<InventoryItem[]> {
  const db = await getDb();
  return await db.getAllAsync<InventoryItem>(
    'SELECT * FROM inventory ORDER BY category ASC, product_name ASC'
  );
}

export async function getLowStockItems(): Promise<InventoryItem[]> {
  const db = await getDb();
  return await db.getAllAsync<InventoryItem>(
    'SELECT * FROM inventory WHERE current_stock <= minimum_threshold ORDER BY current_stock ASC'
  );
}

export async function processMinceConversion(params: {
  date: string;
  source_meat_kg: number;
  mince_produced_kg: number;
  waste_kg?: number;
  notes?: string;
}): Promise<void> {
  if (params.source_meat_kg <= 0) throw new Error('Source meat quantity must be greater than 0 kg');
  if (params.mince_produced_kg <= 0) throw new Error('Mince produced quantity must be greater than 0 kg');

  const waste = params.waste_kg || Math.max(0, params.source_meat_kg - params.mince_produced_kg);

  await withDbTransaction(async (tx) => {
    // 1. Verify source meat stock
    const meatStockRows = await tx.getAllAsync<{ current_stock: number }>(
      'SELECT current_stock FROM inventory WHERE product_id = ?',
      ['dressed_meat']
    );

    const available = meatStockRows[0]?.current_stock || 0;
    if (available < params.source_meat_kg) {
      throw new Error(
        `Insufficient dressed meat stock. Available: ${available.toFixed(2)} kg, Requested: ${params.source_meat_kg.toFixed(2)} kg`
      );
    }

    const nowIso = new Date().toISOString();

    // 2. Insert mince processing record
    const res = await tx.runAsync(
      `INSERT INTO mince_processing (date, source_meat_kg, mince_produced_kg, waste_kg, notes) 
       VALUES (?, ?, ?, ?, ?)`,
      [params.date, params.source_meat_kg, params.mince_produced_kg, waste, params.notes || '']
    );
    const procId = res.lastInsertRowId;

    // 3. Deduct source meat
    await tx.runAsync(
      'UPDATE inventory SET current_stock = current_stock - ?, last_updated = ? WHERE product_id = ?',
      [params.source_meat_kg, nowIso, 'dressed_meat']
    );
    const newMeatBal = available - params.source_meat_kg;
    await tx.runAsync(
      `INSERT INTO inventory_movements (product_id, reference_type, reference_id, quantity, unit, balance_after, created_at, notes) 
       VALUES ('dressed_meat', 'mince_out', ?, ?, 'kg', ?, ?, ?)`,
      [String(procId), params.source_meat_kg, newMeatBal, nowIso, 'Converted to mince']
    );

    // 4. Add to mince inventory
    const minceRows = await tx.getAllAsync<{ current_stock: number }>(
      'SELECT current_stock FROM inventory WHERE product_id = ?',
      ['mince']
    );
    const prevMince = minceRows[0]?.current_stock || 0;
    const newMinceBal = prevMince + params.mince_produced_kg;

    await tx.runAsync(
      'UPDATE inventory SET current_stock = current_stock + ?, last_updated = ? WHERE product_id = ?',
      [params.mince_produced_kg, nowIso, 'mince']
    );
    await tx.runAsync(
      `INSERT INTO inventory_movements (product_id, reference_type, reference_id, quantity, unit, balance_after, created_at, notes) 
       VALUES ('mince', 'mince_in', ?, ?, 'kg', ?, ?, ?)`,
      [String(procId), params.mince_produced_kg, newMinceBal, nowIso, 'Mince production']
    );
  });
}

export async function adjustStock(
  productId: string,
  adjustmentQty: number,
  reason: string
): Promise<void> {
  await withDbTransaction(async (tx) => {
    const rows = await tx.getAllAsync<{ current_stock: number; unit: string }>(
      'SELECT current_stock, unit FROM inventory WHERE product_id = ?',
      [productId]
    );
    if (!rows || rows.length === 0) throw new Error('Product not found in inventory');

    const item = rows[0];
    const newStock = Math.max(0, item.current_stock + adjustmentQty);
    const nowIso = new Date().toISOString();

    await tx.runAsync(
      'UPDATE inventory SET current_stock = ?, last_updated = ? WHERE product_id = ?',
      [newStock, nowIso, productId]
    );

    await tx.runAsync(
      `INSERT INTO inventory_movements (product_id, reference_type, reference_id, quantity, unit, balance_after, created_at, notes) 
       VALUES (?, 'adjustment', 'MANUAL', ?, ?, ?, ?, ?)`,
      [productId, adjustmentQty, item.unit, newStock, nowIso, reason || 'Admin authorized stock adjustment']
    );
  });
}
