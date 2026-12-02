import { Platform } from 'react-native';

import { WalletError } from './keystore';
import type { WalletStorageAdapter } from './wallet-store';

function wrapStorageError(error: unknown): WalletError {
  if (error instanceof WalletError) {
    return error;
  }
  return new WalletError(
    'STORAGE_ERROR',
    'Unable to access secure wallet storage on this device.'
  );
}

/**
 * Web keeps only the password-encrypted keystore JSON in localStorage.
 * Native stores the same encrypted JSON in Expo SecureStore and marks the iOS
 * item as this-device-only so it is not migrated to another device by backup.
 */
export const walletStorage: WalletStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window === 'undefined') {
          return null;
        }
        return window.localStorage.getItem(key);
      }

      const SecureStore = await import('expo-secure-store');
      return await SecureStore.getItemAsync(key, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } catch (error) {
      throw wrapStorageError(error);
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window === 'undefined') {
          throw new Error('localStorage is unavailable');
        }
        window.localStorage.setItem(key, value);
        return;
      }

      const SecureStore = await import('expo-secure-store');
      await SecureStore.setItemAsync(key, value, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } catch (error) {
      throw wrapStorageError(error);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(key);
        }
        return;
      }

      const SecureStore = await import('expo-secure-store');
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      throw wrapStorageError(error);
    }
  },
};
