import { getRandomBytes } from 'expo-crypto';
import { Platform } from 'react-native';

/**
 * Ethers v6 needs a synchronous `crypto.getRandomValues`. React Native 0.88
 * does not provide one and several community polyfills silently fall back to
 * Math.random, which is unacceptable for private-key material.
 *
 * On native we install a fail-closed adapter backed by expo-crypto's native
 * CSPRNG. If getRandomBytes throws, wallet creation fails instead of using
 * predictable bytes. Web and Node already have a real Web Crypto object.
 */
export function installSecureRandom(): void {
  if (Platform.OS === 'web') {
    return;
  }

  const current = (globalThis as { crypto?: { getRandomValues?: unknown } }).crypto;
  if (current && typeof current.getRandomValues === 'function') {
    return;
  }

  const secureCrypto = {
    getRandomValues<T extends ArrayBufferView>(array: T): T {
      const bytes = getRandomBytes(array.byteLength);
      new Uint8Array(array.buffer, array.byteOffset, array.byteLength).set(bytes);
      return array;
    },
  };

  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: secureCrypto,
  });
}
