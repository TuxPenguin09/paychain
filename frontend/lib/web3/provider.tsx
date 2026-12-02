import { Contract, JsonRpcProvider, Wallet, isAddress } from 'ethers';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';

import { upsertMyWallet } from '@/lib/api/auth';
import { useAuth } from '@/lib/auth/provider';

import { PAYCHAIN_CONTRACT_ADDRESS, POLYGON_AMOY } from './config';
import { PAYCHAIN_ABI } from './contracts';
import {
  WalletError,
  decryptKeystore,
  formatMaticBalance,
  generateInternalWallet,
  reencryptKeystore,
  requireUnlockedWallet,
  restoreFromMnemonic,
  toPublicWalletInfo,
  validateWalletPassword,
} from './keystore';
import { fetchMaticBalance, getReadProvider, toWalletMessage } from './network';
import type { WalletStatus } from './state';
import { initialWalletState, walletReducer } from './state';
import { walletStorage } from './storage';
import { readStoredWallet, writeStoredWallet } from './wallet-store';

const CONTRACT_ADDRESS =
  PAYCHAIN_CONTRACT_ADDRESS && isAddress(PAYCHAIN_CONTRACT_ADDRESS)
    ? PAYCHAIN_CONTRACT_ADDRESS
    : null;

interface WalletContextType {
  status: WalletStatus;
  address: string | null;
  balance: string;
  balanceWei: string | null;
  balanceLoading: boolean;
  networkVerified: boolean;
  loading: boolean;
  error: string | null;
  associationError: string | null;
  signer: Wallet | null;
  contract: Contract | null;
  connected: boolean;
  network: typeof POLYGON_AMOY;
  contractAddress: string | null;
  contractConfigured: boolean;
  createWallet: (password: string) => Promise<{
    address: string;
    mnemonic: string;
  }>;
  restoreWallet: (
    phrase: string,
    password: string
  ) => Promise<{ address: string }>;
  importKeystore: (
    rawKeystore: string,
    currentPassword: string,
    newPassword: string
  ) => Promise<{ address: string }>;
  unlock: (password: string) => Promise<void>;
  lock: () => void;
  refreshBalance: () => Promise<void>;
  exportKeystore: () => Promise<string>;
  getSigner: () => Wallet;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextType>({
  status: 'loading',
  address: null,
  balance: '—',
  balanceWei: null,
  balanceLoading: false,
  networkVerified: false,
  loading: true,
  error: null,
  associationError: null,
  signer: null,
  contract: null,
  connected: false,
  network: POLYGON_AMOY,
  contractAddress: CONTRACT_ADDRESS,
  contractConfigured: CONTRACT_ADDRESS !== null,
  createWallet: async () => {
    throw new WalletError('MISSING_WALLET', 'Sign in to create a wallet.');
  },
  restoreWallet: async () => {
    throw new WalletError('MISSING_WALLET', 'Sign in to restore a wallet.');
  },
  importKeystore: async () => {
    throw new WalletError('MISSING_WALLET', 'Sign in to restore a wallet.');
  },
  unlock: async () => {},
  lock: () => {},
  refreshBalance: async () => {},
  exportKeystore: async () => {
    throw new WalletError('MISSING_WALLET', 'No wallet is available.');
  },
  getSigner: () => {
    throw new WalletError('WALLET_LOCKED', 'Unlock your PayChain wallet first.');
  },
  clearError: () => {},
});

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const { user, token, loading: authLoading } = useAuth();
  const [state, dispatch] = useReducer(walletReducer, initialWalletState);

  const providerRef = useRef<JsonRpcProvider | null>(null);
  const keystoreRef = useRef<string | null>(null);
  const balanceRequestRef = useRef(0);

  const getProvider = useCallback(() => {
    if (providerRef.current === null) {
      providerRef.current = getReadProvider();
    }
    return providerRef.current;
  }, []);

  const loadBalance = useCallback(
    async (address: string) => {
      const requestId = ++balanceRequestRef.current;
      dispatch({ type: 'balance/loading' });
      try {
        const result = await fetchMaticBalance(getProvider(), address);
        if (balanceRequestRef.current === requestId) {
          dispatch({ type: 'balance', balanceWei: result.wei });
        }
      } catch (error) {
        if (balanceRequestRef.current === requestId) {
          dispatch({ type: 'balance/error', error: toWalletMessage(error) });
        }
      }
    },
    [getProvider]
  );

  const activate = useCallback(
    async (userId: number, address: string, wallet: Wallet) => {
      let connectedSigner: Wallet;
      try {
        connectedSigner = wallet.connect(getProvider()) as Wallet;
      } catch {
        throw new WalletError(
          'RPC_ERROR',
          'Could not prepare the signing provider for Polygon Amoy.'
        );
      }

      let contract: Contract | null = null;
      if (CONTRACT_ADDRESS) {
        contract = new Contract(CONTRACT_ADDRESS, PAYCHAIN_ABI, connectedSigner);
      }

      dispatch({
        type: 'unlocked',
        userId,
        address,
        signer: connectedSigner,
        contract,
      });
      void loadBalance(address);
    },
    [getProvider, loadBalance]
  );

  // Load the per-user keystore when the signed-in account changes. Login does
  // not unlock the wallet; the user must enter the wallet password.
  useEffect(() => {
    let cancelled = false;
    keystoreRef.current = null;
    balanceRequestRef.current += 1;

    if (authLoading) {
      dispatch({ type: 'loading' });
      return () => {
        cancelled = true;
      };
    }

    if (!user) {
      dispatch({ type: 'auth-required' });
      return () => {
        cancelled = true;
      };
    }

    dispatch({ type: 'loading' });
    (async () => {
      try {
        const stored = await readStoredWallet(walletStorage, user.id);
        if (cancelled) {
          return;
        }
        if (stored === null) {
          dispatch({ type: 'scope', userId: user.id, address: null });
          return;
        }
        keystoreRef.current = stored.keystore;
        dispatch({ type: 'scope', userId: user.id, address: stored.address });
        // The address is public, so the balance can be shown while locked.
        void loadBalance(stored.address);
      } catch (error) {
        if (!cancelled) {
          dispatch({
            type: 'error',
            error: toWalletMessage(
              error,
              'Unable to load the saved wallet on this device.'
            ),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authLoading, loadBalance, user]);

  // Send only the public address to the authenticated PayChain account.
  useEffect(() => {
    if (!token || !user || !state.address) {
      dispatch({ type: 'association/error', error: null });
      return;
    }

    let cancelled = false;
    upsertMyWallet(token, state.address)
      .then(() => {
        if (!cancelled) {
          dispatch({ type: 'association/error', error: null });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          dispatch({
            type: 'association/error',
            error:
              error instanceof Error && error.message
                ? error.message
                : 'Could not link this wallet to your PayChain account.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, user, state.address]);

  const createWallet = useCallback(
    async (password: string) => {
      if (!user) {
        throw new WalletError(
          'MISSING_WALLET',
          'Sign in to your PayChain account before creating a wallet.'
        );
      }
      validateWalletPassword(password);
      const generated = await generateInternalWallet(password);
      await writeStoredWallet(walletStorage, user.id, generated);
      keystoreRef.current = generated.keystore;
      const wallet = await decryptKeystore(generated.keystore, password);
      await activate(user.id, generated.address, wallet);
      return { address: generated.address, mnemonic: generated.mnemonic };
    },
    [activate, user]
  );

  const restoreWallet = useCallback(
    async (phrase: string, password: string) => {
      if (!user) {
        throw new WalletError(
          'MISSING_WALLET',
          'Sign in to your PayChain account before restoring a wallet.'
        );
      }
      validateWalletPassword(password);
      const generated = await restoreFromMnemonic(phrase, password);
      await writeStoredWallet(walletStorage, user.id, generated);
      keystoreRef.current = generated.keystore;
      const wallet = await decryptKeystore(generated.keystore, password);
      await activate(user.id, generated.address, wallet);
      return { address: generated.address };
    },
    [activate, user]
  );

  const importKeystore = useCallback(
    async (
      rawKeystore: string,
      currentPassword: string,
      newPassword: string
    ) => {
      if (!user) {
        throw new WalletError(
          'MISSING_WALLET',
          'Sign in to your PayChain account before restoring a wallet.'
        );
      }
      validateWalletPassword(newPassword);
      const reencrypted = await reencryptKeystore(
        rawKeystore,
        currentPassword,
        newPassword
      );
      await writeStoredWallet(walletStorage, user.id, reencrypted);
      keystoreRef.current = reencrypted.keystore;
      const wallet = await decryptKeystore(reencrypted.keystore, newPassword);
      await activate(user.id, reencrypted.address, wallet);
      return { address: reencrypted.address };
    },
    [activate, user]
  );

  const unlock = useCallback(
    async (password: string) => {
      if (!user) {
        throw new WalletError(
          'MISSING_WALLET',
          'Sign in to your PayChain account before unlocking a wallet.'
        );
      }
      const stored = await readStoredWallet(walletStorage, user.id);
      if (stored === null) {
        throw new WalletError(
          'MISSING_WALLET',
          'No wallet exists for this account on this device.'
        );
      }
      keystoreRef.current = stored.keystore;
      const wallet = await decryptKeystore(stored.keystore, password);
      await activate(user.id, stored.address, wallet);
    },
    [activate, user]
  );

  const lock = useCallback(() => {
    balanceRequestRef.current += 1;
    keystoreRef.current = null;
    dispatch({ type: 'locked' });
  }, []);

  const refreshBalance = useCallback(async () => {
    if (!state.address) {
      return;
    }
    await loadBalance(state.address);
  }, [loadBalance, state.address]);

  const exportKeystore = useCallback(async () => {
    if (!user) {
      throw new WalletError('MISSING_WALLET', 'Sign in to export a wallet.');
    }
    if (keystoreRef.current !== null) {
      return keystoreRef.current;
    }
    const stored = await readStoredWallet(walletStorage, user.id);
    if (stored === null) {
      throw new WalletError('MISSING_WALLET', 'No wallet is available to export.');
    }
    keystoreRef.current = stored.keystore;
    return stored.keystore;
  }, [user]);

  const getSigner = useCallback(() => requireUnlockedWallet(state.signer), [state.signer]);

  const clearError = useCallback(() => dispatch({ type: 'clear-error' }), []);

  const publicInfo = toPublicWalletInfo({
    address: state.address,
    balanceWei: state.balanceWei,
  });

  const value = useMemo<WalletContextType>(
    () => ({
      status: state.status,
      address: publicInfo.address,
      balance: formatMaticBalance(state.balanceWei),
      balanceWei: publicInfo.balanceWei,
      balanceLoading: state.balanceLoading,
      networkVerified: state.networkVerified,
      loading: authLoading || state.status === 'loading',
      error: state.error,
      associationError: state.associationError,
      signer: state.signer,
      contract: state.contract,
      connected: state.status === 'unlocked',
      network: POLYGON_AMOY,
      contractAddress: CONTRACT_ADDRESS,
      contractConfigured: CONTRACT_ADDRESS !== null,
      createWallet,
      restoreWallet,
      importKeystore,
      unlock,
      lock,
      refreshBalance,
      exportKeystore,
      getSigner,
      clearError,
    }),
    [
      authLoading,
      clearError,
      createWallet,
      exportKeystore,
      getSigner,
      importKeystore,
      lock,
      publicInfo.address,
      publicInfo.balanceWei,
      refreshBalance,
      restoreWallet,
      state.address,
      state.balanceLoading,
      state.balanceWei,
      state.associationError,
      state.contract,
      state.error,
      state.networkVerified,
      state.signer,
      state.status,
      unlock,
    ]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export const useWallet = () => useContext(WalletContext);
