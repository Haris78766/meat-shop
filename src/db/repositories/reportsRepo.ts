import { getDb } from '../database';

export interface ReportsSummaryData {
  periodLabel: string;
  startDate: string;
  endDate: string;
  sales: {
    totalSales: number;
    dressedMeatSales: number;
    minceSales: number;
    byproductSales: number;
    totalDiscount: number;
    cashSales: number;
    creditSales: number;
    billCount: number;
  };
  inventory: {
    totalMeatProducedKg: number;
    totalMeatSoldKg: number;
    remainingMeatStockKg: number;
    minceProducedKg: number;
    minceSoldKg: number;
    remainingMinceStockKg: number;
    byproductsStock: { name: string; stock: number; unit: string }[];
  };
  credits: {
    openingOutstanding: number;
    newCreditGiven: number;
    paymentsReceived: number;
    closingOutstanding: number;
  };
  purchases: {
    totalAnimalsPurchased: number;
    totalLiveWeightKg: number;
    totalPurchaseCost: number;
    totalLandedCost: number;
    avgCostPerLiveKg: number;
  };
  expenses: {
    totalExpenses: number;
    byCategory: { category: string; total: number }[];
  };
  pnl: {
    salesRevenue: number;
    cogs: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
  };
}

export async function generateReportsData(
  startDate: string,
  endDate: string,
  periodLabel: string = 'Custom'
): Promise<ReportsSummaryData> {
  const db = await getDb();

  // 1. Sales metrics
  const salesAgg = await db.getAllAsync<{
    total_sales: number;
    total_discount: number;
    cash_sales: number;
    credit_sales: number;
    bill_count: number;
  }>(
    `SELECT 
       COALESCE(SUM(net_total), 0) as total_sales,
       COALESCE(SUM(discount_amount), 0) as total_discount,
       COALESCE(SUM(cash_received), 0) as cash_sales,
       COALESCE(SUM(credit_amount), 0) as credit_sales,
       COUNT(id) as bill_count
     FROM sales 
     WHERE date >= ? AND date <= ?`,
    [startDate, endDate]
  );

  // Sales by product categories
  const catSalesRows = await db.getAllAsync<{
    category: string;
    cat_total: number;
    cat_qty: number;
  }>(
    `SELECT 
       p.category,
       COALESCE(SUM(si.subtotal), 0) as cat_total,
       COALESCE(SUM(si.quantity), 0) as cat_qty
     FROM sale_items si
     JOIN sales s ON si.sale_id = s.id
     JOIN inventory p ON si.product_id = p.product_id
     WHERE s.date >= ? AND s.date <= ?
     GROUP BY p.category`,
    [startDate, endDate]
  );

  let dressedMeatSales = 0;
  let minceSales = 0;
  let byproductSales = 0;
  let totalMeatSoldKg = 0;
  let minceSoldKg = 0;

  for (const c of catSalesRows) {
    if (c.category === 'meat') {
      dressedMeatSales = c.cat_total;
      totalMeatSoldKg = c.cat_qty;
    } else if (c.category === 'mince') {
      minceSales = c.cat_total;
      minceSoldKg = c.cat_qty;
    } else {
      byproductSales += c.cat_total;
    }
  }

  // 2. Inventory metrics
  const slaughterAgg = await db.getAllAsync<{ total_dressed_meat: number }>(
    `SELECT COALESCE(SUM(dressed_meat_kg), 0) as total_dressed_meat 
     FROM slaughter_records 
     WHERE slaughter_date >= ? AND slaughter_date <= ?`,
    [startDate, endDate]
  );
  const totalMeatProducedKg = slaughterAgg[0]?.total_dressed_meat || 0;

  const minceAgg = await db.getAllAsync<{ total_mince_produced: number }>(
    `SELECT COALESCE(SUM(mince_produced_kg), 0) as total_mince_produced 
     FROM mince_processing 
     WHERE date >= ? AND date <= ?`,
    [startDate, endDate]
  );
  const minceProducedKg = minceAgg[0]?.total_mince_produced || 0;

  const currentInvRows = await db.getAllAsync<{
    product_id: string;
    product_name: string;
    current_stock: number;
    unit: string;
    category: string;
  }>('SELECT product_id, product_name, current_stock, unit, category FROM inventory');

  let remainingMeatStockKg = 0;
  let remainingMinceStockKg = 0;
  const byproductsStock: { name: string; stock: number; unit: string }[] = [];

  for (const inv of currentInvRows) {
    if (inv.product_id === 'dressed_meat') {
      remainingMeatStockKg = inv.current_stock;
    } else if (inv.product_id === 'mince') {
      remainingMinceStockKg = inv.current_stock;
    } else {
      byproductsStock.push({
        name: inv.product_name,
        stock: inv.current_stock,
        unit: inv.unit,
      });
    }
  }

  // 3. Customer Credit metrics
  const creditGivenAgg = await db.getAllAsync<{ new_credit: number }>(
    `SELECT COALESCE(SUM(amount), 0) as new_credit 
     FROM customer_ledger 
     WHERE type = 'sale_credit' AND date >= ? AND date <= ?`,
    [startDate, endDate]
  );
  const newCreditGiven = creditGivenAgg[0]?.new_credit || 0;

  const paymentAgg = await db.getAllAsync<{ total_recovered: number }>(
    `SELECT COALESCE(SUM(amount), 0) as total_recovered 
     FROM customer_ledger 
     WHERE type = 'payment_received' AND date >= ? AND date <= ?`,
    [startDate, endDate]
  );
  const paymentsReceived = paymentAgg[0]?.total_recovered || 0;

  const totalOutstandingNow = (
    await db.getAllAsync<{ total_out: number }>(
      'SELECT COALESCE(SUM(current_balance), 0) as total_out FROM customers'
    )
  )[0]?.total_out || 0;

  const closingOutstanding = totalOutstandingNow;
  const openingOutstanding = Math.max(0, closingOutstanding - newCreditGiven + paymentsReceived);

  // 4. Purchases metrics (Admin only)
  const purchaseAgg = await db.getAllAsync<{
    total_count: number;
    total_live_weight: number;
    total_purchase_cost: number;
    total_landed_cost: number;
  }>(
    `SELECT 
       COALESCE(SUM(animal_count), 0) as total_count,
       COALESCE(SUM(live_weight_kg), 0) as total_live_weight,
       COALESCE(SUM(purchase_cost), 0) as total_purchase_cost,
       COALESCE(SUM(net_landed_cost), 0) as total_landed_cost
     FROM purchase_batches 
     WHERE purchase_date >= ? AND purchase_date <= ?`,
    [startDate, endDate]
  );

  const pData = purchaseAgg[0];
  const totalAnimalsPurchased = pData?.total_count || 0;
  const totalLiveWeightKg = pData?.total_live_weight || 0;
  const totalPurchaseCost = pData?.total_purchase_cost || 0;
  const totalLandedCost = pData?.total_landed_cost || 0;
  const avgCostPerLiveKg = totalLiveWeightKg > 0 ? Number((totalLandedCost / totalLiveWeightKg).toFixed(2)) : 0;

  // 5. Expense metrics
  const expenseAgg = await db.getAllAsync<{ category: string; total: number }>(
    `SELECT category, SUM(amount) as total 
     FROM expenses 
     WHERE date >= ? AND date <= ? 
     GROUP BY category`,
    [startDate, endDate]
  );
  const totalExpenses = expenseAgg.reduce((sum, e) => sum + e.total, 0);

  // 6. Profit and Loss
  // Realistic inventory costing for meat shop:
  // Landed cost per kg dressed meat ~ (net_landed_cost of slaughtered batch / dressed_meat_yield)
  // Or estimated at ~65% of selling price if no slaughter in period.
  const salesRevenue = salesAgg[0]?.total_sales || 0;
  let estimatedCogs = 0;

  if (totalLandedCost > 0 && totalMeatProducedKg > 0) {
    const costPerKgProduced = totalLandedCost / totalMeatProducedKg;
    estimatedCogs = Math.round((totalMeatSoldKg + minceSoldKg) * costPerKgProduced);
  } else {
    // Standard industry benchmark: COGS is ~70% of gross meat revenue
    estimatedCogs = Math.round(salesRevenue * 0.70);
  }

  const grossProfit = Math.max(0, salesRevenue - estimatedCogs);
  const netProfit = grossProfit - totalExpenses;

  return {
    periodLabel,
    startDate,
    endDate,
    sales: {
      totalSales: salesRevenue,
      dressedMeatSales,
      minceSales,
      byproductSales,
      totalDiscount: salesAgg[0]?.total_discount || 0,
      cashSales: salesAgg[0]?.cash_sales || 0,
      creditSales: salesAgg[0]?.credit_sales || 0,
      billCount: salesAgg[0]?.bill_count || 0,
    },
    inventory: {
      totalMeatProducedKg,
      totalMeatSoldKg,
      remainingMeatStockKg,
      minceProducedKg,
      minceSoldKg,
      remainingMinceStockKg,
      byproductsStock,
    },
    credits: {
      openingOutstanding,
      newCreditGiven,
      paymentsReceived,
      closingOutstanding,
    },
    purchases: {
      totalAnimalsPurchased,
      totalLiveWeightKg,
      totalPurchaseCost,
      totalLandedCost,
      avgCostPerLiveKg,
    },
    expenses: {
      totalExpenses,
      byCategory: expenseAgg,
    },
    pnl: {
      salesRevenue,
      cogs: estimatedCogs,
      grossProfit,
      operatingExpenses: totalExpenses,
      netProfit,
    },
  };
}
