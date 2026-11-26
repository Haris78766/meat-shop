import { create } from 'zustand';
import { NavTab, ShopSettings } from '../types';
import { DEFAULT_SETTINGS } from '../constants';
import { getTodayDateString } from '../utils/formatters';
import { getShopSettings } from '../db/repositories/settingsRepo';

interface AppState {
  activeTab: NavTab;
  selectedDate: string;
  settings: ShopSettings;
  refreshKey: number;
  isSettingsOpen: boolean;
  setActiveTab: (tab: NavTab) => void;
  setSelectedDate: (date: string) => void;
  setSettings: (settings: ShopSettings) => void;
  loadSettings: () => Promise<void>;
  triggerRefresh: () => void;
  setSettingsOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  activeTab: 'Home',
  selectedDate: getTodayDateString(),
  settings: DEFAULT_SETTINGS,
  refreshKey: 0,
  isSettingsOpen: false,

  setActiveTab: (tab: NavTab) => set({ activeTab: tab }),
  setSelectedDate: (date: string) => set({ selectedDate: date }),
  setSettings: (settings: ShopSettings) => set({ settings }),

  loadSettings: async () => {
    try {
      const settings = await getShopSettings();
      set({ settings });
    } catch {
      // Fallback to default
    }
  },

  triggerRefresh: () => set((state) => ({ refreshKey: state.refreshKey + 1 })),
  setSettingsOpen: (open: boolean) => set({ isSettingsOpen: open }),
}));
