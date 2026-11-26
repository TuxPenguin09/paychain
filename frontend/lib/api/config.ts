import { Platform } from 'react-native';

const DEFAULT_API_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

/*
Backend base URL. Set `EXPO_PUBLIC_API_URL` when the API is not on the development machine (physical devices need the machine's LAN address).
 */
export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL
).replace(/\/+$/, '');
