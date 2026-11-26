import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { THEME } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { ShopSettings } from '../types';
import { updateAllSettings } from '../db/repositories/settingsRepo';
import { changeUserPin } from '../db/repositories/userRepo';
import {
  exportDatabaseBackup,
  restoreDatabaseBackup,
  resetToDemoData,
} from '../services/backupService';
import {
  Settings as SettingsIcon,
  Shield,
  Save,
  Download,
  Upload,
  RotateCcw,
  KeyRound,
  X,
  CheckCircle,
} from 'lucide-react-native';

export const SettingsModal: React.FC = () => {
  const { role } = useAuthStore();
  const { isSettingsOpen, setSettingsOpen, settings, setSettings, triggerRefresh } = useAppStore();

  const [formSettings, setFormSettings] = useState<ShopSettings>({ ...settings });
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // PIN Change State
  const [oldAdminPin, setOldAdminPin] = useState<string>('');
  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [newStaffPin, setNewStaffPin] = useState<string>('');

  // Backup & Restore
  const [restoreText, setRestoreText] = useState<string>('');
  const [isBackupLoading, setIsBackupLoading] = useState<boolean>(false);

  if (!isSettingsOpen) return null;

  const handleSaveSettings = async () => {
    try {
      setIsSaving(true);
      await updateAllSettings(formSettings);
      setSettings(formSettings);
      Alert.alert('Settings Saved', 'Shop configuration has been updated successfully!');
      triggerRefresh();
    } catch (err: any) {
      Alert.alert('Save Error', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangeAdminPin = async () => {
    if (!oldAdminPin || !newAdminPin) {
      Alert.alert('Error', 'Please enter both current and new Admin PIN.');
      return;
    }
    const res = await changeUserPin('admin', oldAdminPin, newAdminPin);
    Alert.alert(res.success ? 'Success' : 'Failed', res.message);
    if (res.success) {
      setOldAdminPin('');
      setNewAdminPin('');
    }
  };

  const handleChangeStaffPin = async () => {
    if (!oldAdminPin || !newStaffPin) {
      Alert.alert('Error', 'Please enter current Admin PIN and new Staff PIN.');
      return;
    }
    const res = await changeUserPin('staff', '5678', newStaffPin);
    Alert.alert(res.success ? 'Success' : 'Failed', res.message);
    if (res.success) {
      setNewStaffPin('');
    }
  };

  const handleExportBackup = async () => {
    try {
      setIsBackupLoading(true);
      const uri = await exportDatabaseBackup();
      Alert.alert('Backup Exported', `Database backup created successfully.`);
    } catch (err: any) {
      Alert.alert('Export Error', err.message);
    } finally {
      setIsBackupLoading(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (!restoreText.trim()) {
      Alert.alert('Error', 'Please paste the backup JSON content.');
      return;
    }
    Alert.alert(
      'Confirm Database Restore',
      'This will replace all current database records with the backup data. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore Now',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsBackupLoading(true);
              const res = await restoreDatabaseBackup(restoreText);
              Alert.alert(res.success ? 'Success' : 'Failed', res.message);
              if (res.success) {
                setRestoreText('');
                setSettingsOpen(false);
                triggerRefresh();
              }
            } catch (err: any) {
              Alert.alert('Restore Error', err.message);
            } finally {
              setIsBackupLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleResetDemo = () => {
    Alert.alert(
      'Reset Demo Data',
      'Are you sure you want to restore initial demo data? Current transactions will be replaced with clean demo records.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await resetToDemoData();
              Alert.alert('Success', 'Shop database reset to clean demo state.');
              setSettingsOpen(false);
              triggerRefresh();
            } catch (err: any) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={isSettingsOpen} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <SettingsIcon size={20} color={THEME.colors.primaryMaroon} />
              <Text style={styles.modalTitle}>Application & Shop Settings</Text>
            </View>
            <TouchableOpacity onPress={() => setSettingsOpen(false)}>
              <X size={20} color={THEME.colors.charcoal} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {/* Section 1: Shop Information */}
            <Text style={styles.sectionHeader}>Shop Details</Text>

            <Text style={styles.inputLabel}>Shop Name:</Text>
            <TextInput
              style={styles.textInput}
              value={formSettings.shop_name}
              onChangeText={(val) => setFormSettings({ ...formSettings, shop_name: val })}
            />

            <Text style={styles.inputLabel}>Subtitle / Urdu Title:</Text>
            <TextInput
              style={styles.textInput}
              value={formSettings.shop_subtitle}
              onChangeText={(val) => setFormSettings({ ...formSettings, shop_subtitle: val })}
            />

            <Text style={styles.inputLabel}>Shop Address:</Text>
            <TextInput
              style={styles.textInput}
              value={formSettings.shop_address}
              onChangeText={(val) => setFormSettings({ ...formSettings, shop_address: val })}
            />

            <Text style={styles.inputLabel}>Contact Number (for WhatsApp & Receipts):</Text>
            <TextInput
              style={styles.textInput}
              value={formSettings.contact_number}
              onChangeText={(val) => setFormSettings({ ...formSettings, contact_number: val })}
            />

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Currency:</Text>
                <TextInput
                  style={styles.textInput}
                  value={formSettings.currency}
                  onChangeText={(val) => setFormSettings({ ...formSettings, currency: val })}
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Timezone:</Text>
                <TextInput
                  style={styles.textInputDisabled}
                  value={formSettings.timezone}
                  editable={false}
                />
              </View>
            </View>

            {/* Section 2: Policy Thresholds */}
            <Text style={styles.sectionHeader}>Business & Credit Policies</Text>

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>VIP Member Discount (%):</Text>
                <TextInput
                  style={styles.textInput}
                  value={String(formSettings.default_membership_discount)}
                  onChangeText={(val) =>
                    setFormSettings({
                      ...formSettings,
                      default_membership_discount: parseFloat(val) || 0,
                    })
                  }
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.inputLabel}>Credit Warning Due (Rs):</Text>
                <TextInput
                  style={styles.textInput}
                  value={String(formSettings.credit_warning_threshold)}
                  onChangeText={(val) =>
                    setFormSettings({
                      ...formSettings,
                      credit_warning_threshold: parseFloat(val) || 0,
                    })
                  }
                  keyboardType="numeric"
                />
              </View>
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSettings} disabled={isSaving}>
              {isSaving ? (
                <ActivityIndicator color={THEME.colors.white} />
              ) : (
                <>
                  <Save size={16} color={THEME.colors.white} />
                  <Text style={styles.saveBtnText}>SAVE SHOP SETTINGS</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Section 3: Security & PIN Management */}
            <Text style={[styles.sectionHeader, { marginTop: 16 }]}>Security & PINs</Text>

            <View style={styles.pinBox}>
              <Text style={styles.pinBoxTitle}>Change Administrator PIN</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Current Admin PIN (default: 1234)"
                value={oldAdminPin}
                onChangeText={setOldAdminPin}
                secureTextEntry
                keyboardType="numeric"
              />
              <TextInput
                style={styles.textInput}
                placeholder="New Admin PIN (min 4 digits)"
                value={newAdminPin}
                onChangeText={setNewAdminPin}
                secureTextEntry
                keyboardType="numeric"
              />
              <TouchableOpacity style={styles.pinBtn} onPress={handleChangeAdminPin}>
                <Text style={styles.pinBtnText}>UPDATE ADMIN PIN</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.pinBox}>
              <Text style={styles.pinBoxTitle}>Change Staff PIN</Text>
              <TextInput
                style={styles.textInput}
                placeholder="New Staff PIN (min 4 digits)"
                value={newStaffPin}
                onChangeText={setNewStaffPin}
                secureTextEntry
                keyboardType="numeric"
              />
              <TouchableOpacity style={styles.pinBtn} onPress={handleChangeStaffPin}>
                <Text style={styles.pinBtnText}>UPDATE STAFF PIN</Text>
              </TouchableOpacity>
            </View>

            {/* Section 4: Database Backup & Restore */}
            <Text style={[styles.sectionHeader, { marginTop: 16 }]}>Database Backup & Restore</Text>

            <View style={styles.backupBox}>
              <TouchableOpacity
                style={styles.exportBtn}
                onPress={handleExportBackup}
                disabled={isBackupLoading}
              >
                <Download size={16} color={THEME.colors.white} />
                <Text style={styles.exportBtnText}>EXPORT & SHARE BACKUP</Text>
              </TouchableOpacity>

              <Text style={[styles.inputLabel, { marginTop: 12 }]}>Restore From Backup JSON:</Text>
              <TextInput
                style={[styles.textInput, { height: 60 }]}
                placeholder="Paste backup JSON content here..."
                value={restoreText}
                onChangeText={setRestoreText}
                multiline
              />
              <TouchableOpacity
                style={[styles.restoreBtn, !restoreText && { opacity: 0.5 }]}
                onPress={handleRestoreBackup}
                disabled={!restoreText || isBackupLoading}
              >
                <Upload size={16} color={THEME.colors.white} />
                <Text style={styles.restoreBtnText}>RESTORE DATABASE</Text>
              </TouchableOpacity>
            </View>

            {/* Section 5: Demo Data Reset */}
            <TouchableOpacity style={styles.resetDemoBtn} onPress={handleResetDemo}>
              <RotateCcw size={16} color={THEME.colors.dangerRed} />
              <Text style={styles.resetDemoText}>Reset Shop to Clean Demo Data</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: THEME.colors.white,
    borderRadius: 14,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2F7',
    backgroundColor: '#F8FAFC',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  scrollContent: {
    padding: 14,
    gap: 6,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.primaryMaroon,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.charcoal,
    marginTop: 2,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
  },
  textInputDisabled: {
    backgroundColor: '#EDF2F7',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    color: THEME.colors.mutedText,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  halfCol: {
    flex: 1,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 8,
    height: 42,
    marginTop: 8,
    gap: 6,
  },
  saveBtnText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  pinBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    gap: 6,
    marginBottom: 6,
  },
  pinBoxTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  pinBtn: {
    backgroundColor: THEME.colors.charcoal,
    borderRadius: 6,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBtnText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  backupBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    gap: 6,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    borderRadius: 6,
    height: 38,
    gap: 6,
  },
  exportBtnText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 6,
    height: 36,
    gap: 6,
  },
  restoreBtnText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  resetDemoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 8,
    height: 40,
    marginTop: 12,
    marginBottom: 16,
    gap: 6,
  },
  resetDemoText: {
    color: THEME.colors.dangerRed,
    fontSize: 12,
    fontWeight: 'bold',
  },
});
