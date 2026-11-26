import { getDb } from '../database';
import { PurchaseBatch, AnimalType } from '../../types';
import { calculateNetLandedCost, calculateCostPerLiveKg } from '../../utils/formatters';
import { formatBatchNo } from '../../utils/crypto';

export async function getAllPurchaseBatches(): Promise<PurchaseBatch[]> {
  const db = await getDb();
  return await db.getAllAsync<PurchaseBatch>(
    'SELECT * FROM purchase_batches ORDER BY purchase_date DESC, id DESC'
  );
}

export async function getAvailableBatchesForSlaughter(): Promise<PurchaseBatch[]> {
  const db = await getDb();
  return await db.getAllAsync<PurchaseBatch>(
    'SELECT * FROM purchase_batches WHERE remaining_animals > 0 ORDER BY purchase_date ASC'
  );
}

export async function getNextBatchNumber(): Promise<string> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ max_id: number }>(
    'SELECT COALESCE(MAX(id), 0) as max_id FROM purchase_batches'
  );
  const nextSeq = (rows[0]?.max_id || 0) + 1;
  return formatBatchNo(nextSeq);
}

export async function createPurchaseBatch(params: {
  purchase_date: string;
  animal_type: AnimalType;
  animal_count: number;
  live_weight_kg: number;
  purchase_cost: number;
  market_name: string;
  transport_cost?: number;
  labor_cost?: number;
  admin_cost?: number;
  notes?: string;
}): Promise<PurchaseBatch> {
  const db = await getDb();

  if (params.animal_count <= 0) throw new Error('Animal count must be greater than 0');
  if (params.live_weight_kg <= 0) throw new Error('Live weight must be greater than 0');
  if (params.purchase_cost <= 0) throw new Error('Purchase cost must be greater than 0');

  const batchNo = await getNextBatchNumber();
  const transport = params.transport_cost || 0;
  const labor = params.labor_cost || 0;
  const admin = params.admin_cost || 0;

  const netLandedCost = calculateNetLandedCost(params.purchase_cost, transport, labor, admin);
  const costPerLiveKg = calculateCostPerLiveKg(netLandedCost, params.live_weight_kg);

  const res = await db.runAsync(
    `INSERT INTO purchase_batches 
     (batch_no, purchase_date, animal_type, animal_count, live_weight_kg, purchase_cost, market_name, 
      transport_cost, labor_cost, admin_cost, net_landed_cost, cost_per_live_kg, remaining_animals, notes) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      batchNo,
      params.purchase_date,
      params.animal_type,
      params.animal_count,
      params.live_weight_kg,
      params.purchase_cost,
      params.market_name || 'Direct / Local Mandi',
      transport,
      labor,
      admin,
      netLandedCost,
      costPerLiveKg,
      params.animal_count, // initially all remaining
      params.notes || '',
    ]
  );

  return {
    id: res.lastInsertRowId,
    batch_no: batchNo,
    purchase_date: params.purchase_date,
    animal_type: params.animal_type,
    animal_count: params.animal_count,
    live_weight_kg: params.live_weight_kg,
    purchase_cost: params.purchase_cost,
    market_name: params.market_name || 'Direct / Local Mandi',
    transport_cost: transport,
    labor_cost: labor,
    admin_cost: admin,
    net_landed_cost: netLandedCost,
    cost_per_live_kg: costPerLiveKg,
    remaining_animals: params.animal_count,
    notes: params.notes,
  };
}
