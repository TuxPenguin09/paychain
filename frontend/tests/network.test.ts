import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getAddress } from 'ethers';

import {
  WalletError,
  type WalletErrorCode,
} from '../lib/web3/keystore';
import {
  checkSufficientBalance,
  fetchMaticBalance,
  toWalletMessage,
  verifyAmoyNetwork,
} from '../lib/web3/network';

const ADDRESS = '0x00000000000000000000000000000000000000aa';
const CHECKSUM = getAddress(ADDRESS);

function isWalletError(code: WalletErrorCode) {
  return (error: unknown) =>
    error instanceof WalletError && error.code === code;
}

function provider(options: {
  chainId?: string;
  balance?: bigint;
  failBalance?: boolean;
  failNetwork?: boolean;
  useGetNetwork?: boolean;
}) {
  const calls = { getBalance: 0, send: 0, getNetwork: 0 };
  return {
    calls,
    async send(method: string) {
      calls.send += 1;
      assert.equal(method, 'eth_chainId');
      if (options.failNetwork) {
        throw new Error('socket hang up');
      }
      return options.chainId ?? '0x13882';
    },
    async getNetwork() {
      calls.getNetwork += 1;
      if (options.failNetwork) {
        throw new Error('socket hang up');
      }
      return { chainId: BigInt(options.chainId ?? '0x13882') };
    },
    async getBalance(address: string) {
      calls.getBalance += 1;
      assert.equal(address, CHECKSUM);
      if (options.failBalance) {
        throw new Error('upstream unavailable');
      }
      return options.balance ?? 0n;
    },
    ...(options.useGetNetwork ? { send: undefined } : {}),
  } as {
    send?: (method: string, params: unknown[]) => Promise<unknown>;
    getNetwork?: () => Promise<{ chainId: bigint }>;
    getBalance: (address: string) => Promise<bigint>;
    calls: { getBalance: number; send: number; getNetwork: number };
  };
}

test('accepts only Polygon Amoy chain 80002', async () => {
  await assert.doesNotReject(
    verifyAmoyNetwork(provider({ chainId: '0x13882' }))
  );
  await assert.doesNotReject(
    verifyAmoyNetwork(provider({ useGetNetwork: true, chainId: '80002' }))
  );

  await assert.rejects(
    verifyAmoyNetwork(provider({ chainId: '0x1' })),
    isWalletError('WRONG_NETWORK')
  );
  await assert.rejects(
    verifyAmoyNetwork(provider({ chainId: '0x89' })),
    isWalletError('WRONG_NETWORK')
  );
});

test('turns RPC and malformed-network failures into safe errors', async () => {
  await assert.rejects(
    verifyAmoyNetwork(provider({ failNetwork: true })),
    isWalletError('RPC_ERROR')
  );
  await assert.rejects(
    verifyAmoyNetwork(provider({ chainId: 'not-a-chain' })),
    isWalletError('RPC_ERROR')
  );
  await assert.rejects(
    verifyAmoyNetwork({}),
    isWalletError('RPC_ERROR')
  );
});

test('fetches and formats the MATIC balance for a checksummed address', async () => {
  const result = await fetchMaticBalance(
    provider({ balance: 1_234_000_000_000_000_000n }),
    ADDRESS
  );
  assert.equal(result.wei, '1234000000000000000');
  assert.equal(result.formatted, '1.2340');
});

test('rejects an invalid address before calling the RPC', async () => {
  const mock = provider({});
  await assert.rejects(
    fetchMaticBalance(mock, 'not-an-address'),
    isWalletError('INVALID_ADDRESS')
  );
  assert.equal(mock.calls.send, 0);
  assert.equal(mock.calls.getBalance, 0);
});

test('reports balance RPC failures without leaking the underlying error', async () => {
  await assert.rejects(
    fetchMaticBalance(provider({ failBalance: true }), ADDRESS),
    isWalletError('RPC_ERROR')
  );
  await assert.rejects(
    fetchMaticBalance(provider({ chainId: '0x1' }), ADDRESS),
    isWalletError('WRONG_NETWORK')
  );
});

test('checks sufficient balance from decimal wei strings', () => {
  assert.equal(checkSufficientBalance('100', 50n), true);
  assert.equal(checkSufficientBalance('50', 50n), true);
  assert.equal(checkSufficientBalance('49', 50n), false);
  assert.equal(checkSufficientBalance(null, 0n), false);
  assert.equal(checkSufficientBalance('not-wei', 0n), false);
});

test('maps failures to safe user-facing messages', () => {
  const known = new WalletError('WALLET_LOCKED', 'Unlock your wallet first.');
  assert.equal(toWalletMessage(known), 'Unlock your wallet first.');
  assert.match(
    toWalletMessage(new Error('Failed to fetch')),
    /Could not reach the Polygon Amoy RPC/
  );
  assert.match(
    toWalletMessage(new Error('insufficient funds for gas')),
    /enough MATIC/
  );
  assert.equal(
    toWalletMessage(new Error('unexpected internal detail'), 'Safe fallback'),
    'Safe fallback'
  );
});
