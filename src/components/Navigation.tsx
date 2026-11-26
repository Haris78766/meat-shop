import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { THEME, NAVIGATION_TABS } from '../constants';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { NavTab } from '../types';
import {
  Home,
  Users,
  Tag,
  ShoppingBag,
  Flame,
  ShoppingCart,
  BookOpen,
  BarChart3,
} from 'lucide-react-native';

export const Navigation: React.FC = () => {
  const { activeTab, setActiveTab } = useAppStore();
  const { role } = useAuthStore();

  const getIcon = (name: string, isFocused: boolean) => {
    const color = isFocused ? THEME.colors.white : THEME.colors.charcoal;
    const size = 16;
    switch (name) {
      case 'Home':
        return <Home size={size} color={color} />;
      case 'Users':
        return <Users size={size} color={color} />;
      case 'Tag':
        return <Tag size={size} color={color} />;
      case 'ShoppingBag':
        return <ShoppingBag size={size} color={color} />;
      case 'Flame':
        return <Flame size={size} color={color} />;
      case 'ShoppingCart':
        return <ShoppingCart size={size} color={color} />;
      case 'BookOpen':
        return <BookOpen size={size} color={color} />;
      case 'BarChart3':
        return <BarChart3 size={size} color={color} />;
      default:
        return null;
    }
  };

  return (
    <View style={styles.navContainer}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {NAVIGATION_TABS.map((tab) => {
          // Strict Role Check: Staff CANNOT see Buy tab
          if (tab.adminOnly && role !== 'admin') {
            return null;
          }

          const isFocused = activeTab === tab.key;

          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabButton, isFocused && styles.tabButtonActive]}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.7}
            >
              <View style={styles.iconLabelRow}>
                {getIcon(tab.icon, isFocused)}
                <Text style={[styles.tabLabelEn, isFocused && styles.tabTextActive]}>
                  {tab.labelEn}
                </Text>
              </View>
              <Text style={[styles.tabLabelUr, isFocused && styles.tabTextActiveUr]}>
                {tab.labelUr}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  navContainer: {
    backgroundColor: THEME.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.cardBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  scrollContent: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 6,
  },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F3F7',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabButtonActive: {
    backgroundColor: THEME.colors.primaryMaroon,
    borderColor: THEME.colors.accentGold,
  },
  iconLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tabLabelEn: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.charcoal,
  },
  tabLabelUr: {
    fontSize: 11,
    color: THEME.colors.mutedText,
    marginTop: 1,
  },
  tabTextActive: {
    color: THEME.colors.white,
  },
  tabTextActiveUr: {
    color: THEME.colors.accentGold,
    fontWeight: 'bold',
  },
});
