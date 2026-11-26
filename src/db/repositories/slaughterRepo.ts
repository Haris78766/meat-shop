import { getDb, withDbTransaction } from '../database';
import { SlaughterRecord, AnimalType } from '../../types';
import { calculateDressingPercentage } from '../../utils/formatters';

export async function getAllSlaughterRecords(): Promise<SlaughterRecord[]> {
  const db = await getDb();
  return await db.getAllAsync<SlaughterRecord>(
    `SELECT s.*, b.batch_no 
     FROM slaughter_records s 
     JOIN purchase_batches b ON s.batch_id = b.id 
     ORDER BY s.slaughter_date DESC, s.id DESC`
  );
}

export async function recordSlaughter(params: {
  batch_id: number;
  slaughter_date: string;
  animal_type: AnimalType;
  animals_slaughtered: number;
  live_weight_kg: number;
  dressed_meat_kg: number;
  liver_kg: number;
  fat_kg: number;
  lungs_count: number;
  kidneys_count: number;
  heart_count: number;
  tripe_count: number;
  testicles_count: number;
  brain_count: number;
  head_count: number;
  trotters_count: number;
  skin_count: number;
  notes?: string;
}): Promise<number> {
  if (params.animals_slaughtered <= 0) throw new Error('Number of animals slaughtered must be greater than 0');
  if (params.live_weight_kg <= 0) throw new Error('Live weight must be greater than 0');
  if (params.dressed_meat_kg <= 0) throw new Error('Dressed meat weight must be greater than 0');

  const dressingPercentage = calculateDressingPercentage(params.dressed_meat_kg, params.live_weight_kg);

  return await withDbTransaction(async (tx) => {
    // 1. Verify batch and available animals
    const batchRows = await tx.getAllAsync<{ remaining_animals: number; batch_no: string }>(
      'SELECT remaining_animals, batch_no FROM purchase_batches WHERE id = ?',
      [params.batch_id]
    );

    if (!batchRows || batchRows.length === 0) {
      throw new Error('Selected purchase batch does not exist');
    }

    const batch = batchRows[0];
    if (batch.remaining_animals < params.animals_slaughtered) {
      throw new Error(
        `Cannot slaughter ${params.animals_slaughtered} animals. Only ${batch.remaining_animals} available in batch ${batch.batch_no}.`
      );
    }

    // 2. Insert slaughter record
    const res = await tx.runAsync(
      `INSERT INTO slaughter_records 
       (batch_id, slaughter_date, animal_type, animals_slaughtered, live_weight_kg, dressed_meat_kg, 
        liver_kg, fat_kg, lungs_count, kidneys_count, heart_count, tripe_count, testicles_count, 
        brain_count, head_count, trotters_count, skin_count, dressing_percentage, notes) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.batch_id,
        params.slaughter_date,
        params.animal_type,
        params.animals_slaughtered,
        params.live_weight_kg,
        params.dressed_meat_kg,
        params.liver_kg || 0,
        params.fat_kg || 0,
        params.lungs_count || 0,
        params.kidneys_count || 0,
        params.heart_count || 0,
        params.tripe_count || 0,
        params.testicles_count || 0,
        params.brain_count || 0,
        params.head_count || 0,
        params.trotters_count || 0,
        params.skin_count || 0,
        dressingPercentage,
        params.notes || '',
      ]
    );

    const slaughterId = res.lastInsertRowId;

    // 3. Deduct animals from batch
    await tx.runAsync(
      'UPDATE purchase_batches SET remaining_animals = remaining_animals - ? WHERE id = ?',
      [params.animals_slaughtered, params.batch_id]
    );

    // 4. Update inventory and movements
    const producedItems: { product_id: string; quantity: number; unit: string }[] = [
      { product_id: 'dressed_meat', quantity: params.dressed_meat_kg, unit: 'kg' },
      { product_id: 'liver', quantity: params.liver_kg || 0, unit: 'kg' },
      { product_id: 'fat', quantity: params.fat_kg || 0, unit: 'kg' },
      { product_id: 'lungs', quantity: params.lungs_count || 0, unit: 'nos' },
      { product_id: 'kidneys', quantity: params.kidneys_count || 0, unit: 'nos' },
      { product_id: 'heart', quantity: params.heart_count || 0, unit: 'nos' },
      { product_id: 'tripe', quantity: params.tripe_count || 0, unit: 'nos' },
      { product_id: 'testicles', quantity: params.testicles_count || 0, unit: 'set' },
      { product_id: 'brain', quantity: params.brain_count || 0, unit: 'each' },
      { product_id: 'head', quantity: params.head_count || 0, unit: 'each' },
      { product_id: 'trotters', quantity: params.trotters_count || 0, unit: 'set' },
      { product_id: 'skin', quantity: params.skin_count || 0, unit: 'each' },
    ];

    const nowIso = new Date().toISOString();

    for (const item of producedItems) {
      if (item.quantity > 0) {
        await tx.runAsync(
          'UPDATE inventory SET current_stock = current_stock + ?, last_updated = ? WHERE product_id = ?',
          [item.quantity, nowIso, item.product_id]
        );

        const invRow = await tx.getAllAsync<{ current_stock: number }>(
          'SELECT current_stock FROM inventory WHERE product_id = ?',
          [item.product_id]
        );
        const newBalance = invRow[0]?.current_stock || item.quantity;

        await tx.runAsync(
          `INSERT INTO inventory_movements (product_id, reference_type, reference_id, quantity, unit, balance_after, created_at, notes) 
           VALUES (?, 'slaughter', ?, ?, ?, ?, ?, ?)`,
          [
            item.product_id,
            String(slaughterId),
            item.quantity,
            item.unit,
            newBalance,
            nowIso,
            `Slaughter from batch ${batch.batch_no}`,
          ]
        );
      }
    }

    return slaughterId;
  });
}
