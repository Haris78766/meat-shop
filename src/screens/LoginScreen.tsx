import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { THEME } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { UserRole } from '../types';
import { ShieldCheck, UserCheck, Lock, AlertCircle } from 'lucide-react-native';

export const LoginScreen: React.FC = () => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [pin, setPin] = useState('');
  const { login, isLoading, error, clearError } = useAuthStore();

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setPin('');
    clearError();
  };

  const handlePinPress = (digit: string) => {
    if (pin.length < 6) {
      setPin((prev) => prev + digit);
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async () => {
    if (!pin) return;
    await login(selectedRole, pin);
  };

  const handleQuickFill = (presetPin: string) => {
    setPin(presetPin);
    login(selectedRole, presetPin);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Brand Banner */}
        <View style={styles.brandBanner}>
          <Text style={styles.brandTitle}>GULZAR MUTTON SHOP</Text>
          <Text style={styles.brandUrdu}>گلزار مٹن شاپ</Text>
          <Text style={styles.brandSubtitle}>Smart Meat Shop Management System</Text>
        </View>

        {/* Login Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeader}>Select Access Role & Enter PIN</Text>

          {/* Role Selector Tabs */}
          <View style={styles.roleTabs}>
            <TouchableOpacity
              style={[styles.roleTab, selectedRole === 'admin' && styles.roleTabActive]}
              onPress={() => handleRoleSelect('admin')}
              activeOpacity={0.8}
            >
              <ShieldCheck
                size={20}
                color={selectedRole === 'admin' ? THEME.colors.white : THEME.colors.charcoal}
              />
              <View style={styles.roleTextContainer}>
                <Text
                  style={[
                    styles.roleTabTitle,
                    selectedRole === 'admin' && styles.roleTabTitleActive,
                  ]}
                >
                  Administrator / Owner
                </Text>
                <Text
                  style={[
                    styles.roleTabSub,
                    selectedRole === 'admin' && styles.roleTabSubActive,
                  ]}
                >
                  Full Access
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.roleTab, selectedRole === 'staff' && styles.roleTabActive]}
              onPress={() => handleRoleSelect('staff')}
              activeOpacity={0.8}
            >
              <UserCheck
                size={20}
                color={selectedRole === 'staff' ? THEME.colors.white : THEME.colors.charcoal}
              />
              <View style={styles.roleTextContainer}>
                <Text
                  style={[
                    styles.roleTabTitle,
                    selectedRole === 'staff' && styles.roleTabTitleActive,
                  ]}
                >
                  Shop Staff
                </Text>
                <Text
                  style={[
                    styles.roleTabSub,
                    selectedRole === 'staff' && styles.roleTabSubActive,
                  ]}
                >
                  Counter & Operations
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Error Message */}
          {error && (
            <View style={styles.errorBox}>
              <AlertCircle size={16} color={THEME.colors.dangerRed} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* PIN Input Indicator */}
          <View style={styles.pinSection}>
            <View style={styles.pinDisplay}>
              <Lock size={18} color={THEME.colors.primaryMaroon} />
              <TextInput
                style={styles.pinInput}
                value={pin}
                onChangeText={setPin}
                placeholder="Enter 4-digit PIN"
                placeholderTextColor={THEME.colors.mutedText}
                secureTextEntry
                keyboardType="numeric"
                maxLength={6}
                editable={!isLoading}
              />
            </View>

            {/* Quick Dev Buttons */}
            <View style={styles.quickDevRow}>
              <Text style={styles.quickDevLabel}>Dev Quick Login:</Text>
              {selectedRole === 'admin' ? (
                <TouchableOpacity
                  style={styles.quickDevBtn}
                  onPress={() => handleQuickFill('1234')}
                >
                  <Text style={styles.quickDevBtnText}>Default: 1234</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.quickDevBtn}
                  onPress={() => handleQuickFill('5678')}
                >
                  <Text style={styles.quickDevBtnText}>Default: 5678</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Numeric Pad */}
          <View style={styles.keypad}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((key) => {
              const isAction = key === 'C' || key === '⌫';
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.keypadButton, isAction && styles.keypadActionBtn]}
                  onPress={() => {
                    if (key === 'C') setPin('');
                    else if (key === '⌫') handleBackspace();
                    else handlePinPress(key);
                  }}
                  activeOpacity={0.6}
                >
                  <Text style={[styles.keypadText, isAction && styles.keypadActionText]}>
                    {key}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Login Button */}
          <TouchableOpacity
            style={[styles.loginBtn, (!pin || isLoading) && styles.loginBtnDisabled]}
            onPress={handleSubmit}
            disabled={!pin || isLoading}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator color={THEME.colors.white} />
            ) : (
              <Text style={styles.loginBtnText}>
                LOGIN AS {selectedRole === 'admin' ? 'ADMINISTRATOR' : 'STAFF'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Security Footer Notice */}
        <View style={styles.securityFooter}>
          <Text style={styles.securityText}>
            🔒 Offline-first database with cryptographic PIN verification.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.lightBg,
  },
  scrollContent: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100%',
  },
  brandBanner: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: THEME.colors.primaryMaroon,
    letterSpacing: 1,
  },
  brandUrdu: {
    fontSize: 22,
    fontWeight: 'bold',
    color: THEME.colors.accentGold,
    marginVertical: 4,
  },
  brandSubtitle: {
    fontSize: 13,
    color: THEME.colors.mutedText,
    fontWeight: '500',
  },
  card: {
    backgroundColor: THEME.colors.white,
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: THEME.colors.cardBorder,
  },
  cardHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.charcoal,
    textAlign: 'center',
    marginBottom: 16,
    textTransform: 'uppercase',
  },
  roleTabs: {
    gap: 10,
    marginBottom: 16,
  },
  roleTab: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F1F3F7',
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 12,
  },
  roleTabActive: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderColor: THEME.colors.accentGold,
  },
  roleTextContainer: {
    flex: 1,
  },
  roleTabTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  roleTabTitleActive: {
    color: THEME.colors.white,
  },
  roleTabSub: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  roleTabSubActive: {
    color: THEME.colors.accentGold,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.dangerLight,
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
    gap: 8,
  },
  errorText: {
    color: THEME.colors.dangerRed,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  pinSection: {
    marginBottom: 16,
  },
  pinDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: THEME.colors.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FAFAFA',
    gap: 10,
  },
  pinInput: {
    flex: 1,
    height: 48,
    fontSize: 18,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
    letterSpacing: 4,
  },
  quickDevRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  quickDevLabel: {
    fontSize: 11,
    color: THEME.colors.mutedText,
  },
  quickDevBtn: {
    backgroundColor: '#E2E8F0',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  quickDevBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.primaryMaroon,
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  keypadButton: {
    width: '31%',
    height: 48,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  keypadActionBtn: {
    backgroundColor: '#EEF2F6',
  },
  keypadText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: THEME.colors.charcoal,
  },
  keypadActionText: {
    fontSize: 18,
    color: THEME.colors.primaryMaroon,
  },
  loginBtn: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderRadius: 10,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtnDisabled: {
    opacity: 0.5,
  },
  loginBtnText: {
    color: THEME.colors.white,
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  securityFooter: {
    marginTop: 16,
  },
  securityText: {
    fontSize: 11,
    color: THEME.colors.mutedText,
    textAlign: 'center',
  },
});
