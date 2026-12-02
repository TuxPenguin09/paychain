import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import {
  WalletError,
  generateInternalWallet,
  keystoreAddress,
  type GeneratedWallet,
} from '../lib/web3/keystore';
import {
  readStoredWallet,
  removeStoredWallet,
  walletStorageKey,
  writeStoredWallet,
  type WalletStorageAdapter,
} from '../lib/web3/wallet-store';

const PASSWORD = 'store-test-wallet-password';

class MemoryStorage implements WalletStorageAdapter {
  readonly values = new Map<string, string>();

  async getItem(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }

  async removeItem(key: string): Promise<void> {
    this.values.delete(key);
  }
}

function isWalletError(code: string) {
  return (error: unknown) =>
    error instanceof WalletError && error.code === code;
}

let generated: GeneratedWallet;

before(async () => {
  generated = await generateInternalWallet(PASSWORD);
});

test('persists only the encrypted keystore and public metadata', async () => {
  const storage = new MemoryStorage();
  const stored = await writeStoredWallet(storage, 7, generated);

  assert.equal(stored.address, generated.address);
  assert.equal(stored.keystore, generated.keystore);
  assert.equal(stored.version, 1);

  const raw = storage.values.get(walletStorageKey(7));
  assert.ok(raw);
  assert.equal(raw.includes(generated.mnemonic), false);
  assert.equal(/privateKey/i.test(raw), false);
  assert.equal(keystoreAddress(stored.keystore), generated.address);

  const loaded = await readStoredWallet(storage, 7);
  assert.deepEqual(loaded, stored);
});

test('isolates wallets by authenticated user id', async () => {
  const storage = new MemoryStorage();
  const other = await generateInternalWallet(PASSWORD);

  await writeStoredWallet(storage, 1, generated);
  await writeStoredWallet(storage, 2, other);

  assert.notEqual(walletStorageKey(1), walletStorageKey(2));

  const first = await readStoredWallet(storage, 1);
  const second = await readStoredWallet(storage, 2);
  assert.equal(first?.address, generated.address);
  assert.equal(second?.address, other.address);
  assert.notEqual(first?.address, second?.address);

  assert.equal(await readStoredWallet(storage, 3), null);
});

test('rejects mismatched addresses before writing', async () => {
  const storage = new MemoryStorage();
  const other = await generateInternalWallet(PASSWORD);

  await assert.rejects(
    writeStoredWallet(storage, 1, {
      address: other.address,
      keystore: generated.keystore,
    }),
    isWalletError('STORAGE_ERROR')
  );
  assert.equal(storage.values.size, 0);
});

test('rejects tampered or damaged saved wallets', async () => {
  const storage = new MemoryStorage();

  storage.values.set(walletStorageKey(1), 'not json');
  await assert.rejects(
    readStoredWallet(storage, 1),
    isWalletError('STORAGE_ERROR')
  );

  storage.values.set(
    walletStorageKey(1),
    JSON.stringify({
      version: 1,
      address: generated.address,
      createdAt: new Date().toISOString(),
      keystore: 'not-a-keystore',
    })
  );
  await assert.rejects(
    readStoredWallet(storage, 1),
    isWalletError('STORAGE_ERROR')
  );

  storage.values.set(
    walletStorageKey(1),
    JSON.stringify({
      version: 1,
      address: '0x00000000000000000000000000000000000000aa',
      createdAt: new Date().toISOString(),
      keystore: generated.keystore,
    })
  );
  await assert.rejects(
    readStoredWallet(storage, 1),
    isWalletError('STORAGE_ERROR')
  );
});

test('removes a saved wallet and validates user scope', async () => {
  const storage = new MemoryStorage();
  await writeStoredWallet(storage, 4, generated);

  await removeStoredWallet(storage, 4);
  assert.equal(await readStoredWallet(storage, 4), null);

  assert.throws(() => walletStorageKey(0), isWalletError('STORAGE_ERROR'));
  assert.throws(() => walletStorageKey(-1), isWalletError('STORAGE_ERROR'));
  assert.throws(
    () => walletStorageKey(Number.NaN),
    isWalletError('STORAGE_ERROR')
  );
});
