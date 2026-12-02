import assert from 'node:assert/strict';
import { before, test } from 'node:test';

import {
  MIN_WALLET_PASSWORD_LENGTH,
  WalletError,
  decryptKeystore,
  formatMaticBalance,
  generateInternalWallet,
  keystoreAddress,
  normalizeKeystore,
  normalizeMnemonic,
  reencryptKeystore,
  requireUnlockedWallet,
  restoreFromMnemonic,
  toPublicWalletInfo,
  validateWalletPassword,
  type GeneratedWallet,
} from '../lib/web3/keystore';

const PASSWORD = 'correct-horse-battery-staple';
const NEW_PASSWORD = 'a-different-wallet-password';

let generated: GeneratedWallet;

before(async () => {
  generated = await generateInternalWallet(PASSWORD);
});

function isWalletError(code: string) {
  return (error: unknown) =>
    error instanceof WalletError && error.code === code;
}

test('generates an encrypted wallet with a one-time recovery phrase', () => {
  assert.match(generated.address, /^0x[0-9a-fA-F]{40}$/);
  assert.equal(generated.mnemonic.split(' ').length, 12);

  const parsed = JSON.parse(generated.keystore) as {
    version: number;
    address: string;
    crypto?: Record<string, unknown>;
    Crypto?: Record<string, unknown>;
  };
  const crypto = parsed.crypto ?? parsed.Crypto;
  assert.equal(parsed.version, 3);
  assert.equal(`0x${parsed.address}`.toLowerCase(), generated.address.toLowerCase());
  assert.ok(crypto);
  assert.equal(crypto.cipher, 'aes-128-ctr');
  assert.equal(crypto.kdf, 'scrypt');

  // The plaintext recovery phrase and private key never appear in the backup.
  assert.equal(generated.keystore.includes(generated.mnemonic), false);
  assert.equal(/privateKey/i.test(generated.keystore), false);
});

test('decrypts with the correct password and rejects a wrong one', async () => {
  const wallet = await decryptKeystore(generated.keystore, PASSWORD);
  assert.equal(wallet.address, generated.address);
  assert.equal(wallet.privateKey.length, 66);
  assert.equal(generated.keystore.includes(wallet.privateKey.slice(2)), false);

  await assert.rejects(
    decryptKeystore(generated.keystore, 'not-the-password'),
    isWalletError('INVALID_PASSWORD')
  );
});

test('recovers the same address from the recovery phrase', async () => {
  const restored = await restoreFromMnemonic(generated.mnemonic, PASSWORD);
  assert.equal(restored.address, generated.address);

  const wallet = await decryptKeystore(restored.keystore, PASSWORD);
  assert.equal(wallet.address, generated.address);

  const upperCase = generated.mnemonic.toUpperCase();
  const withWhitespace = `  ${upperCase.split(' ').join('   ')}  `;
  assert.equal(normalizeMnemonic(withWhitespace), generated.mnemonic);

  const other = await generateInternalWallet(PASSWORD);
  assert.notEqual(other.address, generated.address);
});

test('rejects invalid recovery phrases without exposing details', async () => {
  assert.throws(
    () => normalizeMnemonic('too short'),
    isWalletError('INVALID_MNEMONIC')
  );

  await assert.rejects(
    restoreFromMnemonic(
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon',
      PASSWORD
    ),
    isWalletError('INVALID_MNEMONIC')
  );
});

test('re-encrypts a backup under a new password', async () => {
  const reencrypted = await reencryptKeystore(
    generated.keystore,
    PASSWORD,
    NEW_PASSWORD
  );
  assert.equal(reencrypted.address, generated.address);
  assert.notEqual(reencrypted.keystore, generated.keystore);

  await assert.rejects(
    decryptKeystore(reencrypted.keystore, PASSWORD),
    isWalletError('INVALID_PASSWORD')
  );
  const wallet = await decryptKeystore(reencrypted.keystore, NEW_PASSWORD);
  assert.equal(wallet.address, generated.address);

  await assert.rejects(
    reencryptKeystore(generated.keystore, 'wrong-password', NEW_PASSWORD),
    isWalletError('INVALID_PASSWORD')
  );
});

test('validates wallet passwords and keystore input', () => {
  assert.throws(
    () => validateWalletPassword('short'),
    isWalletError('WEAK_PASSWORD')
  );
  assert.doesNotThrow(() =>
    validateWalletPassword('a'.repeat(MIN_WALLET_PASSWORD_LENGTH))
  );

  assert.throws(
    () => normalizeKeystore('not json'),
    isWalletError('INVALID_KEYSTORE')
  );
  assert.throws(
    () => normalizeKeystore(JSON.stringify({ version: 2, address: '0x0' })),
    isWalletError('INVALID_KEYSTORE')
  );
  assert.throws(
    () =>
      normalizeKeystore(
        JSON.stringify({
          version: 3,
          address: '0x0',
          crypto: {
            cipher: 'aes-128-ctr',
            ciphertext: '00',
            kdf: 'scrypt',
            mac: '00',
          },
        })
      ),
    isWalletError('INVALID_KEYSTORE')
  );
});

test('reads the public address without decrypting the keystore', () => {
  assert.equal(keystoreAddress(generated.keystore), generated.address);
  assert.equal(keystoreAddress(generated.keystore).includes(generated.mnemonic), false);
});

test('formats MATIC balances without inventing precision', () => {
  assert.equal(formatMaticBalance(null), '—');
  assert.equal(formatMaticBalance(0n), '0.0000');
  assert.equal(formatMaticBalance(1n), '< 0.0001');
  assert.equal(formatMaticBalance(10n ** 18n), '1.0000');
  assert.equal(formatMaticBalance(1234n * 10n ** 18n), '1,234.0000');
  assert.equal(formatMaticBalance('not-a-number'), '—');
});

test('requires an unlocked wallet for signing', () => {
  assert.throws(
    () => requireUnlockedWallet(null),
    isWalletError('WALLET_LOCKED')
  );
});

test('public wallet information only contains public fields', () => {
  const info = toPublicWalletInfo({
    address: generated.address,
    balanceWei: '1000000000000000000',
  });
  assert.deepEqual(Object.keys(info).sort(), ['address', 'balanceWei']);
  assert.equal(JSON.stringify(info).includes(generated.mnemonic), false);
});
