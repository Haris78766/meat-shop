import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getDb, withDbTransaction } from '../db/database';
import { seedDemoData } from '../db/seed';

export interface DatabaseBackupPayload {
  version: string;
  timestamp: string;
  shop: string;
  data: {
    users: any[];
    settings: any[];
    staff: any[];
    attendance: any[];
    expenses: any[];
    customers: any[];
    customer_ledger: any[];
    daily_rates: any[];
    purchase_batches: any[];
    slaughter_records: any[];
    inventory: any[];
    inventory_movements: any[];
    mince_processing: any[];
    sales: any[];
    sale_items: any[];
    payments: any[];
  };
}

export async function exportDatabaseBackup(): Promise<string> {
  const db = await getDb();

  const backup: DatabaseBackupPayload = {
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    shop: 'GULZAR MUTTON SHOP',
    data: {
      users: await db.getAllAsync('SELECT * FROM users'),
      settings: await db.getAllAsync('SELECT * FROM settings'),
      staff: await db.getAllAsync('SELECT * FROM staff'),
      attendance: await db.getAllAsync('SELECT * FROM attendance'),
      expenses: await db.getAllAsync('SELECT * FROM expenses'),
      customers: await db.getAllAsync('SELECT * FROM customers'),
      customer_ledger: await db.getAllAsync('SELECT * FROM customer_ledger'),
      daily_rates: await db.getAllAsync('SELECT * FROM daily_rates'),
      purchase_batches: await db.getAllAsync('SELECT * FROM purchase_batches'),
      slaughter_records: await db.getAllAsync('SELECT * FROM slaughter_records'),
      inventory: await db.getAllAsync('SELECT * FROM inventory'),
      inventory_movements: await db.getAllAsync('SELECT * FROM inventory_movements'),
      mince_processing: await db.getAllAsync('SELECT * FROM mince_processing'),
      sales: await db.getAllAsync('SELECT * FROM sales'),
      sale_items: await db.getAllAsync('SELECT * FROM sale_items'),
      payments: await db.getAllAsync('SELECT * FROM payments'),
    },
  };

  const jsonStr = JSON.stringify(backup, null, 2);
  const fileName = `gulzar_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const file = new File(Paths.document, fileName);
  await file.write(jsonStr);
  const fileUri = file.uri;

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Gulzar Mutton Shop Backup',
    });
  }

  return fileUri;
}

export async function restoreDatabaseBackup(jsonContent: string): Promise<{ success: boolean; message: string }> {
  try {
    const payload: DatabaseBackupPayload = JSON.parse(jsonContent);

    if (!payload.data || !payload.version || payload.shop !== 'GULZAR MUTTON SHOP') {
      return { success: false, message: 'Invalid backup file structure or unrecognized shop backup.' };
    }

    await withDbTransaction(async (tx) => {
      // Clear existing records
      await tx.execAsync(`
        DELETE FROM sale_items;
        DELETE FROM payments;
        DELETE FROM customer_ledger;
        DELETE FROM sales;
        DELETE FROM inventory_movements;
        DELETE FROM mince_processing;
        DELETE FROM slaughter_records;
        DELETE FROM purchase_batches;
        DELETE FROM daily_rates;
        DELETE FROM expenses;
        DELETE FROM attendance;
        DELETE FROM staff;
        DELETE FROM customers;
        DELETE FROM inventory;
        DELETE FROM settings;
      `);

      // Restore each table
      const d = payload.data;

      for (const s of d.settings || []) {
        await tx.runAsync('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [s.key, s.value, s.updated_at]);
      }
      for (const st of d.staff || []) {
        await tx.runAsync('INSERT INTO staff (id, name, phone, role_title, monthly_salary, active_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [st.id, st.name, st.phone, st.role_title, st.monthly_salary, st.active_status, st.created_at]);
      }
      for (const a of d.attendance || []) {
        await tx.runAsync('INSERT INTO attendance (id, staff_id, date, status, notes) VALUES (?, ?, ?, ?, ?)', [a.id, a.staff_id, a.date, a.status, a.notes]);
      }
      for (const e of d.expenses || []) {
        await tx.runAsync('INSERT INTO expenses (id, date, category, description, amount, notes) VALUES (?, ?, ?, ?, ?, ?)', [e.id, e.date, e.category, e.description, e.amount, e.notes]);
      }
      for (const c of d.customers || []) {
        await tx.runAsync('INSERT INTO customers (id, name, mobile, address, membership_status, discount_percent, opening_balance, current_balance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [c.id, c.name, c.mobile, c.address, c.membership_status, c.discount_percent, c.opening_balance, c.current_balance, c.created_at]);
      }
      for (const cl of d.customer_ledger || []) {
        await tx.runAsync('INSERT INTO customer_ledger (id, customer_id, date, type, amount, balance_after, reference_id, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [cl.id, cl.customer_id, cl.date, cl.type, cl.amount, cl.balance_after, cl.reference_id, cl.notes]);
      }
      for (const dr of d.daily_rates || []) {
        await tx.runAsync('INSERT INTO daily_rates (id, effective_date, rates_json, created_at) VALUES (?, ?, ?, ?)', [dr.id, dr.effective_date, dr.rates_json, dr.created_at]);
      }
      for (const pb of d.purchase_batches || []) {
        await tx.runAsync('INSERT INTO purchase_batches (id, batch_no, purchase_date, animal_type, animal_count, live_weight_kg, purchase_cost, market_name, transport_cost, labor_cost, admin_cost, net_landed_cost, cost_per_live_kg, remaining_animals, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [pb.id, pb.batch_no, pb.purchase_date, pb.animal_type, pb.animal_count, pb.live_weight_kg, pb.purchase_cost, pb.market_name, pb.transport_cost, pb.labor_cost, pb.admin_cost, pb.net_landed_cost, pb.cost_per_live_kg, pb.remaining_animals, pb.notes]);
      }
      for (const sr of d.slaughter_records || []) {
        await tx.runAsync('INSERT INTO slaughter_records (id, batch_id, slaughter_date, animal_type, animals_slaughtered, live_weight_kg, dressed_meat_kg, liver_kg, fat_kg, lungs_count, kidneys_count, heart_count, tripe_count, testicles_count, brain_count, head_count, trotters_count, skin_count, dressing_percentage, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [sr.id, sr.batch_id, sr.slaughter_date, sr.animal_type, sr.animals_slaughtered, sr.live_weight_kg, sr.dressed_meat_kg, sr.liver_kg, sr.fat_kg, sr.lungs_count, sr.kidneys_count, sr.heart_count, sr.tripe_count, sr.testicles_count, sr.brain_count, sr.head_count, sr.trotters_count, sr.skin_count, sr.dressing_percentage, sr.notes]);
      }
      for (const inv of d.inventory || []) {
        await tx.runAsync('INSERT INTO inventory (product_id, product_name, product_name_ur, category, unit, current_stock, minimum_threshold, last_updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [inv.product_id, inv.product_name, inv.product_name_ur, inv.category, inv.unit, inv.current_stock, inv.minimum_threshold, inv.last_updated]);
      }
      for (const im of d.inventory_movements || []) {
        await tx.runAsync('INSERT INTO inventory_movements (id, product_id, reference_type, reference_id, quantity, unit, balance_after, created_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [im.id, im.product_id, im.reference_type, im.reference_id, im.quantity, im.unit, im.balance_after, im.created_at, im.notes]);
      }
      for (const mp of d.mince_processing || []) {
        await tx.runAsync('INSERT INTO mince_processing (id, date, source_meat_kg, mince_produced_kg, waste_kg, notes) VALUES (?, ?, ?, ?, ?, ?)', [mp.id, mp.date, mp.source_meat_kg, mp.mince_produced_kg, mp.waste_kg, mp.notes]);
      }
      for (const sl of d.sales || []) {
        await tx.runAsync('INSERT INTO sales (id, bill_no, date, customer_id, customer_name, customer_mobile, subtotal, discount_percent, discount_amount, net_total, cash_received, credit_amount, payment_method, token_no, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [sl.id, sl.bill_no, sl.date, sl.customer_id, sl.customer_name, sl.customer_mobile, sl.subtotal, sl.discount_percent, sl.discount_amount, sl.net_total, sl.cash_received, sl.credit_amount, sl.payment_method, sl.token_no, sl.notes]);
      }
      for (const si of d.sale_items || []) {
        await tx.runAsync('INSERT INTO sale_items (id, sale_id, product_id, product_name, quantity, unit, unit_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [si.id, si.sale_id, si.product_id, si.product_name, si.quantity, si.unit, si.unit_price, si.subtotal]);
      }
      for (const py of d.payments || []) {
        await tx.runAsync('INSERT INTO payments (id, customer_id, sale_id, payment_date, amount, payment_method, notes) VALUES (?, ?, ?, ?, ?, ?, ?)', [py.id, py.customer_id, py.sale_id, py.payment_date, py.amount, py.payment_method, py.notes]);
      }
    });

    return { success: true, message: 'Database restored successfully!' };
  } catch (err: any) {
    return { success: false, message: `Restore failed: ${err.message}` };
  }
}

export async function resetToDemoData(): Promise<void> {
  await seedDemoData(true);
}
