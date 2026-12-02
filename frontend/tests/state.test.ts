import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Wallet } from 'ethers';

import {
  initialWalletState,
  publicWalletView,
  walletReducer,
} from '../lib/web3/state';

const ADDRESS = '0x00000000000000000000000000000000000000aa';
const TEST_KEY = `0x${'11'.repeat(32)}`;

function testSigner(): Wallet {
  return new Wallet(TEST_KEY);
}

test('requires authentication before exposing any wallet state', () => {
  const state = walletReducer(
    {
      ...initialWalletState,
      userId: 1,
      address: ADDRESS,
      signer: testSigner(),
    },
    { type: 'auth-required' }
  );

  assert.equal(state.status, 'auth-required');
  assert.equal(state.userId, null);
  assert.equal(state.address, null);
  assert.equal(state.signer, null);
  assert.equal(state.contract, null);
});

test('distinguishes a missing wallet from a locked one', () => {
  const missing = walletReducer(initialWalletState, {
    type: 'scope',
    userId: 4,
    address: null,
  });
  assert.equal(missing.status, 'missing');
  assert.equal(missing.userId, 4);

  const locked = walletReducer(initialWalletState, {
    type: 'scope',
    userId: 4,
    address: ADDRESS,
  });
  assert.equal(locked.status, 'locked');
  assert.equal(locked.address, ADDRESS);
  assert.equal(locked.signer, null);
});

test('unlocking keeps the signer only in memory and locking clears it', () => {
  const signer = testSigner();
  const unlocked = walletReducer(initialWalletState, {
    type: 'unlocked',
    userId: 9,
    address: ADDRESS,
    signer,
    contract: null,
  });

  assert.equal(unlocked.status, 'unlocked');
  assert.equal(unlocked.signer, signer);
  assert.equal(unlocked.balanceLoading, true);

  const withBalance = walletReducer(unlocked, {
    type: 'balance',
    balanceWei: '1000000000000000000',
  });
  assert.equal(withBalance.balanceWei, '1000000000000000000');
  assert.equal(withBalance.networkVerified, true);

  const locked = walletReducer(withBalance, { type: 'locked' });
  assert.equal(locked.status, 'locked');
  assert.equal(locked.signer, null);
  assert.equal(locked.contract, null);
  assert.equal(locked.address, ADDRESS);
  assert.equal(locked.balanceWei, '1000000000000000000');
});

test('balance and storage failures are represented without secrets', () => {
  const state = walletReducer(initialWalletState, {
    type: 'balance/error',
    error: 'Could not read the MATIC balance.',
  });
  assert.equal(state.balanceWei, null);
  assert.equal(state.networkVerified, false);
  assert.equal(state.error, 'Could not read the MATIC balance.');

  const failed = walletReducer(
    { ...state, signer: testSigner() },
    { type: 'error', error: 'The saved wallet data is invalid.' }
  );
  assert.equal(failed.status, 'error');
  assert.equal(failed.signer, null);
});

test('public views never include signer or contract objects', () => {
  const state = walletReducer(initialWalletState, {
    type: 'unlocked',
    userId: 3,
    address: ADDRESS,
    signer: testSigner(),
    contract: null,
  });

  const view = publicWalletView(state);
  assert.equal('signer' in view, false);
  assert.equal('contract' in view, false);
  assert.equal(view.address, ADDRESS);
  assert.equal(JSON.stringify(view).includes('privateKey'), false);
});
