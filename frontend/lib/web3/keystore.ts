import {
  Wallet,
  formatEther,
  getAddress,
  isAddress,
} from 'ethers';

export const MIN_WALLET_PASSWORD_LENGTH = 8;
const MAX_WALLET_PASSWORD_LENGTH = 1024;
const MAX_KEYSTORE_LENGTH = 128 * 1024;

export type WalletErrorCode =
  | 'WEAK_PASSWORD'
  | 'INVALID_PASSWORD'
  | 'INVALID_MNEMONIC'
  | 'INVALID_KEYSTORE'
  | 'MISSING_WALLET'
  | 'WALLET_LOCKED'
  | 'INVALID_ADDRESS'
  | 'WRONG_NETWORK'
  | 'RPC_ERROR'
  | 'INSUFFICIENT_BALANCE'
  | 'STORAGE_ERROR'
  | 'SYNC_ERROR';

/**
 * Error type that deliberately carries only a safe, user-facing message.
 * Callers must never attach keystore contents, passwords, or key material.
 */
export class WalletError extends Error {
  code: WalletErrorCode;

  constructor(code: WalletErrorCode, message: string) {
    super(message);
    this.name = 'WalletError';
    this.code = code;
  }
}

export interface GeneratedWallet {
  address: string;
  /** Shown once to the user at creation. Never persisted or sent to the API. */
  mnemonic: string;
  /** Standard Web3 Secret Storage JSON, encrypted with the user's password. */
  keystore: string;
}

export interface ReencryptedWallet {
  address: string;
  keystore: string;
}

export function validateWalletPassword(password: string): void {
  if (typeof password !== 'string' || password.length < MIN_WALLET_PASSWORD_LENGTH) {
    throw new WalletError(
      'WEAK_PASSWORD',
      `Wallet password must be at least ${MIN_WALLET_PASSWORD_LENGTH} characters.`
    );
  }
  if (password.length > MAX_WALLET_PASSWORD_LENGTH) {
    throw new WalletError('WEAK_PASSWORD', 'Wallet password is too long.');
  }
}

export function normalizeMnemonic(phrase: string): string {
  const normalized = String(phrase || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  const words = normalized ? normalized.split(' ') : [];
  if (![12, 15, 18, 21, 24].includes(words.length)) {
    throw new WalletError(
      'INVALID_MNEMONIC',
      'Enter a valid 12, 15, 18, 21, or 24-word recovery phrase.'
    );
  }
  return normalized;
}

function isKeystoreObject(value: unknown): value is {
  version: number | string;
  address: string;
} {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  // The Web3 Secret Storage spec uses "crypto"; ethers v6 writes "Crypto".
  const crypto = candidate.crypto ?? candidate.Crypto;
  if (crypto === null || typeof crypto !== 'object') {
    return false;
  }
  const cryptoRecord = crypto as Record<string, unknown>;
  return (
    (candidate.version === 3 || candidate.version === '3') &&
    typeof candidate.address === 'string' &&
    typeof cryptoRecord.cipher === 'string' &&
    typeof cryptoRecord.ciphertext === 'string' &&
    typeof cryptoRecord.kdf === 'string' &&
    typeof cryptoRecord.mac === 'string'
  );
}

export function normalizeKeystore(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    throw new WalletError('INVALID_KEYSTORE', 'Paste a PayChain encrypted backup.');
  }
  if (trimmed.length > MAX_KEYSTORE_LENGTH) {
    throw new WalletError('INVALID_KEYSTORE', 'That backup file is too large.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new WalletError(
      'INVALID_KEYSTORE',
      'That backup is not valid JSON. Choose the encrypted .json file exported by PayChain.'
    );
  }

  if (!isKeystoreObject(parsed)) {
    throw new WalletError(
      'INVALID_KEYSTORE',
      'That file is not a supported encrypted Ethereum wallet backup.'
    );
  }

  const address = parsed.address.startsWith('0x')
    ? parsed.address
    : `0x${parsed.address}`;
  if (!isAddress(address)) {
    throw new WalletError('INVALID_KEYSTORE', 'That backup has an invalid address.');
  }

  return trimmed;
}

/** Reads the public address from an encrypted keystore without decrypting it. */
export function keystoreAddress(keystore: string): string {
  const parsed = JSON.parse(normalizeKeystore(keystore)) as { address: string };
  const prefixed = parsed.address.startsWith('0x')
    ? parsed.address
    : `0x${parsed.address}`;
  if (!isAddress(prefixed)) {
    throw new WalletError('INVALID_ADDRESS', 'The stored wallet address is invalid.');
  }
  return getAddress(prefixed);
}

export async function generateInternalWallet(
  password: string
): Promise<GeneratedWallet> {
  validateWalletPassword(password);
  const wallet = Wallet.createRandom();
  const mnemonic = wallet.mnemonic?.phrase;
  if (!mnemonic) {
    throw new WalletError(
      'INVALID_MNEMONIC',
      'Unable to create a recovery phrase for this wallet.'
    );
  }
  const keystore = await wallet.encrypt(password);
  return { address: wallet.address, mnemonic, keystore };
}

export async function restoreFromMnemonic(
  phrase: string,
  password: string
): Promise<GeneratedWallet> {
  validateWalletPassword(password);
  let wallet;
  try {
    wallet = Wallet.fromPhrase(normalizeMnemonic(phrase));
  } catch {
    throw new WalletError(
      'INVALID_MNEMONIC',
      'That recovery phrase is not valid. Check the words and their order.'
    );
  }
  const mnemonic = wallet.mnemonic?.phrase;
  if (!mnemonic) {
    throw new WalletError('INVALID_MNEMONIC', 'Unable to read that recovery phrase.');
  }
  const keystore = await wallet.encrypt(password);
  return { address: wallet.address, mnemonic, keystore };
}

export async function decryptKeystore(
  keystore: string,
  password: string
): Promise<Wallet> {
  const normalized = normalizeKeystore(keystore);
  if (typeof password !== 'string' || !password) {
    throw new WalletError('INVALID_PASSWORD', 'Enter your wallet password.');
  }

  try {
    return (await Wallet.fromEncryptedJson(normalized, password)) as Wallet;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (message.includes('password')) {
      throw new WalletError('INVALID_PASSWORD', 'Incorrect wallet password.');
    }
    throw new WalletError(
      'INVALID_KEYSTORE',
      'Unable to unlock that wallet backup. Check the file and password.'
    );
  }
}

export async function reencryptKeystore(
  keystore: string,
  currentPassword: string,
  newPassword: string
): Promise<ReencryptedWallet> {
  validateWalletPassword(newPassword);
  const wallet = await decryptKeystore(keystore, currentPassword);
  const encrypted = await wallet.encrypt(newPassword);
  return { address: wallet.address, keystore: encrypted };
}

export function formatMaticBalance(wei: string | bigint | null): string {
  if (wei === null) {
    return '—';
  }
  try {
    const value = formatEther(wei);
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) {
      return '—';
    }
    if (numeric === 0) {
      return '0.0000';
    }
    if (numeric < 0.0001) {
      return '< 0.0001';
    }
    return numeric.toLocaleString('en-US', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
  } catch {
    return '—';
  }
}

/** Defense-in-depth: transaction signing should fail closed while locked. */
export function requireUnlockedWallet(wallet: Wallet | null): Wallet {
  if (wallet === null) {
    throw new WalletError('WALLET_LOCKED', 'Unlock your PayChain wallet first.');
  }
  return wallet;
}

/** Returns only fields that are safe to render, log, or send to PayChain. */
export function toPublicWalletInfo(input: {
  address: string | null;
  balanceWei?: string | null;
}): { address: string | null; balanceWei: string | null } {
  return {
    address: input.address,
    balanceWei: input.balanceWei ?? null,
  };
}
