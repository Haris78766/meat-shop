import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import { THEME } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { NavTab } from '../types';
import { generateReportsData, ReportsSummaryData } from '../db/repositories/reportsRepo';
import { getLowStockItems, processMinceConversion } from '../db/repositories/inventoryRepo';
import { getAllSales } from '../db/repositories/salesRepo';
import { resetToDemoData } from '../services/backupService';
import {
  formatCurrency,
  formatUnit,
  formatDisplayDate,
  getTodayDateString,
} from '../utils/formatters';
import {
  TrendingUp,
  ShoppingBag,
  Flame,
  ShoppingCart,
  DollarSign,
  Tag,
  Share2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Scissors,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react-native';

export const HomeScreen: React.FC = () => {
  const { role } = useAuthStore();
  const { selectedDate, setActiveTab, refreshKey, triggerRefresh } = useAppStore();

  const [metrics, setMetrics] = useState<ReportsSummaryData | null>(null);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Mince Processing Modal
  const [isMinceModalOpen, setIsMinceModalOpen] = useState<boolean>(false);
  const [minceSourceMeat, setMinceSourceMeat] = useState<string>('10');
  const [minceProduced, setMinceProduced] = useState<string>('9.6');
  const [minceWaste, setMinceWaste] = useState<string>('0.4');
  const [minceNotes, setMinceNotes] = useState<string>('');
  const [isProcessingMince, setIsProcessingMince] = useState<boolean>(false);

  const isAdmin = role === 'admin';

  const loadDashboard = async () => {
    try {
      setIsLoading(true);
      const [report, alerts, sales] = await Promise.all([
        generateReportsData(selectedDate, selectedDate, 'Today'),
        getLowStockItems(),
        getAllSales(6),
      ]);
      setMetrics(report);
      setLowStock(alerts);
      setRecentSales(sales);
    } catch (err: any) {
      Alert.alert('Dashboard Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [selectedDate, refreshKey]);

  // Handle Mince Conversion Workflow
  const handleProcessMince = async () => {
    const src = parseFloat(minceSourceMeat) || 0;
    const prod = parseFloat(minceProduced) || 0;
    const wst = parseFloat(minceWaste) || 0;

    if (src <= 0 || prod <= 0) {
      Alert.alert('Validation Error', 'Source meat and mince produced must be greater than 0.');
      return;
    }

    try {
      setIsProcessingMince(true);
      await processMinceConversion({
        date: selectedDate,
        source_meat_kg: src,
        mince_produced_kg: prod,
        waste_kg: wst,
        notes: minceNotes,
      });

      Alert.alert(
        'Mince Processed Successfully',
        `Deducted ${src} kg dressed meat.\nAdded ${prod} kg mince with ${wst} kg trimming loss.`
      );

      setIsMinceModalOpen(false);
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Processing Error', err.message);
    } finally {
      setIsProcessingMince(false);
    }
  };

  const handleResetDemoData = () => {
    if (!isAdmin) return;
    Alert.alert(
      'Reset Demo Data',
      'This will reset all shop transactions to the fresh seed data. Are you sure you want to proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset to Demo',
          style: 'destructive',
          onPress: async () => {
            try {
              await resetToDemoData();
              Alert.alert('Success', 'Shop database successfully reset to clean demo seed data.');
              triggerRefresh();
            } catch (err: any) {
              Alert.alert('Reset Error', err.message);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Low Stock Warning Banner if any item is below minimum threshold */}
      {lowStock.length > 0 && (
        <View style={styles.alertBanner}>
          <AlertTriangle size={18} color={THEME.colors.warningAmber} />
          <View style={styles.alertTextContainer}>
            <Text style={styles.alertTitle}>Low Stock Notice (کم اسٹاک کی اطلاع)</Text>
            <Text style={styles.alertDesc} numberOfLines={2}>
              {lowStock.map((i) => `${i.product_name}: ${formatUnit(i.current_stock, i.unit)}`).join(' • ')}
            </Text>
          </View>
        </View>
      )}

      {/* 2-Column KPI Cards */}
      <View style={styles.cardsGrid}>
        {/* Card 1: Purchased Animals (Admin Only sensitive info) */}
        <View style={[styles.kpiCard, { borderTopColor: THEME.colors.primaryMaroon }]}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiTitle}>Purchased Animals</Text>
            <ShoppingBag size={16} color={THEME.colors.primaryMaroon} />
          </View>
          {isAdmin ? (
            <>
              <Text style={styles.kpiMainNumber}>
                {metrics?.purchases.totalAnimalsPurchased || 0} heads
              </Text>
              <Text style={styles.kpiSub}>
                Live Weight: {formatUnit(metrics?.purchases.totalLiveWeightKg || 0, 'kg')}
              </Text>
              <Text style={styles.kpiHighlight}>
                Landed: {formatCurrency(metrics?.purchases.totalLandedCost || 0)}
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.kpiMainNumber}>
                {metrics?.purchases.totalAnimalsPurchased || 0} heads
              </Text>
              <Text style={styles.kpiSub}>
                Live Weight: {formatUnit(metrics?.purchases.totalLiveWeightKg || 0, 'kg')}
              </Text>
              <Text style={styles.kpiRestricted}>Purchase costs: Admin only</Text>
            </>
          )}
        </View>

        {/* Card 2: Meat Sales */}
        <View style={[styles.kpiCard, { borderTopColor: THEME.colors.successGreen }]}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiTitle}>Meat Sales (گوشت فروخت)</Text>
            <ShoppingCart size={16} color={THEME.colors.successGreen} />
          </View>
          <Text style={[styles.kpiMainNumber, { color: THEME.colors.successGreen }]}>
            {formatUnit(metrics?.inventory.totalMeatSoldKg || 0, 'kg')}
          </Text>
          <Text style={styles.kpiSub}>Dressed meat sold</Text>
          <Text style={styles.kpiHighlight}>
            Sales: {formatCurrency(metrics?.sales.dressedMeatSales || 0)}
          </Text>
        </View>

        {/* Card 3: Other Product Sales */}
        <View style={[styles.kpiCard, { borderTopColor: THEME.colors.accentGold }]}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiTitle}>Other Products</Text>
            <Sparkles size={16} color={THEME.colors.accentGold} />
          </View>
          <Text style={styles.kpiMainNumber}>
            {formatCurrency((metrics?.sales.minceSales || 0) + (metrics?.sales.byproductSales || 0))}
          </Text>
          <Text style={styles.kpiSub}>
            Mince: {formatCurrency(metrics?.sales.minceSales || 0)}
          </Text>
          <Text style={styles.kpiHighlight}>
            By-products: {formatCurrency(metrics?.sales.byproductSales || 0)}
          </Text>
        </View>

        {/* Card 4: Customer Credit */}
        <View style={[styles.kpiCard, { borderTopColor: THEME.colors.dangerRed }]}>
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiTitle}>Customer Credit Khata</Text>
            <DollarSign size={16} color={THEME.colors.dangerRed} />
          </View>
          <Text style={[styles.kpiMainNumber, { color: THEME.colors.dangerRed }]}>
            {formatCurrency(metrics?.credits.closingOutstanding || 0)}
          </Text>
          <Text style={styles.kpiSub}>Total outstanding balances</Text>
          <Text style={styles.kpiHighlight}>
            Today Credit: +{formatCurrency(metrics?.sales.creditSales || 0)}
          </Text>
        </View>
      </View>

      {/* Additional Daily Financial Performance Bar */}
      <View style={styles.dailyBar}>
        <View style={styles.dailyCol}>
          <Text style={styles.dailyLabel}>Total Sales Today</Text>
          <Text style={styles.dailyVal}>{formatCurrency(metrics?.sales.totalSales || 0)}</Text>
        </View>
        <View style={styles.dailyDivider} />
        <View style={styles.dailyCol}>
          <Text style={styles.dailyLabel}>Cash Collected</Text>
          <Text style={[styles.dailyVal, { color: THEME.colors.successGreen }]}>
            {formatCurrency(metrics?.sales.cashSales || 0)}
          </Text>
        </View>
        <View style={styles.dailyDivider} />
        <View style={styles.dailyCol}>
          <Text style={styles.dailyLabel}>Credit Sales</Text>
          <Text style={[styles.dailyVal, { color: THEME.colors.dangerRed }]}>
            {formatCurrency(metrics?.sales.creditSales || 0)}
          </Text>
        </View>
      </View>

      {/* Quick Operations Shortcuts */}
      <View style={styles.shortcutsCard}>
        <Text style={styles.sectionHeaderTitle}>Quick Actions & Operations</Text>
        <View style={styles.shortcutsGrid}>
          {isAdmin && (
            <TouchableOpacity
              style={styles.actionPill}
              onPress={() => setActiveTab('Buy')}
            >
              <ShoppingBag size={16} color={THEME.colors.primaryMaroon} />
              <Text style={styles.actionPillText}>Add Purchase</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setActiveTab('Slaughter')}
          >
            <Flame size={16} color={THEME.colors.primaryMaroon} />
            <Text style={styles.actionPillText}>Record Slaughter</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionPill, styles.actionPillPrimary]}
            onPress={() => setActiveTab('Sell')}
          >
            <ShoppingCart size={16} color={THEME.colors.white} />
            <Text style={styles.actionPillTextWhite}>New Sale (POS)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setActiveTab('Credits')}
          >
            <DollarSign size={16} color={THEME.colors.primaryMaroon} />
            <Text style={styles.actionPillText}>Receive Payment</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setActiveTab('Rates')}
          >
            <Tag size={16} color={THEME.colors.primaryMaroon} />
            <Text style={styles.actionPillText}>Update Rates</Text>
          </TouchableOpacity>

          {/* Mince conversion workflow */}
          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setIsMinceModalOpen(true)}
          >
            <Scissors size={16} color={THEME.colors.primaryMaroon} />
            <Text style={styles.actionPillText}>Make Mince (قیمہ)</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Recent Transactions List */}
      <View style={styles.recentCard}>
        <View style={styles.recentHeader}>
          <Text style={styles.sectionHeaderTitle}>Recent Sale Bills Today</Text>
          <TouchableOpacity onPress={() => setActiveTab('Sell')}>
            <Text style={styles.viewAllText}>View POS</Text>
          </TouchableOpacity>
        </View>

        {recentSales.length === 0 ? (
          <Text style={styles.emptyText}>No sales recorded for today yet.</Text>
        ) : (
          recentSales.map((s) => (
            <View key={s.id} style={styles.saleItemRow}>
              <View>
                <Text style={styles.saleBillNo}>{s.bill_no} (Token #{s.token_no})</Text>
                <Text style={styles.saleCust}>{s.customer_name} • {s.payment_method.toUpperCase()}</Text>
              </View>
              <View style={styles.saleAmounts}>
                <Text style={styles.saleTotal}>{formatCurrency(s.net_total)}</Text>
                {s.credit_amount > 0 && (
                  <Text style={styles.saleCredit}>Credit: {formatCurrency(s.credit_amount)}</Text>
                )}
              </View>
            </View>
          ))
        )}
      </View>

      {/* Admin Protected Demo Reset */}
      {isAdmin && (
        <View style={styles.adminFooter}>
          <TouchableOpacity style={styles.demoResetBtn} onPress={handleResetDemoData}>
            <RotateCcw size={14} color={THEME.colors.dangerRed} />
            <Text style={styles.demoResetText}>Reset Shop to Clean Demo Data</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Mince Conversion Workflow Modal */}
      <Modal visible={isMinceModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Convert Meat to Mince</Text>
                <Text style={styles.modalSub}>صاف گوشت سے قیمہ تیار کریں</Text>
              </View>
              <TouchableOpacity onPress={() => setIsMinceModalOpen(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Source Meat Used (صاف گوشت KG):</Text>
            <TextInput
              style={styles.textInput}
              value={minceSourceMeat}
              onChangeText={(val) => {
                setMinceSourceMeat(val);
                const n = parseFloat(val) || 0;
                setMinceProduced(String(Math.max(0, n * 0.96).toFixed(2)));
                setMinceWaste(String(Math.max(0, n * 0.04).toFixed(2)));
              }}
              keyboardType="numeric"
            />

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Mince Produced (قیمہ KG):</Text>
                <TextInput
                  style={styles.textInput}
                  value={minceProduced}
                  onChangeText={setMinceProduced}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Trimming Loss / Waste (KG):</Text>
                <TextInput
                  style={styles.textInput}
                  value={minceWaste}
                  onChangeText={setMinceWaste}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Notes / Batch Info:</Text>
            <TextInput
              style={styles.textInput}
              value={minceNotes}
              onChangeText={setMinceNotes}
              placeholder="e.g. Prepared from Goat shoulder"
            />

            <TouchableOpacity
              style={[styles.saveMinceBtn, isProcessingMince && styles.saveMinceBtnDisabled]}
              onPress={handleProcessMince}
              disabled={isProcessingMince}
            >
              {isProcessingMince ? (
                <ActivityIndicator color={THEME.colors.white} />
              ) : (
                <Text style={styles.saveMinceBtnText}>PROCESS & UPDATE BOTH STOCKS</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.warningLight,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 8,
  },
  alertTextContainer: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#92400E',
  },
  alertDesc: {
    fontSize: 11,
    color: '#B45309',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.5%',
    backgroundColor: THEME.colors.white,
    borderRadius: 10,
    padding: 12,
    borderTopWidth: 4,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  kpiTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.charcoal,
  },
  kpiMainNumber: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.colors.charcoal,
  },
  kpiSub: {
    fontSize: 11,
    color: THEME.colors.mutedText,
    marginTop: 2,
  },
  kpiHighlight: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.primaryMaroon,
    marginTop: 4,
  },
  kpiRestricted: {
    fontSize: 10,
    color: THEME.colors.mutedText,
    fontStyle: 'italic',
    marginTop: 4,
  },
  dailyBar: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.white,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    alignItems: 'center',
  },
  dailyCol: {
    flex: 1,
    alignItems: 'center',
  },
  dailyDivider: {
    width: 1,
    height: 28,
    backgroundColor: THEME.colors.cardBorder,
  },
  dailyLabel: {
    fontSize: 10,
    fontWeight: 'bold',
    color: THEME.colors.mutedText,
    textTransform: 'uppercase',
  },
  dailyVal: {
    fontSize: 14,
    fontWeight: '900',
    color: THEME.colors.charcoal,
    marginTop: 2,
  },
  shortcutsCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    marginBottom: 10,
  },
  shortcutsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F3F7',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  actionPillPrimary: {
    backgroundColor: THEME.colors.primaryMaroon,
  },
  actionPillText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  actionPillTextWhite: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.white,
  },
  recentCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  emptyText: {
    fontSize: 12,
    color: THEME.colors.mutedText,
    textAlign: 'center',
    marginVertical: 12,
  },
  saleItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  saleBillNo: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  saleCust: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  saleAmounts: {
    alignItems: 'flex-end',
  },
  saleTotal: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  saleCredit: {
    fontSize: 10,
    color: THEME.colors.dangerRed,
    fontWeight: '600',
  },
  adminFooter: {
    alignItems: 'center',
    marginVertical: 10,
  },
  demoResetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  demoResetText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.dangerRed,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: THEME.colors.white,
    borderRadius: 14,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  modalSub: {
    fontSize: 11,
    color: THEME.colors.primaryMaroon,
    fontWeight: '600',
  },
  modalCloseText: {
    fontSize: 18,
    color: THEME.colors.mutedText,
    padding: 4,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  halfCol: {
    flex: 1,
  },
  saveMinceBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  saveMinceBtnDisabled: {
    opacity: 0.5,
  },
  saveMinceBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
});
