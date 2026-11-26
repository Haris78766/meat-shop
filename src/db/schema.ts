export const SCHEMA_SQL = `
-- Enforce foreign keys and WAL mode
PRAGMA foreign_keys = ON;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('admin', 'staff')),
  pin_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Settings table
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Staff members table
CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  role_title TEXT NOT NULL,
  monthly_salary REAL NOT NULL DEFAULT 0,
  active_status INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- Staff attendance register
CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('P', 'A', 'H')),
  notes TEXT,
  FOREIGN KEY (staff_id) REFERENCES staff (id) ON DELETE CASCADE,
  UNIQUE(staff_id, date)
);

-- Shop expenses table
CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  notes TEXT
);

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL UNIQUE,
  address TEXT,
  membership_status INTEGER NOT NULL DEFAULT 0,
  discount_percent REAL NOT NULL DEFAULT 0,
  opening_balance REAL NOT NULL DEFAULT 0,
  current_balance REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- Customer ledger (double-entry tracking of credit and payments)
CREATE TABLE IF NOT EXISTS customer_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('sale_credit', 'payment_received', 'opening_balance', 'adjustment')),
  amount REAL NOT NULL,
  balance_after REAL NOT NULL,
  reference_id TEXT,
  notes TEXT,
  FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
);

-- Daily rates table
CREATE TABLE IF NOT EXISTS daily_rates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  effective_date TEXT NOT NULL UNIQUE,
  rates_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Purchase batches table (Admin only)
CREATE TABLE IF NOT EXISTS purchase_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_no TEXT NOT NULL UNIQUE,
  purchase_date TEXT NOT NULL,
  animal_type TEXT NOT NULL CHECK(animal_type IN ('Goat', 'Sheep', 'Lamb')),
  animal_count INTEGER NOT NULL,
  live_weight_kg REAL NOT NULL,
  purchase_cost REAL NOT NULL,
  market_name TEXT NOT NULL,
  transport_cost REAL NOT NULL DEFAULT 0,
  labor_cost REAL NOT NULL DEFAULT 0,
  admin_cost REAL NOT NULL DEFAULT 0,
  net_landed_cost REAL NOT NULL,
  cost_per_live_kg REAL NOT NULL,
  remaining_animals INTEGER NOT NULL,
  notes TEXT
);

-- Slaughter records
CREATE TABLE IF NOT EXISTS slaughter_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER NOT NULL,
  slaughter_date TEXT NOT NULL,
  animal_type TEXT NOT NULL,
  animals_slaughtered INTEGER NOT NULL,
  live_weight_kg REAL NOT NULL,
  dressed_meat_kg REAL NOT NULL,
  liver_kg REAL NOT NULL,
  fat_kg REAL NOT NULL,
  lungs_count INTEGER NOT NULL,
  kidneys_count INTEGER NOT NULL,
  heart_count INTEGER NOT NULL,
  tripe_count INTEGER NOT NULL,
  testicles_count INTEGER NOT NULL,
  brain_count INTEGER NOT NULL,
  head_count INTEGER NOT NULL,
  trotters_count INTEGER NOT NULL,
  skin_count INTEGER NOT NULL,
  dressing_percentage REAL NOT NULL,
  notes TEXT,
  FOREIGN KEY (batch_id) REFERENCES purchase_batches (id)
);

-- Centralized inventory table
CREATE TABLE IF NOT EXISTS inventory (
  product_id TEXT PRIMARY KEY,
  product_name TEXT NOT NULL,
  product_name_ur TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  current_stock REAL NOT NULL DEFAULT 0,
  minimum_threshold REAL NOT NULL DEFAULT 5,
  last_updated TEXT NOT NULL
);

-- Inventory movements audit
CREATE TABLE IF NOT EXISTS inventory_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL,
  reference_type TEXT NOT NULL,
  reference_id TEXT,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL,
  balance_after REAL NOT NULL,
  created_at TEXT NOT NULL,
  notes TEXT,
  FOREIGN KEY (product_id) REFERENCES inventory (product_id)
);

-- Mince processing records
CREATE TABLE IF NOT EXISTS mince_processing (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  source_meat_kg REAL NOT NULL,
  mince_produced_kg REAL NOT NULL,
  waste_kg REAL NOT NULL,
  notes TEXT
);

-- Sales / bills table
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_no TEXT NOT NULL UNIQUE,
  date TEXT NOT NULL,
  customer_id INTEGER,
  customer_name TEXT NOT NULL,
  customer_mobile TEXT,
  subtotal REAL NOT NULL,
  discount_percent REAL NOT NULL DEFAULT 0,
  discount_amount REAL NOT NULL DEFAULT 0,
  net_total REAL NOT NULL,
  cash_received REAL NOT NULL DEFAULT 0,
  credit_amount REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL CHECK(payment_method IN ('cash', 'credit', 'split')),
  token_no INTEGER NOT NULL,
  notes TEXT,
  FOREIGN KEY (customer_id) REFERENCES customers (id)
);

-- Sale line items table
CREATE TABLE IF NOT EXISTS sale_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit TEXT NOT NULL,
  unit_price REAL NOT NULL,
  subtotal REAL NOT NULL,
  FOREIGN KEY (sale_id) REFERENCES sales (id) ON DELETE CASCADE
);

-- Payment recovery records
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  sale_id INTEGER,
  payment_date TEXT NOT NULL,
  amount REAL NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  notes TEXT,
  FOREIGN KEY (customer_id) REFERENCES customers (id)
);

-- Audit logs for sensitive actions
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  user_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  details TEXT
);

-- Indexes for lightning fast lookups & reporting
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
CREATE INDEX IF NOT EXISTS idx_customers_mobile ON customers(mobile);
CREATE INDEX IF NOT EXISTS idx_customer_ledger_customer ON customer_ledger(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_ledger_date ON customer_ledger(date);
CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchase_batches(purchase_date);
CREATE INDEX IF NOT EXISTS idx_slaughter_date ON slaughter_records(slaughter_date);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date);
CREATE INDEX IF NOT EXISTS idx_sales_bill_no ON sales(bill_no);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
`;
