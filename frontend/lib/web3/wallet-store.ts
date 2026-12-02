import { isAddress } from 'ethers';

import {
  WalletError,
  keystoreAddress,
  normalizeKeystore,
} from './keystore';

export interface WalletStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface StoredWallet {
  version: 1;
  address: string;
  createdAt: string;
  keystore: string;
}

/** Per-user key so one signed-in account cannot see another account's wallet. */
export function walletStorageKey(userId: number): string {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new WalletError('STORAGE_ERROR', 'A signed-in PayChain account is required.');
  }
  return `paychain.wallet.keystore.v1.${userId}`;
}

function parseStoredWallet(raw: string): StoredWallet {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new WalletError(
      'STORAGE_ERROR',
      'The saved wallet data is damaged. Restore it from an encrypted backup.'
    );
  }

  if (parsed === null || typeof parsed !== 'object') {
    throw new WalletError('STORAGE_ERROR', 'The saved wallet data is invalid.');
  }
  const candidate = parsed as Record<string, unknown>;
  if (
    candidate.version !== 1 ||
    typeof candidate.address !== 'string' ||
    typeof candidate.createdAt !== 'string' ||
    typeof candidate.keystore !== 'string'
  ) {
    throw new WalletError('STORAGE_ERROR', 'The saved wallet data is invalid.');
  }

  let keystore: string;
  let address: string;
  try {
    keystore = normalizeKeystore(candidate.keystore);
    address = keystoreAddress(keystore);
  } catch {
    throw new WalletError(
      'STORAGE_ERROR',
      'The saved wallet data is damaged. Restore it from an encrypted backup.'
    );
  }

  if (!isAddress(candidate.address) || address !== candidate.address) {
    throw new WalletError(
      'STORAGE_ERROR',
      'The saved wallet address does not match its encrypted backup.'
    );
  }

  return {
    version: 1,
    address,
    createdAt: candidate.createdAt,
    keystore,
  };
}

export async function readStoredWallet(
  adapter: WalletStorageAdapter,
  userId: number
): Promise<StoredWallet | null> {
  const raw = await adapter.getItem(walletStorageKey(userId));
  if (raw === null) {
    return null;
  }
  return parseStoredWallet(raw);
}

export async function writeStoredWallet(
  adapter: WalletStorageAdapter,
  userId: number,
  wallet: { address: string; keystore: string }
): Promise<StoredWallet> {
  const keystore = normalizeKeystore(wallet.keystore);
  const address = keystoreAddress(keystore);
  if (address !== wallet.address) {
    throw new WalletError(
      'STORAGE_ERROR',
      'The encrypted backup does not match the wallet address.'
    );
  }

  const stored: StoredWallet = {
    version: 1,
    address,
    createdAt: new Date().toISOString(),
    keystore,
  };
  await adapter.setItem(walletStorageKey(userId), JSON.stringify(stored));
  return stored;
}

export async function removeStoredWallet(
  adapter: WalletStorageAdapter,
  userId: number
): Promise<void> {
  await adapter.removeItem(walletStorageKey(userId));
}
