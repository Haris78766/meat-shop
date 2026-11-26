import { getDb, withDbTransaction } from './database';
import { hashPin, generateSalt } from '../utils/crypto';
import { DEFAULT_SETTINGS, DEFAULT_STAFF_MEMBERS, PRODUCT_CATALOG } from '../constants';
import { getTodayDateString } from '../utils/formatters';

/**
 * Seeds initial demo data if the database is clean, or forces a reseed on demand
 */
export async function seedDemoData(forceReset: boolean = false): Promise<void> {
  const db = await getDb();

  // Check if users exist already
  const userCheck = await db.getAllAsync<{ count: number }>('SELECT count(*) as count FROM users');
  const userCount = userCheck[0]?.count || 0;

  if (userCount > 0 && !forceReset) {
    return; // Already initialized
  }

  await withDbTransaction(async (tx) => {
    if (forceReset) {
      // Clear existing records in correct foreign key order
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
        DELETE FROM users;
        DELETE FROM settings;
        DELETE FROM audit_logs;
      `);
    }

    const today = getTodayDateString();
    const nowIso = new Date().toISOString();

    // 1. Seed Users (Admin PIN: 1234, Staff PIN: 5678)
    const adminSalt = await generateSalt();
    const adminHash = await hashPin('1234', adminSalt);
    await tx.runAsync(
      'INSERT INTO users (username, role, pin_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)',
      ['admin', 'admin', adminHash, adminSalt, nowIso]
    );

    const staffSalt = await generateSalt();
    const staffHash = await hashPin('5678', staffSalt);
    await tx.runAsync(
      'INSERT INTO users (username, role, pin_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)',
      ['staff', 'staff', staffHash, staffSalt, nowIso]
    );

    // 2. Seed Default Settings
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await tx.runAsync(
        'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
        [key, typeof value === 'object' ? JSON.stringify(value) : String(value), nowIso]
      );
    }

    // 3. Seed Staff Members
    for (const staff of DEFAULT_STAFF_MEMBERS) {
      await tx.runAsync(
        'INSERT INTO staff (name, phone, role_title, monthly_salary, active_status, created_at) VALUES (?, ?, ?, ?, 1, ?)',
        [staff.name, staff.phone, staff.role_title, staff.monthly_salary, nowIso]
      );
    }

    // 4. Seed Attendance for today & yesterday
    const allStaff = await tx.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM staff');
    for (const member of allStaff) {
      // Today: all Present
      await tx.runAsync(
        'INSERT OR IGNORE INTO attendance (staff_id, date, status, notes) VALUES (?, ?, ?, ?)',
        [member.id, today, 'P', 'Regular duty']
      );
    }

    // 5. Seed Inventory Catalog items
    for (const prod of PRODUCT_CATALOG) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO inventory 
         (product_id, product_name, product_name_ur, category, unit, current_stock, minimum_threshold, last_updated) 
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          prod.id,
          prod.name_en,
          prod.name_ur,
          prod.category,
          prod.unit,
          prod.unit === 'kg' ? 10 : 5,
          nowIso,
        ]
      );
    }

    // 6. Seed Daily Rates for today
    const ratesMap: Record<string, number> = {};
    PRODUCT_CATALOG.forEach((p) => {
      ratesMap[p.id] = p.default_rate;
    });
    await tx.runAsync(
      'INSERT OR REPLACE INTO daily_rates (effective_date, rates_json, created_at) VALUES (?, ?, ?)',
      [today, JSON.stringify(ratesMap), nowIso]
    );

    // 7. Seed Sample Expenses
    await tx.runAsync(
      'INSERT INTO expenses (date, category, description, amount, notes) VALUES (?, ?, ?, ?, ?)',
      [today, 'Electricity Bills', 'Shop cold-room bill', 8500, 'Monthly bill paid']
    );
    await tx.runAsync(
      'INSERT INTO expenses (date, category, description, amount, notes) VALUES (?, ?, ?, ?, ?)',
      [today, 'Transport', 'Animal transportation from Mandi', 4000, 'Pickup truck charge']
    );
    await tx.runAsync(
      'INSERT INTO expenses (date, category, description, amount, notes) VALUES (?, ?, ?, ?, ?)',
      [today, 'Tool Maintenance', 'Knives sharpening & hooks', 1200, 'Regular workshop servicing']
    );

    // 8. Seed Sample Customers
    const sampleCustomers = [
      {
        name: 'Ahmed Khan',
        mobile: '03001112233',
        address: 'Civil Lines, Main Road',
        membership: 0,
        discount: 0,
        balance: 0,
      },
      {
        name: 'Malik Bashir',
        mobile: '03012223344',
        address: 'Bazar Area, Near Clock Tower',
        membership: 1,
        discount: 5,
        balance: 12500, // Defaulter warning case
      },
      {
        name: 'Tariq Mehmood',
        mobile: '03023334455',
        address: 'Model Town, Street 4',
        membership: 0,
        discount: 0,
        balance: 2400,
      },
      {
        name: 'Chaudhry Aslam',
        mobile: '03034445566',
        address: 'Aslam Hotel & Restaurant',
        membership: 1,
        discount: 7,
        balance: 35000,
      },
      {
        name: 'Haji Rasheed',
        mobile: '03045556677',
        address: 'Madina Market',
        membership: 0,
        discount: 0,
        balance: 0,
      },
    ];

    for (const c of sampleCustomers) {
      const res = await tx.runAsync(
        `INSERT INTO customers 
         (name, mobile, address, membership_status, discount_percent, opening_balance, current_balance, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [c.name, c.mobile, c.address, c.membership, c.discount, c.balance, c.balance, nowIso]
      );

      if (c.balance > 0) {
        // Record in ledger
        await tx.runAsync(
          `INSERT INTO customer_ledger 
           (customer_id, date, type, amount, balance_after, reference_id, notes) 
           VALUES (?, ?, 'opening_balance', ?, ?, 'OPENING', 'Previous shop ledger balance')`,
          [res.lastInsertRowId, today, c.balance, c.balance]
        );
      }
    }

    // 9. Seed Sample Purchases (Admin Batches)
    // Batch G-0001
    await tx.runAsync(
      `INSERT INTO purchase_batches 
       (batch_no, purchase_date, animal_type, animal_count, live_weight_kg, purchase_cost, market_name, 
        transport_cost, labor_cost, admin_cost, net_landed_cost, cost_per_live_kg, remaining_animals, notes) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'G-0001',
        today,
        'Goat',
        15,
        420,
        540000,
        'Bakarmandi Lahore',
        8000,
        4000,
        5000,
        557000,
        1326.19,
        5, // 10 slaughtered, 5 remaining
        'Healthy prime Kajla goats',
      ]
    );

    // Batch G-0002
    await tx.runAsync(
      `INSERT INTO purchase_batches 
       (batch_no, purchase_date, animal_type, animal_count, live_weight_kg, purchase_cost, market_name, 
        transport_cost, labor_cost, admin_cost, net_landed_cost, cost_per_live_kg, remaining_animals, notes) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'G-0002',
        today,
        'Sheep',
        8,
        260,
        290000,
        'Shahpur Kanjran Mandi',
        5000,
        2500,
        3000,
        300500,
        1155.77,
        4, // 4 slaughtered, 4 remaining
        'Dumba sheep batch',
      ]
    );

    // 10. Seed Slaughter Record from Batch G-0001
    const batchG1 = await tx.getAllAsync<{ id: number }>('SELECT id FROM purchase_batches WHERE batch_no = ?', ['G-0001']);
    if (batchG1[0]) {
      const bId = batchG1[0].id;
      // 10 goats slaughtered, 280 kg live weight -> 168 kg meat (60% yield)
      await tx.runAsync(
        `INSERT INTO slaughter_records 
         (batch_id, slaughter_date, animal_type, animals_slaughtered, live_weight_kg, dressed_meat_kg, 
          liver_kg, fat_kg, lungs_count, kidneys_count, heart_count, tripe_count, testicles_count, 
          brain_count, head_count, trotters_count, skin_count, dressing_percentage, notes) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          bId,
          today,
          'Goat',
          10,
          280,
          168,
          12.5,
          8.0,
          10,
          20,
          10,
          10,
          10,
          10,
          10,
          10,
          10,
          60.0,
          'Morning slaughter batch',
        ]
      );

      // Add to inventory
      const stockMap: Record<string, number> = {
        dressed_meat: 168,
        liver: 12.5,
        fat: 8.0,
        lungs: 10,
        kidneys: 20,
        heart: 10,
        tripe: 10,
        testicles: 10,
        brain: 10,
        head: 10,
        trotters: 10,
        skin: 10,
      };

      for (const [pId, qty] of Object.entries(stockMap)) {
        await tx.runAsync(
          'UPDATE inventory SET current_stock = current_stock + ?, last_updated = ? WHERE product_id = ?',
          [qty, nowIso, pId]
        );
        await tx.runAsync(
          `INSERT INTO inventory_movements (product_id, reference_type, reference_id, quantity, unit, balance_after, created_at, notes) 
           VALUES (?, 'slaughter', 'G-0001', ?, '', ?, ?, 'Morning slaughter production')`,
          [pId, qty, qty, nowIso]
        );
      }
    }

    // 11. Seed Mince Conversion (20 kg meat converted to 19.2 kg mince, 0.8 kg waste)
    await tx.runAsync(
      `INSERT INTO mince_processing (date, source_meat_kg, mince_produced_kg, waste_kg, notes) 
       VALUES (?, ?, ?, ?, ?)`,
      [today, 20, 19.2, 0.8, 'Processed from fresh goat legs']
    );
    await tx.runAsync('UPDATE inventory SET current_stock = current_stock - 20, last_updated = ? WHERE product_id = ?', [nowIso, 'dressed_meat']);
    await tx.runAsync('UPDATE inventory SET current_stock = current_stock + 19.2, last_updated = ? WHERE product_id = ?', [nowIso, 'mince']);

    // 12. Seed Sample Sales & POS Bills
    // Bill 1: Cash sale to Walk-in
    const bill1No = 'BILL-001';
    await tx.runAsync(
      `INSERT INTO sales 
       (bill_no, date, customer_id, customer_name, customer_mobile, subtotal, discount_percent, discount_amount, 
        net_total, cash_received, credit_amount, payment_method, token_no, notes) 
       VALUES (?, ?, NULL, ?, ?, ?, 0, 0, ?, ?, 0, 'cash', 101, 'Cash walk-in')`,
      [bill1No, today, 'Walk-in Customer', '', 4400, 4400, 4400]
    );
    const sale1Id = (await tx.getAllAsync<{ id: number }>('SELECT id FROM sales WHERE bill_no = ?', [bill1No]))[0].id;
    await tx.runAsync(
      'INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [sale1Id, 'dressed_meat', 'Dressed Meat', 2, 'kg', 2200, 4400]
    );
    await tx.runAsync('UPDATE inventory SET current_stock = current_stock - 2 WHERE product_id = ?', ['dressed_meat']);

    // Bill 2: Credit sale to Malik Bashir
    const custBashir = (await tx.getAllAsync<{ id: number }>('SELECT id FROM customers WHERE name = ?', ['Malik Bashir']))[0];
    if (custBashir) {
      const bill2No = 'BILL-002';
      // Subtotal 5000, 5% discount (250) -> net 4750. Credit 4750.
      await tx.runAsync(
        `INSERT INTO sales 
         (bill_no, date, customer_id, customer_name, customer_mobile, subtotal, discount_percent, discount_amount, 
          net_total, cash_received, credit_amount, payment_method, token_no, notes) 
         VALUES (?, ?, ?, ?, ?, 5000, 5, 250, 4750, 0, 4750, 'credit', 102, 'Member credit purchase')`,
        [bill2No, today, custBashir.id, 'Malik Bashir', '03012223344']
      );
      const sale2Id = (await tx.getAllAsync<{ id: number }>('SELECT id FROM sales WHERE bill_no = ?', [bill2No]))[0].id;
      await tx.runAsync(
        'INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [sale2Id, 'mince', 'Mince', 2, 'kg', 2300, 4600]
      );
      await tx.runAsync(
        'INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [sale2Id, 'heart', 'Heart', 1, 'nos', 400, 400]
      );
      await tx.runAsync('UPDATE inventory SET current_stock = current_stock - 2 WHERE product_id = ?', ['mince']);
      await tx.runAsync('UPDATE inventory SET current_stock = current_stock - 1 WHERE product_id = ?', ['heart']);

      // Update customer balance & ledger
      await tx.runAsync(
        'UPDATE customers SET current_balance = current_balance + 4750 WHERE id = ?',
        [custBashir.id]
      );
      await tx.runAsync(
        `INSERT INTO customer_ledger 
         (customer_id, date, type, amount, balance_after, reference_id, notes) 
         VALUES (?, ?, 'sale_credit', 4750, 17250, ?, 'Bill credit sale')`,
        [custBashir.id, today, bill2No]
      );
    }

    // 13. Audit Log
    await tx.runAsync(
      'INSERT INTO audit_logs (timestamp, user_role, action, entity, details) VALUES (?, ?, ?, ?, ?)',
      [nowIso, 'admin', 'DEMO_SEED', 'SYSTEM', 'Initialized complete realistic demo seed data for Gulzar Mutton Shop']
    );
  });
}
