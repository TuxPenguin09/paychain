import { JsonRpcProvider, getAddress, isAddress } from 'ethers';

import { POLYGON_AMOY } from './config';
import { WalletError, formatMaticBalance } from './keystore';

export interface BalanceResult {
  wei: string;
  formatted: string;
}

/**
 * RPC-backed provider for blockchain reads. This never depends on an injected
 * browser wallet, so web, Android, and iOS use the same path.
 */
export function getReadProvider(): JsonRpcProvider {
  return new JsonRpcProvider(POLYGON_AMOY.rpcUrl, POLYGON_AMOY.chainId, {
    staticNetwork: true,
  });
}

function parseChainId(value: unknown): number {
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    return Number(BigInt(value));
  }
  throw new WalletError('RPC_ERROR', 'The RPC returned an invalid chain ID.');
}

/** Checks the live RPC chain ID before any contract or balance operation. */
export async function verifyAmoyNetwork(provider: {
  send?: (method: string, params: unknown[]) => Promise<unknown>;
  getNetwork?: () => Promise<{ chainId: bigint }>;
}): Promise<void> {
  let chainId: number;

  try {
    if (typeof provider.send === 'function') {
      chainId = parseChainId(await provider.send('eth_chainId', []));
    } else if (typeof provider.getNetwork === 'function') {
      const network = await provider.getNetwork();
      chainId = Number(network.chainId);
    } else {
      throw new WalletError('RPC_ERROR', 'The RPC provider cannot report its network.');
    }
  } catch (error: unknown) {
    if (error instanceof WalletError) {
      throw error;
    }
    throw new WalletError(
      'RPC_ERROR',
      'Could not reach the Polygon Amoy RPC. Check your connection and try again.'
    );
  }

  if (chainId !== POLYGON_AMOY.chainId) {
    throw new WalletError(
      'WRONG_NETWORK',
      `The RPC is on chain ${chainId}, not Polygon Amoy (${POLYGON_AMOY.chainId}).`
    );
  }
}

export async function fetchMaticBalance(
  provider: {
    send?: (method: string, params: unknown[]) => Promise<unknown>;
    getNetwork?: () => Promise<{ chainId: bigint }>;
    getBalance: (address: string) => Promise<bigint>;
  },
  address: string
): Promise<BalanceResult> {
  if (!isAddress(address)) {
    throw new WalletError('INVALID_ADDRESS', 'The wallet address is invalid.');
  }
  const checksummed = getAddress(address);
  await verifyAmoyNetwork(provider);

  try {
    const balance = await provider.getBalance(checksummed);
    return {
      wei: balance.toString(),
      formatted: formatMaticBalance(balance),
    };
  } catch {
    throw new WalletError(
      'RPC_ERROR',
      'Could not read the MATIC balance from Polygon Amoy. Try again.'
    );
  }
}

export function checkSufficientBalance(
  balanceWei: string | null,
  requiredWei: bigint
): boolean {
  if (balanceWei === null) {
    return false;
  }
  try {
    return BigInt(balanceWei) >= requiredWei;
  } catch {
    return false;
  }
}

/** Converts an arbitrary failure into a safe, non-secret user message. */
export function toWalletMessage(
  error: unknown,
  fallback = 'Something went wrong while preparing the wallet. Please try again.'
): string {
  if (error instanceof WalletError) {
    return error.message;
  }
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    if (
      message.includes('failed to fetch') ||
      message.includes('network') ||
      message.includes('timeout') ||
      message.includes('connect')
    ) {
      return 'Could not reach the Polygon Amoy RPC. Check your connection and try again.';
    }
    if (message.includes('insufficient funds')) {
      return 'This wallet does not have enough MATIC for the transaction and gas.';
    }
  }
  return fallback;
}
