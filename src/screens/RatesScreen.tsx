import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { THEME, PRODUCT_CATALOG } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { DailyRatesMap, DailyRatesRecord } from '../types';
import {
  getRatesForDate,
  saveDailyRates,
  copyYesterdayRates,
  getHistoricalRates,
} from '../db/repositories/ratesRepo';
import { formatCurrency, formatDisplayDate } from '../utils/formatters';
import { buildWhatsAppLink, createDailyRatesMessage } from '../services/whatsappService';
import { Tag, Copy, Save, Share2, History, CheckCircle2 } from 'lucide-react-native';

export const RatesScreen: React.FC = () => {
  const { role } = useAuthStore();
  const { selectedDate, settings, refreshKey, triggerRefresh } = useAppStore();

  const [rates, setRates] = useState<DailyRatesMap>({});
  const [history, setHistory] = useState<DailyRatesRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'today' | 'history'>('today');

  const isAdmin = role === 'admin';

  const loadRates = async () => {
    try {
      setIsLoading(true);
      const [currentRates, pastRates] = await Promise.all([
        getRatesForDate(selectedDate),
        getHistoricalRates(15),
      ]);
      setRates(currentRates);
      setHistory(pastRates);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRates();
  }, [selectedDate, refreshKey]);

  const handleRateChange = (productId: string, val: string) => {
    if (!isAdmin) {
      Alert.alert('Permission Denied', 'Only Administrator can modify selling rates.');
      return;
    }
    const num = parseInt(val, 10);
    setRates((prev) => ({
      ...prev,
      [productId]: isNaN(num) ? 0 : num,
    }));
  };

  const handleSaveRates = async () => {
    if (!isAdmin) {
      Alert.alert('Permission Denied', 'Only Administrator can save daily rates.');
      return;
    }
    try {
      setIsSaving(true);
      await saveDailyRates(selectedDate, rates);
      Alert.alert('Success', `Daily rates for ${formatDisplayDate(selectedDate)} saved successfully!`);
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Save Error', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyYesterday = async () => {
    if (!isAdmin) {
      Alert.alert('Permission Denied', 'Only Administrator can copy rates.');
      return;
    }
    try {
      setIsSaving(true);
      const copied = await copyYesterdayRates(selectedDate);
      setRates(copied);
      Alert.alert('Success', 'Yesterday’s rates copied and applied to today!');
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Copy Error', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareWhatsApp = async () => {
    const message = createDailyRatesMessage(rates, settings);
    const link = buildWhatsAppLink('', message);
    const canOpen = await Linking.canOpenURL(link);
    if (canOpen) {
      await Linking.openURL(link);
    } else {
      Alert.alert('Share Rates', message);
    }
  };

  const weightProducts = PRODUCT_CATALOG.filter((p) => p.pricing_type === 'weight');
  const countProducts = PRODUCT_CATALOG.filter((p) => p.pricing_type === 'count');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Top Action Card */}
      <View style={styles.actionCard}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.cardTitle}>Daily Product Rates</Text>
            <Text style={styles.cardSubtitle}>روزانہ ریٹ لسٹ ({formatDisplayDate(selectedDate)})</Text>
          </View>
          <View style={styles.tabToggle}>
            <TouchableOpacity
              style={[styles.toggleBtn, activeTab === 'today' && styles.toggleBtnActive]}
              onPress={() => setActiveTab('today')}
            >
              <Text style={[styles.toggleText, activeTab === 'today' && styles.toggleTextActive]}>
                Today
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, activeTab === 'history' && styles.toggleBtnActive]}
              onPress={() => setActiveTab('history')}
            >
              <Text style={[styles.toggleText, activeTab === 'history' && styles.toggleTextActive]}>
                History
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {isAdmin && activeTab === 'today' && (
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.copyBtn}
              onPress={handleCopyYesterday}
              disabled={isSaving}
            >
              <Copy size={16} color={THEME.colors.primaryMaroon} />
              <Text style={styles.copyBtnText}>Copy Yesterday</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.shareBtn}
              onPress={handleShareWhatsApp}
            >
              <Share2 size={16} color="#059669" />
              <Text style={styles.shareBtnText}>WhatsApp Rates</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveRates}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color={THEME.colors.white} />
              ) : (
                <>
                  <Save size={16} color={THEME.colors.white} />
                  <Text style={styles.saveBtnText}>Save Rates</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {isLoading ? (
        <ActivityIndicator color={THEME.colors.primaryMaroon} style={{ marginVertical: 30 }} />
      ) : activeTab === 'today' ? (
        <>
          {/* Section 1: Weight-based Products */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Weight-based Products (Rs. / KG)</Text>
              <Text style={styles.sectionUrdu}>وزن کے حساب سے مصنوعات</Text>
            </View>

            {weightProducts.map((p) => {
              const currentVal = rates[p.id] !== undefined ? String(rates[p.id]) : String(p.default_rate);
              return (
                <View key={p.id} style={styles.rateRow}>
                  <View style={styles.nameContainer}>
                    <Text style={styles.prodNameEn}>{p.name_en}</Text>
                    <Text style={styles.prodNameUr}>{p.name_ur}</Text>
                  </View>
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>/ {p.unit}</Text>
                  </View>
                  <View style={styles.inputContainer}>
                    <Text style={styles.currencyPrefix}>Rs.</Text>
                    <TextInput
                      style={[styles.rateInput, !isAdmin && styles.readOnlyInput]}
                      value={currentVal}
                      onChangeText={(val) => handleRateChange(p.id, val)}
                      keyboardType="numeric"
                      editable={isAdmin}
                    />
                  </View>
                </View>
              );
            })}
          </View>

          {/* Section 2: Count-based Products */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Count-based Products (Rs. / Nos, Sets, Each)</Text>
              <Text style={styles.sectionUrdu}>تعداد، پیک اور سیٹ کے حساب سے</Text>
            </View>

            {countProducts.map((p) => {
              const currentVal = rates[p.id] !== undefined ? String(rates[p.id]) : String(p.default_rate);
              return (
                <View key={p.id} style={styles.rateRow}>
                  <View style={styles.nameContainer}>
                    <Text style={styles.prodNameEn}>{p.name_en}</Text>
                    <Text style={styles.prodNameUr}>{p.name_ur}</Text>
                  </View>
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitText}>/ {p.unit}</Text>
                  </View>
                  <View style={styles.inputContainer}>
                    <Text style={styles.currencyPrefix}>Rs.</Text>
                    <TextInput
                      style={[styles.rateInput, !isAdmin && styles.readOnlyInput]}
                      value={currentVal}
                      onChangeText={(val) => handleRateChange(p.id, val)}
                      keyboardType="numeric"
                      editable={isAdmin}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </>
      ) : (
        /* History Tab */
        <View style={styles.historyCard}>
          <Text style={styles.sectionTitle}>Previous Effective Rates</Text>
          {history.length === 0 ? (
            <Text style={styles.emptyText}>No historical rates found.</Text>
          ) : (
            history.map((h) => (
              <View key={h.id} style={styles.historyItem}>
                <View style={styles.historyItemHeader}>
                  <Text style={styles.historyDate}>{formatDisplayDate(h.effective_date)}</Text>
                  <Text style={styles.historyMeatRate}>
                    Dressed Meat: Rs. {h.rates['dressed_meat'] || 0}/kg
                  </Text>
                </View>
                <Text style={styles.historySub}>
                  Mince: Rs. {h.rates['mince'] || 0} • Liver: Rs. {h.rates['liver'] || 0} • Kidneys: Rs. {h.rates['kidneys'] || 0}
                </Text>
              </View>
            ))
          )}
        </View>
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
  actionCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  cardSubtitle: {
    fontSize: 12,
    color: THEME.colors.primaryMaroon,
    fontWeight: 'bold',
  },
  tabToggle: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F7',
    borderRadius: 8,
    padding: 2,
  },
  toggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  toggleBtnActive: {
    backgroundColor: THEME.colors.primaryMaroon,
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  toggleTextActive: {
    color: THEME.colors.white,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  copyBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  shareBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#065F46',
  },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primaryMaroon,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  saveBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  sectionCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  sectionHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2F7',
    paddingBottom: 6,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  sectionUrdu: {
    fontSize: 11,
    color: THEME.colors.primaryMaroon,
    fontWeight: '600',
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  nameContainer: {
    flex: 1,
  },
  prodNameEn: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.charcoal,
  },
  prodNameUr: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  unitBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 10,
  },
  unitText: {
    fontSize: 10,
    color: THEME.colors.charcoal,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    width: 100,
    height: 36,
  },
  currencyPrefix: {
    fontSize: 11,
    color: THEME.colors.mutedText,
    marginRight: 4,
  },
  rateInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    textAlign: 'right',
  },
  readOnlyInput: {
    color: '#4B5563',
  },
  historyCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  historyItem: {
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  historyItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  historyDate: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  historyMeatRate: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  historySub: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  emptyText: {
    fontSize: 12,
    color: THEME.colors.mutedText,
    textAlign: 'center',
    marginVertical: 14,
  },
});
