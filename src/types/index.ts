export type UserRole = 'admin' | 'staff';

export interface User {
  id: number;
  username: string;
  role: UserRole;
  pin_hash: string;
  salt: string;
  created_at: string;
}

export interface StaffMember {
  id: number;
  name: string;
  phone: string;
  role_title: string;
  monthly_salary: number;
  active_status: boolean;
  created_at?: string;
}

export type AttendanceStatus = 'P' | 'A' | 'H';

export interface AttendanceRecord {
  id: number;
  staff_id: number;
  staff_name?: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  notes?: string;
}

export type ExpenseCategory =
  | 'Staff Salaries'
  | 'Shop Rent'
  | 'Electricity Bills'
  | 'Tool Maintenance'
  | 'Transport'
  | 'Feed'
  | 'Miscellaneous';

export interface ExpenseRecord {
  id: number;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  description: string;
  amount: number;
  notes?: string;
}

export type ProductUnit = 'kg' | 'nos' | 'set' | 'each';
export type ProductPricingType = 'weight' | 'count';

export interface ProductDefinition {
  id: string;
  name_en: string;
  name_ur: string;
  unit: ProductUnit;
  pricing_type: ProductPricingType;
  default_rate: number;
  category: 'meat' | 'mince' | 'byproduct_weight' | 'byproduct_count';
}

export interface DailyRatesMap {
  [productId: string]: number;
}

export interface DailyRatesRecord {
  id: number;
  effective_date: string; // YYYY-MM-DD
  rates: DailyRatesMap;
  created_at: string;
}

export type AnimalType = 'Goat' | 'Sheep' | 'Lamb';

export interface PurchaseBatch {
  id: number;
  batch_no: string; // e.g. G-0001
  purchase_date: string; // YYYY-MM-DD
  animal_type: AnimalType;
  animal_count: number;
  live_weight_kg: number;
  purchase_cost: number;
  market_name: string;
  transport_cost: number;
  labor_cost: number;
  admin_cost: number;
  net_landed_cost: number;
  cost_per_live_kg: number;
  remaining_animals: number;
  notes?: string;
}

export interface SlaughterRecord {
  id: number;
  batch_id: number;
  batch_no?: string;
  slaughter_date: string; // YYYY-MM-DD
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
  dressing_percentage: number;
  notes?: string;
}

export interface InventoryItem {
  product_id: string;
  product_name: string;
  product_name_ur: string;
  category: 'meat' | 'mince' | 'byproduct_weight' | 'byproduct_count';
  unit: ProductUnit;
  current_stock: number;
  minimum_threshold: number;
  last_updated: string;
}

export type InventoryMovementType =
  | 'slaughter'
  | 'sale'
  | 'mince_in'
  | 'mince_out'
  | 'adjustment'
  | 'waste';

export interface InventoryMovement {
  id: number;
  product_id: string;
  reference_type: InventoryMovementType;
  reference_id?: string | number;
  quantity: number;
  unit: ProductUnit;
  balance_after: number;
  created_at: string;
  notes?: string;
}

export interface MinceProcessingRecord {
  id: number;
  date: string;
  source_meat_kg: number;
  mince_produced_kg: number;
  waste_kg: number;
  notes?: string;
}

export interface Customer {
  id: number;
  name: string;
  mobile: string;
  address?: string;
  membership_status: boolean;
  discount_percent: number;
  opening_balance: number;
  current_balance: number;
  created_at: string;
}

export type LedgerEntryType =
  | 'sale_credit'
  | 'payment_received'
  | 'opening_balance'
  | 'adjustment';

export interface CustomerLedgerEntry {
  id: number;
  customer_id: number;
  date: string;
  type: LedgerEntryType;
  amount: number;
  balance_after: number;
  reference_id?: string;
  notes?: string;
}

export interface CartItem {
  product_id: string;
  product_name: string;
  product_name_ur: string;
  unit: ProductUnit;
  unit_price: number;
  quantity: number;
  subtotal: number;
}

export type PaymentMethod = 'cash' | 'credit' | 'split';

export interface SaleRecord {
  id: number;
  bill_no: string;
  date: string;
  customer_id?: number | null;
  customer_name: string;
  customer_mobile?: string;
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  net_total: number;
  cash_received: number;
  credit_amount: number;
  payment_method: PaymentMethod;
  token_no: number;
  notes?: string;
  items?: SaleItem[];
}

export interface SaleItem {
  id?: number;
  sale_id?: number;
  product_id: string;
  product_name: string;
  quantity: number;
  unit: ProductUnit;
  unit_price: number;
  subtotal: number;
}

export interface PaymentRecord {
  id: number;
  customer_id: number;
  sale_id?: number | null;
  payment_date: string;
  amount: number;
  payment_method: string;
  notes?: string;
}

export interface ShopSettings {
  shop_name: string;
  shop_subtitle: string;
  shop_address: string;
  contact_number: string;
  currency: string;
  date_format: string;
  timezone: string;
  language: 'en' | 'ur';
  default_membership_discount: number;
  credit_warning_threshold: number;
  low_stock_threshold_kg: number;
  low_stock_threshold_count: number;
}

export type NavTab =
  | 'Home'
  | 'Staff'
  | 'Rates'
  | 'Buy'
  | 'Slaughter'
  | 'Sell'
  | 'Credits'
  | 'Reports';
