import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { THEME } from '../constants';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { formatDisplayDate, getTodayDateString } from '../utils/formatters';
import { Shield, User, LogOut, Settings as SettingsIcon, Calendar } from 'lucide-react-native';

export const Header: React.FC = () => {
  const { role, logout } = useAuthStore();
  const { selectedDate, setSelectedDate, setSettingsOpen } = useAppStore();

  const handleLogout = () => {
    Alert.alert(
      'Switch User / Logout',
      'Are you sure you want to log out or switch account?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: logout },
      ]
    );
  };

  const handleDateChange = () => {
    if (role !== 'admin') {
      Alert.alert('Notice', 'Only Administrator can change active business date.');
      return;
    }
    Alert.alert(
      'Change Business Date',
      `Current date: ${selectedDate}`,
      [
        { text: 'Set to Today', onPress: () => setSelectedDate(getTodayDateString()) },
        {
          text: 'Set Yesterday',
          onPress: () => {
            const d = new Date();
            d.setDate(d.getDate() - 1);
            const yDate = d.toISOString().split('T')[0];
            setSelectedDate(yDate);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const isAdmin = role === 'admin';

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.brandContainer}>
          <Text style={styles.brandTitle}>GULZAR MUTTON SHOP</Text>
          <Text style={styles.brandUrdu}>گلزار مٹن شاپ</Text>
        </View>

        <View style={styles.actionsContainer}>
          {isAdmin && (
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setSettingsOpen(true)}
              accessibilityLabel="Settings"
            >
              <SettingsIcon size={20} color={THEME.colors.white} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            accessibilityLabel="Logout"
          >
            <LogOut size={18} color={THEME.colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.bottomRow}>
        <TouchableOpacity style={styles.dateBadge} onPress={handleDateChange} activeOpacity={0.7}>
          <Calendar size={14} color={THEME.colors.accentGold} />
          <Text style={styles.dateText}>{formatDisplayDate(selectedDate)}</Text>
        </TouchableOpacity>

        <View style={[styles.roleBadge, isAdmin ? styles.adminBadge : styles.staffBadge]}>
          {isAdmin ? (
            <Shield size={12} color={THEME.colors.white} />
          ) : (
            <User size={12} color={THEME.colors.white} />
          )}
          <Text style={styles.roleText}>{isAdmin ? 'Administrator' : 'Shop Staff'}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: THEME.colors.primaryMaroon,
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: THEME.colors.accentGold,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandContainer: {
    flex: 1,
  },
  brandTitle: {
    color: THEME.colors.white,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  brandUrdu: {
    color: THEME.colors.accentGold,
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: -2,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  logoutButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 6,
  },
  dateText: {
    color: THEME.colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 6,
  },
  adminBadge: {
    backgroundColor: '#8B1524',
    borderWidth: 1,
    borderColor: THEME.colors.accentGold,
  },
  staffBadge: {
    backgroundColor: THEME.colors.charcoalLight,
  },
  roleText: {
    color: THEME.colors.white,
    fontSize: 11,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
});
