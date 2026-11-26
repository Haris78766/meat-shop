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
} from 'react-native';
import { THEME } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { AnimalType, PurchaseBatch } from '../types';
import {
  getAllPurchaseBatches,
  createPurchaseBatch,
  getNextBatchNumber,
} from '../db/repositories/purchaseRepo';
import { parsePurchaseVoiceInput } from '../services/voiceParser';
import {
  formatCurrency,
  formatUnit,
  formatDisplayDate,
  calculateNetLandedCost,
  calculateCostPerLiveKg,
} from '../utils/formatters';
import {
  ShoppingBag,
  Mic,
  PlusCircle,
  Clock,
  Sparkles,
  ShieldAlert,
  Search,
} from 'lucide-react-native';

export const BuyScreen: React.FC = () => {
  const { role } = useAuthStore();
  const { selectedDate, refreshKey, triggerRefresh } = useAppStore();

  const [batches, setBatches] = useState<PurchaseBatch[]>([]);
  const [nextBatchNo, setNextBatchNo] = useState<string>('G-0001');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Voice / Quick text parser state
  const [voiceInputText, setVoiceInputText] = useState<string>('');
  const [isVoiceListening, setIsVoiceListening] = useState<boolean>(false);

  // Form states
  const [animalType, setAnimalType] = useState<AnimalType>('Goat');
  const [animalCount, setAnimalCount] = useState<string>('');
  const [liveWeightKg, setLiveWeightKg] = useState<string>('');
  const [purchaseCost, setPurchaseCost] = useState<string>('');
  const [marketName, setMarketName] = useState<string>('Bakarmandi Lahore');
  const [transportCost, setTransportCost] = useState<string>('');
  const [laborCost, setLaborCost] = useState<string>('');
  const [adminCost, setAdminCost] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Security check: staff cannot access
  if (role !== 'admin') {
    return (
      <View style={styles.restrictedContainer}>
        <ShieldAlert size={48} color={THEME.colors.dangerRed} />
        <Text style={styles.restrictedTitle}>Access Restricted</Text>
        <Text style={styles.restrictedText}>
          The Animal Purchasing module and purchase landed cost data are strictly restricted to
          Administrator / Owner access.
        </Text>
      </View>
    );
  }

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [list, nextNo] = await Promise.all([
        getAllPurchaseBatches(),
        getNextBatchNumber(),
      ]);
      setBatches(list);
      setNextBatchNo(nextNo);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  // Live calculations
  const parsedAnimalCount = parseInt(animalCount, 10) || 0;
  const parsedLiveWeight = parseFloat(liveWeightKg) || 0;
  const parsedCost = parseFloat(purchaseCost) || 0;
  const parsedTransport = parseFloat(transportCost) || 0;
  const parsedLabor = parseFloat(laborCost) || 0;
  const parsedAdmin = parseFloat(adminCost) || 0;

  const netLandedCost = calculateNetLandedCost(
    parsedCost,
    parsedTransport,
    parsedLabor,
    parsedAdmin
  );
  const costPerLiveKg = calculateCostPerLiveKg(netLandedCost, parsedLiveWeight);

  const handleVoiceSimulate = () => {
    setIsVoiceListening(true);
    // Simulates speech-to-text recognition
    const sample = 'goat 12 weight 318 cost 412000 transport 6000 labor 3000 admin 4500';
    setVoiceInputText(sample);
    setTimeout(() => {
      setIsVoiceListening(false);
      handleParseVoiceText(sample);
    }, 800);
  };

  const handleParseVoiceText = (textToParse?: string) => {
    const raw = textToParse || voiceInputText;
    if (!raw.trim()) {
      Alert.alert('Notice', 'Please type or speak text first.');
      return;
    }
    const parsed = parsePurchaseVoiceInput(raw);
    if (parsed.animalType) setAnimalType(parsed.animalType);
    if (parsed.animalCount) setAnimalCount(String(parsed.animalCount));
    if (parsed.liveWeightKg) setLiveWeightKg(String(parsed.liveWeightKg));
    if (parsed.purchaseCost) setPurchaseCost(String(parsed.purchaseCost));
    if (parsed.transportCost) setTransportCost(String(parsed.transportCost));
    if (parsed.laborCost) setLaborCost(String(parsed.laborCost));
    if (parsed.adminCost) setAdminCost(String(parsed.adminCost));

    Alert.alert(
      'Voice Text Parsed',
      'Extracted values have been populated into the purchase form. Please review and verify before saving.'
    );
  };

  const handleSavePurchase = async () => {
    if (parsedAnimalCount <= 0) {
      Alert.alert('Validation Error', 'Number of animals must be greater than 0.');
      return;
    }
    if (parsedLiveWeight <= 0) {
      Alert.alert('Validation Error', 'Total live weight must be greater than 0 kg.');
      return;
    }
    if (parsedCost <= 0) {
      Alert.alert('Validation Error', 'Purchase cost must be greater than Rs. 0.');
      return;
    }

    try {
      setIsSubmitting(true);
      const newBatch = await createPurchaseBatch({
        purchase_date: selectedDate,
        animal_type: animalType,
        animal_count: parsedAnimalCount,
        live_weight_kg: parsedLiveWeight,
        purchase_cost: parsedCost,
        market_name: marketName,
        transport_cost: parsedTransport,
        labor_cost: parsedLabor,
        admin_cost: parsedAdmin,
        notes,
      });

      Alert.alert(
        'Batch Created Successfully',
        `Purchase batch ${newBatch.batch_no} saved!\nNet Landed Cost: ${formatCurrency(
          newBatch.net_landed_cost
        )}\nCost/Live KG: Rs. ${newBatch.cost_per_live_kg}/kg`
      );

      // Reset form
      setAnimalCount('');
      setLiveWeightKg('');
      setPurchaseCost('');
      setTransportCost('');
      setLaborCost('');
      setAdminCost('');
      setNotes('');
      setVoiceInputText('');

      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Save Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredBatches = batches.filter(
    (b) =>
      b.batch_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.animal_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.market_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Voice Assistant Bar */}
      <View style={styles.voiceCard}>
        <View style={styles.voiceHeader}>
          <Sparkles size={18} color={THEME.colors.primaryMaroon} />
          <Text style={styles.voiceTitle}>Voice / Quick Text Purchase Entry</Text>
        </View>
        <Text style={styles.voiceHint}>
          Speak or type e.g. "goat 12 weight 318 cost 412000 transport 6000 labor 3000 admin 4500"
        </Text>
        <View style={styles.voiceRow}>
          <TextInput
            style={styles.voiceInput}
            value={voiceInputText}
            onChangeText={setVoiceInputText}
            placeholder="Type or speak purchase text..."
            placeholderTextColor={THEME.colors.mutedText}
          />
          <TouchableOpacity
            style={[styles.micButton, isVoiceListening && styles.micButtonActive]}
            onPress={handleVoiceSimulate}
          >
            <Mic size={18} color={THEME.colors.white} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.parseBtn}
          onPress={() => handleParseVoiceText()}
          activeOpacity={0.8}
        >
          <Text style={styles.parseBtnText}>Fill Form from Text</Text>
        </TouchableOpacity>
      </View>

      {/* Main Purchase Form */}
      <View style={styles.formCard}>
        <View style={styles.formHeaderRow}>
          <View>
            <Text style={styles.formTitle}>Add New Animal Purchase</Text>
            <Text style={styles.formSubtitle}>نئی خریداری درج کریں</Text>
          </View>
          <View style={styles.batchBadge}>
            <Text style={styles.batchBadgeText}>BATCH: {nextBatchNo}</Text>
          </View>
        </View>

        {/* Animal Type Selector */}
        <Text style={styles.inputLabel}>Animal Type (جانور کی قسم):</Text>
        <View style={styles.typeSelector}>
          {(['Goat', 'Sheep', 'Lamb'] as AnimalType[]).map((type) => {
            const isSelected = animalType === type;
            const urduLabel =
              type === 'Goat' ? 'بکرا' : type === 'Sheep' ? 'بھیڑ' : 'میمنہ';
            return (
              <TouchableOpacity
                key={type}
                style={[styles.typeOption, isSelected && styles.typeOptionActive]}
                onPress={() => setAnimalType(type)}
              >
                <Text style={[styles.typeText, isSelected && styles.typeTextActive]}>
                  {type}
                </Text>
                <Text style={[styles.typeTextUr, isSelected && styles.typeTextUrActive]}>
                  {urduLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Animals Count and Live Weight */}
        <View style={styles.row}>
          <View style={styles.halfCol}>
            <Text style={styles.inputLabel}>Number of Animals (تعداد):</Text>
            <TextInput
              style={styles.textInput}
              value={animalCount}
              onChangeText={setAnimalCount}
              keyboardType="numeric"
              placeholder="e.g. 15"
            />
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.inputLabel}>Total Live Weight (وزن KG):</Text>
            <TextInput
              style={styles.textInput}
              value={liveWeightKg}
              onChangeText={setLiveWeightKg}
              keyboardType="numeric"
              placeholder="e.g. 420"
            />
          </View>
        </View>

        {/* Purchase Cost & Market */}
        <View style={styles.row}>
          <View style={styles.halfCol}>
            <Text style={styles.inputLabel}>Purchase Cost (قیمت خرید Rs):</Text>
            <TextInput
              style={styles.textInput}
              value={purchaseCost}
              onChangeText={setPurchaseCost}
              keyboardType="numeric"
              placeholder="e.g. 540000"
            />
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.inputLabel}>Market / Mandi (منڈی):</Text>
            <TextInput
              style={styles.textInput}
              value={marketName}
              onChangeText={setMarketName}
              placeholder="e.g. Bakarmandi Lahore"
            />
          </View>
        </View>

        {/* Expenses: Transport, Labor, Admin */}
        <View style={styles.threeColRow}>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Transport (کرایہ):</Text>
            <TextInput
              style={styles.textInput}
              value={transportCost}
              onChangeText={setTransportCost}
              keyboardType="numeric"
              placeholder="0"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Labor (مزدوری):</Text>
            <TextInput
              style={styles.textInput}
              value={laborCost}
              onChangeText={setLaborCost}
              keyboardType="numeric"
              placeholder="0"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Admin / Mandi Tax:</Text>
            <TextInput
              style={styles.textInput}
              value={adminCost}
              onChangeText={setAdminCost}
              keyboardType="numeric"
              placeholder="0"
            />
          </View>
        </View>

        {/* Notes */}
        <Text style={styles.inputLabel}>Notes / Vendor Info (اختیاری):</Text>
        <TextInput
          style={styles.textInput}
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g. Kajla breed from Sargodha"
        />

        {/* Real-time Calculation Summary Box */}
        <View style={styles.calcSummaryBox}>
          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>Net Landed Cost (مکمل خرچہ):</Text>
            <Text style={styles.calcValue}>{formatCurrency(netLandedCost)}</Text>
          </View>
          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>Cost Per Live KG (فی کلو لاگت):</Text>
            <Text style={[styles.calcValue, styles.costPerKgHighlight]}>
              Rs. {costPerLiveKg}/kg
            </Text>
          </View>
          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>Avg Weight per Animal:</Text>
            <Text style={styles.calcValueSmall}>
              {parsedAnimalCount > 0
                ? `${(parsedLiveWeight / parsedAnimalCount).toFixed(1)} kg`
                : '0 kg'}
            </Text>
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.saveBtn, isSubmitting && styles.saveBtnDisabled]}
          onPress={handleSavePurchase}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color={THEME.colors.white} />
          ) : (
            <Text style={styles.saveBtnText}>SAVE PURCHASE BATCH</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Batches History List */}
      <View style={styles.historyCard}>
        <View style={styles.historyHeader}>
          <Clock size={18} color={THEME.colors.primaryMaroon} />
          <Text style={styles.historyTitle}>Purchase Batches History</Text>
        </View>

        <View style={styles.searchBar}>
          <Search size={16} color={THEME.colors.mutedText} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by Batch #, animal, mandi..."
          />
        </View>

        {isLoading ? (
          <ActivityIndicator color={THEME.colors.primaryMaroon} style={{ marginVertical: 20 }} />
        ) : filteredBatches.length === 0 ? (
          <Text style={styles.emptyText}>No purchase batches found.</Text>
        ) : (
          filteredBatches.map((b) => (
            <View key={b.id} style={styles.batchItem}>
              <View style={styles.batchItemHeader}>
                <View style={styles.batchNoPill}>
                  <Text style={styles.batchNoText}>{b.batch_no}</Text>
                </View>
                <Text style={styles.batchDate}>{formatDisplayDate(b.purchase_date)}</Text>
                <View
                  style={[
                    styles.remainingPill,
                    b.remaining_animals > 0 ? styles.remainingActive : styles.remainingZero,
                  ]}
                >
                  <Text style={styles.remainingText}>
                    {b.remaining_animals} / {b.animal_count} Remaining
                  </Text>
                </View>
              </View>

              <View style={styles.batchItemDetails}>
                <Text style={styles.batchMainInfo}>
                  {b.animal_type} • {b.animal_count} heads • {formatUnit(b.live_weight_kg, 'kg')}
                </Text>
                <Text style={styles.batchMandi}>📍 {b.market_name}</Text>
                <View style={styles.batchCostRow}>
                  <Text style={styles.batchLandedCost}>
                    Landed: {formatCurrency(b.net_landed_cost)}
                  </Text>
                  <Text style={styles.batchRate}>Rs. {b.cost_per_live_kg}/kg</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </View>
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
    gap: 14,
    paddingBottom: 40,
  },
  restrictedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: THEME.colors.lightBg,
  },
  restrictedTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: THEME.colors.dangerRed,
    marginTop: 12,
  },
  restrictedText: {
    fontSize: 14,
    color: THEME.colors.mutedText,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  voiceCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  voiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  voiceTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  voiceHint: {
    fontSize: 11,
    color: '#92400E',
    marginBottom: 8,
  },
  voiceRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  voiceInput: {
    flex: 1,
    backgroundColor: THEME.colors.white,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  micButton: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButtonActive: {
    backgroundColor: THEME.colors.dangerRed,
  },
  parseBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  parseBtnText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  formCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  formHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  formSubtitle: {
    fontSize: 13,
    color: THEME.colors.primaryMaroon,
    fontWeight: 'bold',
  },
  batchBadge: {
    backgroundColor: THEME.colors.primaryMaroon,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  batchBadgeText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
    marginBottom: 4,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  typeOption: {
    flex: 1,
    backgroundColor: '#F1F3F7',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  typeOptionActive: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderColor: THEME.colors.accentGold,
  },
  typeText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  typeTextActive: {
    color: THEME.colors.white,
  },
  typeTextUr: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  typeTextUrActive: {
    color: THEME.colors.accentGold,
    fontWeight: 'bold',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  halfCol: {
    flex: 1,
  },
  threeColRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  thirdCol: {
    flex: 1,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    fontSize: 13,
    color: THEME.colors.charcoal,
  },
  calcSummaryBox: {
    backgroundColor: '#F7F8FA',
    borderRadius: 10,
    padding: 12,
    marginVertical: 12,
    borderLeftWidth: 4,
    borderLeftColor: THEME.colors.primaryMaroon,
    gap: 6,
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcLabel: {
    fontSize: 12,
    color: THEME.colors.charcoalLight,
    fontWeight: '500',
  },
  calcValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  calcValueSmall: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.mutedText,
  },
  costPerKgHighlight: {
    color: THEME.colors.primaryMaroon,
    fontSize: 15,
  },
  saveBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 10,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: THEME.colors.white,
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  historyCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F3F7',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
    marginBottom: 10,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: THEME.colors.charcoal,
  },
  emptyText: {
    fontSize: 12,
    color: THEME.colors.mutedText,
    textAlign: 'center',
    marginVertical: 14,
  },
  batchItem: {
    backgroundColor: '#FAFAFC',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  batchItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  batchNoPill: {
    backgroundColor: THEME.colors.primaryMaroon,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  batchNoText: {
    color: THEME.colors.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  batchDate: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  remainingPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  remainingActive: {
    backgroundColor: THEME.colors.successLight,
  },
  remainingZero: {
    backgroundColor: '#E2E8F0',
  },
  remainingText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.charcoal,
  },
  batchItemDetails: {
    gap: 2,
  },
  batchMainInfo: {
    fontSize: 13,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  batchMandi: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  batchCostRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 4,
  },
  batchLandedCost: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primaryMaroon,
  },
  batchRate: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
});
