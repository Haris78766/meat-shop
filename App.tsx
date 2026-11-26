import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { THEME } from './src/constants';
import { initDatabase } from './src/db/database';
import { seedDemoData } from './src/db/seed';
import { useAuthStore } from './src/store/useAuthStore';
import { useAppStore } from './src/store/useAppStore';
import { Header } from './src/components/Header';
import { Navigation } from './src/components/Navigation';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { StaffScreen } from './src/screens/StaffScreen';
import { RatesScreen } from './src/screens/RatesScreen';
import { BuyScreen } from './src/screens/BuyScreen';
import { SlaughterScreen } from './src/screens/SlaughterScreen';
import { SellScreen } from './src/screens/SellScreen';
import { CreditsScreen } from './src/screens/CreditsScreen';
import { ReportsScreen } from './src/screens/ReportsScreen';
import { SettingsModal } from './src/screens/SettingsModal';

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  const { isAuthenticated, role } = useAuthStore();
  const { activeTab, loadSettings } = useAppStore();

  useEffect(() => {
    async function prepare() {
      try {
        // 1. Initialize SQLite and settings only on native mobile (skip on web)
        if (Platform.OS !== 'web') {
          await initDatabase();
          await seedDemoData(false);
          await loadSettings();
        }
        setIsReady(true);
      } catch (err: any) {
        setInitError(err.message || 'Database initialization error');
      }
    }
    prepare();
  }, []);

  if (initError) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorTitle}>Application Initialization Failed</Text>
        <Text style={styles.errorSub}>{initError}</Text>
      </View>
    );
  }

  if (!isReady) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={THEME.colors.primaryMaroon} />
        <Text style={styles.loadingText}>Initializing Gulzar Mutton Shop...</Text>
      </View>
    );
  }

  // If not logged in, show professional Authentication Screen
  if (!isAuthenticated) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safeArea}>
          <StatusBar style="light" />
          <LoginScreen />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  // Render Module based on active tab
  const renderScreen = () => {
    switch (activeTab) {
      case 'Home':
        return <HomeScreen />;
      case 'Staff':
        return <StaffScreen />;
      case 'Rates':
        return <RatesScreen />;
      case 'Buy':
        // Strict guard: staff cannot render Buy
        return role === 'admin' ? <BuyScreen /> : <HomeScreen />;
      case 'Slaughter':
        return <SlaughterScreen />;
      case 'Sell':
        return <SellScreen />;
      case 'Credits':
        return <CreditsScreen />;
      case 'Reports':
        return <ReportsScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        {/* Fixed Top Brand Header */}
        <Header />
        {/* Main 8-Module Navigation Bar */}
        <Navigation />
        {/* Active Module Screen */}
        <View style={styles.screenContainer}>{renderScreen()}</View>
        {/* Admin Settings Modal */}
        <SettingsModal />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.colors.primaryMaroon,
  },
  screenContainer: {
    flex: 1,
    backgroundColor: THEME.colors.lightBg,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: THEME.colors.lightBg,
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: THEME.colors.primaryMaroon,
    fontWeight: 'bold',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: THEME.colors.dangerRed,
    marginBottom: 8,
  },
  errorSub: {
    fontSize: 13,
    color: THEME.colors.mutedText,
    textAlign: 'center',
  },
});
