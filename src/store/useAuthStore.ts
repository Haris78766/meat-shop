import { create } from 'zustand';
import { User, UserRole } from '../types';
import { authenticateUser } from '../db/repositories/userRepo';
import { Platform } from 'react-native';
interface AuthState {
  currentUser: User | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (role: UserRole, pin: string) => Promise<boolean>;
  logout: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  currentUser: null,
  role: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  login: async (role: UserRole, pin: string) => {
    // 1. Bypass SQLite authentication when running on the web
    if (Platform.OS === 'web') {
      const isValid = (role === 'admin' && pin === '1234') || (role === 'staff' && pin === '5678') || pin === '5678' || pin === '1234';
      if (isValid) {
        set({
          currentUser: { id: 1, name: role === 'admin' ? 'Admin' : 'Staff', role },
          role: role,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        return true;
      } else {
        set({
          isLoading: false,
          error: 'Incorrect PIN. Default: Admin 1234, Staff 5678',
        });
        return false;
      }
    }

    try {
      const user = await authenticateUser(role, pin);
      if (user) {
        set({
          currentUser: user,
          role: user.role,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        return true;
      } else {
        set({
          isLoading: false,
          error: 'Incorrect PIN. Default: Admin 1234, Staff 5678',
        });
        return false;
      }
    } catch (err: any) {
      set({
        isLoading: false,
        error: err.message || 'Authentication error',
      });
      return false;
    }
  },

  logout: () => {
    set({
      currentUser: null,
      role: null,
      isAuthenticated: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
