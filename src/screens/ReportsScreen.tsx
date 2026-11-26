import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { THEME } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { generateReportsData, ReportsSummaryData } from '../db/repositories/reportsRepo';
import {
  formatCurrency,
  formatUnit,
  formatDisplayDate,
  getTodayDateString,
} from '../utils/formatters';
import { buildWhatsAppLink } from '../services/whatsappService';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  BarChart3,
  Calendar,
  Printer,
  Share2,
  FileSpreadsheet,
  TrendingUp,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react-native';

type ReportFilter = 'daily' | 'weekly' | 'fortnightly' | 'monthly';

export const ReportsScreen: React.FC = () => {
  const { role } = useAuthStore();
  const { selectedDate, settings, refreshKey } = useAppStore();

  const [activeFilter, setActiveFilter] = useState<ReportFilter>('monthly');
  const [data, setData] = useState<ReportsSummaryData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const isAdmin = role === 'admin';

  const getDateRange = (filter: ReportFilter) => {
    const end = selectedDate;
    const d = new Date(selectedDate);
    if (filter === 'daily') {
      return { start: end, end, label: 'Today' };
    } else if (filter === 'weekly') {
      d.setDate(d.getDate() - 7);
      return { start: d.toISOString().split('T')[0], end, label: 'Last 7 Days' };
    } else if (filter === 'fortnightly') {
      d.setDate(d.getDate() - 15);
      return { start: d.toISOString().split('T')[0], end, label: 'Last 15 Days' };
    } else {
      // Monthly
      return { start: `${selectedDate.substring(0, 7)}-01`, end, label: 'Month-to-Date' };
    }
  };

  const loadReport = async () => {
    try {
      setIsLoading(true);
      const range = getDateRange(activeFilter);
      const report = await generateReportsData(range.start, range.end, range.label);
      setData(report);
    } catch (err: any) {
      Alert.alert('Report Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [activeFilter, selectedDate, refreshKey]);

  // PDF Export
  const handleExportPdf = async () => {
    if (!data) return;
    const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Financial Report - ${settings.shop_name}</title>
        <style>
          body { font-family: sans-serif; padding: 24px; color: #1a202c; }
          .header { text-align: center; border-bottom: 2px solid #6E1B24; padding-bottom: 12px; }
          .title { color: #6E1B24; font-size: 24px; font-weight: bold; margin: 0; }
          .meta { font-size: 12px; color: #718096; margin-top: 4px; }
          .section { margin-top: 20px; }
          .section-title { font-size: 16px; font-weight: bold; color: #6E1B24; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
          th, td { padding: 8px; text-align: left; border-bottom: 1px solid #edf2f7; }
          th { background-color: #f7f8fa; }
          .right { text-align: right; }
          .bold { font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 class="title">${settings.shop_name}</h1>
          <div class="meta">Business Analytics & Financial Report (${data.periodLabel}: ${data.startDate} to ${data.endDate})</div>
        </div>

        <div class="section">
          <div class="section-title">Sales Performance</div>
          <table>
            <tr><td>Total Sales Revenue:</td><td class="right bold">${formatCurrency(data.sales.totalSales)}</td></tr>
            <tr><td>Dressed Meat Sales:</td><td class="right">${formatCurrency(data.sales.dressedMeatSales)}</td></tr>
            <tr><td>Mince Sales:</td><td class="right">${formatCurrency(data.sales.minceSales)}</td></tr>
            <tr><td>By-Product Sales:</td><td class="right">${formatCurrency(data.sales.byproductSales)}</td></tr>
            <tr><td>Discounts Allowed:</td><td class="right">-${formatCurrency(data.sales.totalDiscount)}</td></tr>
            <tr><td>Cash Collected:</td><td class="right">${formatCurrency(data.sales.cashSales)}</td></tr>
            <tr><td>Credit Extended:</td><td class="right">${formatCurrency(data.sales.creditSales)}</td></tr>
          </table>
        </div>

        <div class="section">
          <div class="section-title">Meat & Product Inventory Summary</div>
          <table>
            <tr><td>Total Meat Produced:</td><td class="right bold">${formatUnit(data.inventory.totalMeatProducedKg, 'kg')}</td></tr>
            <tr><td>Total Meat Sold:</td><td class="right">${formatUnit(data.inventory.totalMeatSoldKg, 'kg')}</td></tr>
            <tr><td>Current Meat Remaining:</td><td class="right bold">${formatUnit(data.inventory.remainingMeatStockKg, 'kg')}</td></tr>
            <tr><td>Mince Produced:</td><td class="right">${formatUnit(data.inventory.minceProducedKg, 'kg')}</td></tr>
            <tr><td>Current Mince Stock:</td><td class="right bold">${formatUnit(data.inventory.remainingMinceStockKg, 'kg')}</td></tr>
          </table>
        </div>

        ${
          isAdmin
            ? `
        <div class="section">
          <div class="section-title">Profit & Loss Statement (Administrator Only)</div>
          <table>
            <tr><td>Total Sales Revenue:</td><td class="right bold">${formatCurrency(data.pnl.salesRevenue)}</td></tr>
            <tr><td>Cost of Goods Sold (COGS):</td><td class="right">-${formatCurrency(data.pnl.cogs)}</td></tr>
            <tr style="background:#f0fdf4;"><td><strong>GROSS PROFIT:</strong></td><td class="right bold" style="color:#15803d;">${formatCurrency(data.pnl.grossProfit)}</td></tr>
            <tr><td>Total Operating Expenses:</td><td class="right">-${formatCurrency(data.pnl.operatingExpenses)}</td></tr>
            <tr style="background:#fef2f2;"><td><strong>NET PROFIT:</strong></td><td class="right bold" style="color:#6E1B24;">${formatCurrency(data.pnl.netProfit)}</td></tr>
          </table>
        </div>
        `
            : ''
        }
      </body>
    </html>
    `;

    try {
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Financial Analytics Report',
        });
      }
    } catch (err: any) {
      Alert.alert('Export Error', err.message);
    }
  };

  const handleShareWhatsApp = async () => {
    if (!data) return;
    const lines = [
      `📊 *Business Report - ${settings.shop_name}*`,
      `📅 *Period:* ${data.periodLabel} (${data.startDate} to ${data.endDate})`,
      `----------------------------------------`,
      `💰 *Total Sales:* ${formatCurrency(data.sales.totalSales)}`,
      `💵 *Cash Sales:* ${formatCurrency(data.sales.cashSales)}`,
      `📝 *Credit Sales:* ${formatCurrency(data.sales.creditSales)}`,
      `🥩 *Meat Sold:* ${formatUnit(data.inventory.totalMeatSoldKg, 'kg')}`,
    ];

    if (isAdmin) {
      lines.push(`💼 *Gross Profit:* ${formatCurrency(data.pnl.grossProfit)}`);
      lines.push(`📉 *Total Expenses:* ${formatCurrency(data.expenses.totalExpenses)}`);
      lines.push(`📈 *Net Profit:* ${formatCurrency(data.pnl.netProfit)}`);
    }

    lines.push(`----------------------------------------`);
    lines.push(`Generated from Gulzar Mutton Shop System.`);

    const msg = lines.join('\n');
    const link = buildWhatsAppLink('', msg);
    const canOpen = await Linking.canOpenURL(link);
    if (canOpen) {
      await Linking.openURL(link);
    } else {
      Alert.alert('WhatsApp Report', msg);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Date Filter Bar */}
      <View style={styles.filterCard}>
        <View style={styles.filterHeader}>
          <Text style={styles.filterTitle}>Select Report Period:</Text>
          <View style={styles.exportBtns}>
            <TouchableOpacity style={styles.iconBtn} onPress={handleExportPdf}>
              <Printer size={16} color={THEME.colors.primaryMaroon} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={handleShareWhatsApp}>
              <Share2 size={16} color="#059669" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.filterTabs}>
          {(['daily', 'weekly', 'fortnightly', 'monthly'] as ReportFilter[]).map((f) => {
            const isSelected = activeFilter === f;
            const label =
              f === 'daily'
                ? 'Daily'
                : f === 'weekly'
                ? 'Weekly'
                : f === 'fortnightly'
                ? '15 Days'
                : 'Monthly';
            return (
              <TouchableOpacity
                key={f}
                style={[styles.filterTab, isSelected && styles.filterTabActive]}
                onPress={() => setActiveFilter(f)}
              >
                <Text
                  style={[styles.filterTabText, isSelected && styles.filterTabTextActive]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {isLoading || !data ? (
        <ActivityIndicator color={THEME.colors.primaryMaroon} style={{ marginVertical: 30 }} />
      ) : (
        <>
          {/* Section A: Sales Analytics */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sales & Revenue Reporting</Text>
            <View style={styles.metricGrid}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Total Sales Revenue</Text>
                <Text style={[styles.metricVal, { color: THEME.colors.primaryMaroon }]}>
                  {formatCurrency(data.sales.totalSales)}
                </Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Cash Collected</Text>
                <Text style={[styles.metricVal, { color: THEME.colors.successGreen }]}>
                  {formatCurrency(data.sales.cashSales)}
                </Text>
              </View>
            </View>

            <View style={styles.detailTable}>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Dressed Meat Sales:</Text>
                <Text style={styles.tableVal}>{formatCurrency(data.sales.dressedMeatSales)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Mince Sales:</Text>
                <Text style={styles.tableVal}>{formatCurrency(data.sales.minceSales)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>By-Products Sales:</Text>
                <Text style={styles.tableVal}>{formatCurrency(data.sales.byproductSales)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Discounts Given:</Text>
                <Text style={[styles.tableVal, { color: THEME.colors.successGreen }]}>
                  -{formatCurrency(data.sales.totalDiscount)}
                </Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Credit Extended to Khata:</Text>
                <Text style={[styles.tableVal, { color: THEME.colors.dangerRed }]}>
                  {formatCurrency(data.sales.creditSales)}
                </Text>
              </View>
            </View>
          </View>

          {/* Section B: Inventory Reporting */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Inventory Reconciliation</Text>
            <View style={styles.detailTable}>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Total Meat Produced:</Text>
                <Text style={styles.tableVal}>{formatUnit(data.inventory.totalMeatProducedKg, 'kg')}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Total Meat Sold:</Text>
                <Text style={styles.tableVal}>{formatUnit(data.inventory.totalMeatSoldKg, 'kg')}</Text>
              </View>
              <View style={[styles.tableRow, styles.highlightRow]}>
                <Text style={styles.tableLabelBold}>Current Leftover Meat Stock:</Text>
                <Text style={styles.tableValBold}>{formatUnit(data.inventory.remainingMeatStockKg, 'kg')}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Mince Produced:</Text>
                <Text style={styles.tableVal}>{formatUnit(data.inventory.minceProducedKg, 'kg')}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Remaining Mince Stock:</Text>
                <Text style={styles.tableVal}>{formatUnit(data.inventory.remainingMinceStockKg, 'kg')}</Text>
              </View>
            </View>
          </View>

          {/* Section C: Customer Credit Reporting */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Customer Credit (ادھار کھاتہ تجزیہ)</Text>
            <View style={styles.detailTable}>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Opening Outstanding Debt:</Text>
                <Text style={styles.tableVal}>{formatCurrency(data.credits.openingOutstanding)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>New Credit Extended:</Text>
                <Text style={[styles.tableVal, { color: THEME.colors.dangerRed }]}>
                  +{formatCurrency(data.credits.newCreditGiven)}
                </Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Payments Recovered:</Text>
                <Text style={[styles.tableVal, { color: THEME.colors.successGreen }]}>
                  -{formatCurrency(data.credits.paymentsReceived)}
                </Text>
              </View>
              <View style={[styles.tableRow, styles.highlightRow]}>
                <Text style={styles.tableLabelBold}>Closing Outstanding Balance:</Text>
                <Text style={[styles.tableValBold, { color: THEME.colors.dangerRed }]}>
                  {formatCurrency(data.credits.closingOutstanding)}
                </Text>
              </View>
            </View>
          </View>

          {/* Section D: Purchases (Admin Only) */}
          {isAdmin && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Animal Purchases (Admin Only)</Text>
              <View style={styles.detailTable}>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Total Animals Purchased:</Text>
                  <Text style={styles.tableVal}>{data.purchases.totalAnimalsPurchased} heads</Text>
                </View>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Total Live Weight:</Text>
                  <Text style={styles.tableVal}>{formatUnit(data.purchases.totalLiveWeightKg, 'kg')}</Text>
                </View>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Total Landed Purchase Cost:</Text>
                  <Text style={styles.tableValBold}>{formatCurrency(data.purchases.totalLandedCost)}</Text>
                </View>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Average Cost per Live KG:</Text>
                  <Text style={[styles.tableValBold, { color: THEME.colors.primaryMaroon }]}>
                    Rs. {data.purchases.avgCostPerLiveKg}/kg
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Section E: Expenses (Admin Only) */}
          {isAdmin && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Operating Expenses (Admin Only)</Text>
              <View style={styles.detailTable}>
                {data.expenses.byCategory.map((c) => (
                  <View key={c.category} style={styles.tableRow}>
                    <Text style={styles.tableLabel}>{c.category}:</Text>
                    <Text style={styles.tableVal}>{formatCurrency(c.total)}</Text>
                  </View>
                ))}
                <View style={[styles.tableRow, styles.highlightRow]}>
                  <Text style={styles.tableLabelBold}>Total Operating Expenses:</Text>
                  <Text style={[styles.tableValBold, { color: THEME.colors.dangerRed }]}>
                    {formatCurrency(data.expenses.totalExpenses)}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Section F: Profit and Loss Statement (Admin Only) */}
          {isAdmin && (
            <View style={[styles.card, styles.pnlCard]}>
              <View style={styles.pnlHeader}>
                <Text style={styles.pnlTitle}>PROFIT & LOSS STATEMENT</Text>
                <ShieldCheck size={18} color={THEME.colors.primaryMaroon} />
              </View>

              <View style={styles.detailTable}>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Total Sales Revenue:</Text>
                  <Text style={styles.tableValBold}>{formatCurrency(data.pnl.salesRevenue)}</Text>
                </View>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Cost of Goods Sold (COGS):</Text>
                  <Text style={[styles.tableVal, { color: '#B91C1C' }]}>
                    -{formatCurrency(data.pnl.cogs)}
                  </Text>
                </View>

                <View style={[styles.tableRow, { backgroundColor: '#F0FDF4', padding: 6, borderRadius: 6 }]}>
                  <Text style={styles.tableLabelBold}>GROSS PROFIT:</Text>
                  <Text style={[styles.tableValBold, { color: THEME.colors.successGreen, fontSize: 14 }]}>
                    {formatCurrency(data.pnl.grossProfit)}
                  </Text>
                </View>

                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Operating Expenses:</Text>
                  <Text style={[styles.tableVal, { color: '#B91C1C' }]}>
                    -{formatCurrency(data.pnl.operatingExpenses)}
                  </Text>
                </View>

                <View style={[styles.tableRow, styles.netProfitRow]}>
                  <Text style={styles.netProfitLabel}>NET PROFIT (خالص منافع):</Text>
                  <Text style={styles.netProfitVal}>{formatCurrency(data.pnl.netProfit)}</Text>
                </View>
              </View>

              <Text style={styles.cogsNote}>
                ℹ️ Accounting Note: COGS is calculated based on landed animal cost of slaughtered stock and leftover inventory balance rather than raw purchase cash outflow.
              </Text>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.lightBg,
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 40,
  },
  filterCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  filterTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  exportBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#F1F3F7',
  },
  filterTabs: {
    flexDirection: 'row',
    gap: 6,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 6,
    backgroundColor: '#F1F3F7',
    borderRadius: 6,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: THEME.colors.primaryMaroon,
  },
  filterTabText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  filterTabTextActive: {
    color: THEME.colors.white,
  },
  card: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    marginBottom: 10,
  },
  metricGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  metricItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  metricLabel: {
    fontSize: 10,
    color: THEME.colors.mutedText,
    fontWeight: 'bold',
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  detailTable: {
    gap: 6,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  highlightRow: {
    borderTopWidth: 1,
    borderTopColor: '#EDF2F7',
    paddingTop: 6,
    marginTop: 2,
  },
  tableLabel: {
    fontSize: 12,
    color: THEME.colors.charcoalLight,
  },
  tableLabelBold: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  tableVal: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  tableValBold: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  pnlCard: {
    borderLeftWidth: 4,
    borderLeftColor: THEME.colors.primaryMaroon,
  },
  pnlHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  pnlTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: THEME.colors.primaryMaroon,
    letterSpacing: 0.5,
  },
  netProfitRow: {
    backgroundColor: '#FFF1F2',
    padding: 8,
    borderRadius: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  netProfitLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: THEME.colors.primaryMaroon,
  },
  netProfitVal: {
    fontSize: 16,
    fontWeight: '900',
    color: THEME.colors.primaryMaroon,
  },
  cogsNote: {
    fontSize: 10,
    color: THEME.colors.mutedText,
    fontStyle: 'italic',
    marginTop: 8,
    lineHeight: 14,
  },
});
