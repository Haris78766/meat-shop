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
import { useAppStore } from '../store/useAppStore';
import { PurchaseBatch, SlaughterRecord, AnimalType } from '../types';
import { getAvailableBatchesForSlaughter } from '../db/repositories/purchaseRepo';
import {
  recordSlaughter,
  getAllSlaughterRecords,
} from '../db/repositories/slaughterRepo';
import {
  formatUnit,
  formatPercent,
  formatDisplayDate,
  calculateDressingPercentage,
} from '../utils/formatters';
import { Flame, Clock, CheckCircle2, Search } from 'lucide-react-native';

export const SlaughterScreen: React.FC = () => {
  const { selectedDate, refreshKey, triggerRefresh } = useAppStore();

  const [availableBatches, setAvailableBatches] = useState<PurchaseBatch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [history, setHistory] = useState<SlaughterRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Slaughter Inputs
  const [animalCount, setAnimalCount] = useState<string>('');
  const [liveWeightKg, setLiveWeightKg] = useState<string>('');
  const [dressedMeatKg, setDressedMeatKg] = useState<string>('');
  const [liverKg, setLiverKg] = useState<string>('');
  const [fatKg, setFatKg] = useState<string>('');

  // By-Product Counts (Nos / Sets / Each)
  const [skinCount, setSkinCount] = useState<string>('');
  const [lungsCount, setLungsCount] = useState<string>('');
  const [kidneysCount, setKidneysCount] = useState<string>('');
  const [heartCount, setHeartCount] = useState<string>('');
  const [tripeCount, setTripeCount] = useState<string>('');
  const [testiclesCount, setTesticlesCount] = useState<string>('');
  const [brainCount, setBrainCount] = useState<string>('');
  const [headCount, setHeadCount] = useState<string>('');
  const [trottersCount, setTrottersCount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [batches, records] = await Promise.all([
        getAvailableBatchesForSlaughter(),
        getAllSlaughterRecords(),
      ]);
      setAvailableBatches(batches);
      setHistory(records);
      if (batches.length > 0 && !selectedBatchId) {
        setSelectedBatchId(batches[0].id);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  const selectedBatch = availableBatches.find((b) => b.id === selectedBatchId);

  // Live Dressing Percentage
  const liveWt = parseFloat(liveWeightKg) || 0;
  const dressedWt = parseFloat(dressedMeatKg) || 0;
  const dressingPercentage = calculateDressingPercentage(dressedWt, liveWt);

  // Auto-populate count-based items to match slaughtered animals
  const handleAnimalCountChange = (val: string) => {
    setAnimalCount(val);
    const count = parseInt(val, 10);
    if (!isNaN(count) && count > 0) {
      setSkinCount(String(count));
      setLungsCount(String(count));
      setKidneysCount(String(count * 2)); // 2 kidneys per animal
      setHeartCount(String(count));
      setTripeCount(String(count));
      setTesticlesCount(String(count));
      setBrainCount(String(count));
      setHeadCount(String(count));
      setTrottersCount(String(count));
    }
  };

  const handleSaveSlaughter = async () => {
    if (!selectedBatchId || !selectedBatch) {
      Alert.alert('Validation Error', 'Please select a purchase batch with available animals.');
      return;
    }

    const countSlaughtered = parseInt(animalCount, 10) || 0;
    if (countSlaughtered <= 0) {
      Alert.alert('Validation Error', 'Animals slaughtered count must be greater than 0.');
      return;
    }

    if (countSlaughtered > selectedBatch.remaining_animals) {
      Alert.alert(
        'Validation Error',
        `Cannot slaughter ${countSlaughtered} animals. Only ${selectedBatch.remaining_animals} remaining in batch ${selectedBatch.batch_no}.`
      );
      return;
    }

    if (liveWt <= 0) {
      Alert.alert('Validation Error', 'Live weight must be greater than 0 kg.');
      return;
    }

    if (dressedWt <= 0) {
      Alert.alert('Validation Error', 'Dressed meat weight must be greater than 0 kg.');
      return;
    }

    try {
      setIsSubmitting(true);
      await recordSlaughter({
        batch_id: selectedBatchId,
        slaughter_date: selectedDate,
        animal_type: selectedBatch.animal_type,
        animals_slaughtered: countSlaughtered,
        live_weight_kg: liveWt,
        dressed_meat_kg: dressedWt,
        liver_kg: parseFloat(liverKg) || 0,
        fat_kg: parseFloat(fatKg) || 0,
        lungs_count: parseInt(lungsCount, 10) || 0,
        kidneys_count: parseInt(kidneysCount, 10) || 0,
        heart_count: parseInt(heartCount, 10) || 0,
        tripe_count: parseInt(tripeCount, 10) || 0,
        testicles_count: parseInt(testiclesCount, 10) || 0,
        brain_count: parseInt(brainCount, 10) || 0,
        head_count: parseInt(headCount, 10) || 0,
        trotters_count: parseInt(trottersCount, 10) || 0,
        skin_count: parseInt(skinCount, 10) || 0,
        notes,
      });

      Alert.alert(
        'Slaughter Recorded & Inventory Updated',
        `Successfully added ${dressedWt} kg dressed meat and by-products to shop inventory!`
      );

      // Reset
      setAnimalCount('');
      setLiveWeightKg('');
      setDressedMeatKg('');
      setLiverKg('');
      setFatKg('');
      setSkinCount('');
      setLungsCount('');
      setKidneysCount('');
      setHeartCount('');
      setTripeCount('');
      setTesticlesCount('');
      setBrainCount('');
      setHeadCount('');
      setTrottersCount('');
      setNotes('');

      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Slaughter Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredHistory = history.filter(
    (h) =>
      (h.batch_no && h.batch_no.toLowerCase().includes(searchQuery.toLowerCase())) ||
      h.animal_type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Slaughter Production Card */}
      <View style={styles.formCard}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.title}>Slaughter & Meat Yield Entry</Text>
            <Text style={styles.subtitle}>ذبح اور گوشت پیداوار درج کریں</Text>
          </View>
          <Flame size={24} color={THEME.colors.primaryMaroon} />
        </View>

        {/* Batch Selection */}
        <Text style={styles.inputLabel}>Select Purchase Batch (خریداری بیچ):</Text>
        {availableBatches.length === 0 ? (
          <View style={styles.noBatchBox}>
            <Text style={styles.noBatchText}>
              No active batches with available animals. Please record a purchase first in "Buy".
            </Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.batchScroll}>
            {availableBatches.map((b) => {
              const isSelected = b.id === selectedBatchId;
              return (
                <TouchableOpacity
                  key={b.id}
                  style={[styles.batchCard, isSelected && styles.batchCardActive]}
                  onPress={() => setSelectedBatchId(b.id)}
                >
                  <Text style={[styles.batchCardNo, isSelected && styles.batchCardNoActive]}>
                    {b.batch_no}
                  </Text>
                  <Text style={[styles.batchCardType, isSelected && styles.batchCardTypeActive]}>
                    {b.animal_type}
                  </Text>
                  <Text style={[styles.batchCardRem, isSelected && styles.batchCardRemActive]}>
                    {b.remaining_animals} available
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Animals Slaughtered & Live Weight */}
        <View style={styles.row}>
          <View style={styles.halfCol}>
            <Text style={styles.inputLabel}>Heads Slaughtered (تعداد):</Text>
            <TextInput
              style={styles.textInput}
              value={animalCount}
              onChangeText={handleAnimalCountChange}
              keyboardType="numeric"
              placeholder="e.g. 5"
            />
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.inputLabel}>Live Weight (زندہ وزن KG):</Text>
            <TextInput
              style={styles.textInput}
              value={liveWeightKg}
              onChangeText={setLiveWeightKg}
              keyboardType="numeric"
              placeholder="e.g. 140"
            />
          </View>
        </View>

        {/* Section 1: Weight-based measurements (KG) */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>1. Weight-based Yield (KG میں پیمائش)</Text>
        </View>

        <View style={styles.threeColRow}>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Dressed Meat (صاف گوشت):</Text>
            <TextInput
              style={[styles.textInput, styles.primaryHighlightInput]}
              value={dressedMeatKg}
              onChangeText={setDressedMeatKg}
              keyboardType="numeric"
              placeholder="KG"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Liver (کلیجی KG):</Text>
            <TextInput
              style={styles.textInput}
              value={liverKg}
              onChangeText={setLiverKg}
              keyboardType="numeric"
              placeholder="KG"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Fat (چربی KG):</Text>
            <TextInput
              style={styles.textInput}
              value={fatKg}
              onChangeText={setFatKg}
              keyboardType="numeric"
              placeholder="KG"
            />
          </View>
        </View>

        {/* Live Dressing Percentage Badge */}
        <View style={styles.dressingBox}>
          <Text style={styles.dressingLabel}>Dressing Percentage (گوشت کی شرح پیداوار):</Text>
          <Text
            style={[
              styles.dressingValue,
              dressingPercentage >= 55 ? styles.dressingGood : styles.dressingNormal,
            ]}
          >
            {formatPercent(dressingPercentage)}
          </Text>
        </View>

        {/* Section 2: Count-based measurements (Nos / Sets / Each) */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>2. Count-based By-Products (پیس / سیٹ میں)</Text>
        </View>

        <View style={styles.threeColRow}>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Skin (کھال Each):</Text>
            <TextInput
              style={styles.textInput}
              value={skinCount}
              onChangeText={setSkinCount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Lungs (پھیپھڑے Nos):</Text>
            <TextInput
              style={styles.textInput}
              value={lungsCount}
              onChangeText={setLungsCount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Kidneys (گردے Nos):</Text>
            <TextInput
              style={styles.textInput}
              value={kidneysCount}
              onChangeText={setKidneysCount}
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={styles.threeColRow}>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Heart (دل Nos):</Text>
            <TextInput
              style={styles.textInput}
              value={heartCount}
              onChangeText={setHeartCount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Tripe (اوجھڑی Nos):</Text>
            <TextInput
              style={styles.textInput}
              value={tripeCount}
              onChangeText={setTripeCount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Testicles (کپورے Set):</Text>
            <TextInput
              style={styles.textInput}
              value={testiclesCount}
              onChangeText={setTesticlesCount}
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={styles.threeColRow}>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Brain (مغز Each):</Text>
            <TextInput
              style={styles.textInput}
              value={brainCount}
              onChangeText={setBrainCount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Head (سری Each):</Text>
            <TextInput
              style={styles.textInput}
              value={headCount}
              onChangeText={setHeadCount}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.thirdCol}>
            <Text style={styles.inputLabel}>Trotters (پائے Set):</Text>
            <TextInput
              style={styles.textInput}
              value={trottersCount}
              onChangeText={setTrottersCount}
              keyboardType="numeric"
            />
          </View>
        </View>

        {/* Notes */}
        <Text style={styles.inputLabel}>Notes / Butcher Observations:</Text>
        <TextInput
          style={styles.textInput}
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g. High fat yield, clean slaughtering"
        />

        {/* Submit */}
        <TouchableOpacity
          style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
          onPress={handleSaveSlaughter}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color={THEME.colors.white} />
          ) : (
            <Text style={styles.submitBtnText}>SAVE SLAUGHTER & UPDATE INVENTORY</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* History */}
      <View style={styles.historyCard}>
        <View style={styles.historyHeader}>
          <Clock size={18} color={THEME.colors.primaryMaroon} />
          <Text style={styles.historyTitle}>Slaughter Records History</Text>
        </View>

        <View style={styles.searchBar}>
          <Search size={16} color={THEME.colors.mutedText} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by batch or animal..."
          />
        </View>

        {isLoading ? (
          <ActivityIndicator color={THEME.colors.primaryMaroon} style={{ marginVertical: 20 }} />
        ) : filteredHistory.length === 0 ? (
          <Text style={styles.emptyText}>No slaughter records found.</Text>
        ) : (
          filteredHistory.map((s) => (
            <View key={s.id} style={styles.historyItem}>
              <View style={styles.historyItemHeader}>
                <View style={styles.batchPill}>
                  <Text style={styles.batchPillText}>{s.batch_no || `Batch #${s.batch_id}`}</Text>
                </View>
                <Text style={styles.historyDate}>{formatDisplayDate(s.slaughter_date)}</Text>
                <View style={styles.yieldPill}>
                  <Text style={styles.yieldText}>{formatPercent(s.dressing_percentage)} Yield</Text>
                </View>
              </View>

              <View style={styles.historyDetails}>
                <Text style={styles.historyMain}>
                  {s.animals_slaughtered} {s.animal_type} • Live: {formatUnit(s.live_weight_kg, 'kg')} → Meat: {formatUnit(s.dressed_meat_kg, 'kg')}
                </Text>
                <Text style={styles.historyByProducts}>
                  Liver: {formatUnit(s.liver_kg, 'kg')} • Fat: {formatUnit(s.fat_kg, 'kg')} • Skins: {s.skin_count} • Heads: {s.head_count} • Trotters: {s.trotters_count}
                </Text>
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
  formCard: {
    backgroundColor: THEME.colors.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  subtitle: {
    fontSize: 13,
    color: THEME.colors.primaryMaroon,
    fontWeight: 'bold',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
    marginBottom: 4,
  },
  noBatchBox: {
    backgroundColor: '#FEF2F2',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  noBatchText: {
    color: THEME.colors.dangerRed,
    fontSize: 12,
  },
  batchScroll: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  batchCard: {
    backgroundColor: '#F1F3F7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
    minWidth: 100,
  },
  batchCardActive: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderColor: THEME.colors.accentGold,
  },
  batchCardNo: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  batchCardNoActive: {
    color: THEME.colors.white,
  },
  batchCardType: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  batchCardTypeActive: {
    color: THEME.colors.accentGold,
  },
  batchCardRem: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.colors.successGreen,
    marginTop: 2,
  },
  batchCardRemActive: {
    color: '#86EFAC',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  halfCol: {
    flex: 1,
  },
  sectionHeader: {
    backgroundColor: '#F8FAFC',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginTop: 6,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: THEME.colors.primaryMaroon,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
  },
  threeColRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  thirdCol: {
    flex: 1,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 38,
    fontSize: 12,
    color: THEME.colors.charcoal,
  },
  primaryHighlightInput: {
    borderColor: THEME.colors.primaryMaroon,
    borderWidth: 1.5,
    backgroundColor: '#FFFDFD',
    fontWeight: 'bold',
  },
  dressingBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    padding: 10,
    borderRadius: 8,
    marginVertical: 10,
  },
  dressingLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.charcoal,
  },
  dressingValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  dressingGood: {
    color: THEME.colors.successGreen,
  },
  dressingNormal: {
    color: THEME.colors.warningAmber,
  },
  submitBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 10,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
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
  historyItem: {
    backgroundColor: '#FAFAFC',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  historyItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  batchPill: {
    backgroundColor: THEME.colors.primaryMaroon,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  batchPillText: {
    color: THEME.colors.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  historyDate: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  yieldPill: {
    backgroundColor: THEME.colors.successLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  yieldText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: THEME.colors.successGreen,
  },
  historyDetails: {
    gap: 2,
  },
  historyMain: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  historyByProducts: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
});
