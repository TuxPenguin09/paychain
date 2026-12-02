import type { Contract, Wallet } from 'ethers';

export type WalletStatus =
  | 'auth-required'
  | 'loading'
  | 'missing'
  | 'locked'
  | 'unlocked'
  | 'error';

export interface WalletSessionState {
  status: WalletStatus;
  userId: number | null;
  address: string | null;
  balanceWei: string | null;
  balanceLoading: boolean;
  networkVerified: boolean;
  error: string | null;
  associationError: string | null;
  /** In-memory only. Cleared by lock, sign-out, or account switch. */
  signer: Wallet | null;
  /** Signer-backed contract, present only while unlocked. */
  contract: Contract | null;
}

export const initialWalletState: WalletSessionState = {
  status: 'loading',
  userId: null,
  address: null,
  balanceWei: null,
  balanceLoading: false,
  networkVerified: false,
  error: null,
  associationError: null,
  signer: null,
  contract: null,
};

export type WalletAction =
  | { type: 'auth-required' }
  | { type: 'loading' }
  | { type: 'scope'; userId: number; address: string | null }
  | { type: 'locked' }
  | {
      type: 'unlocked';
      userId: number;
      address: string;
      signer: Wallet;
      contract: Contract | null;
    }
  | { type: 'balance/loading' }
  | { type: 'balance'; balanceWei: string }
  | { type: 'balance/error'; error: string }
  | { type: 'error'; error: string }
  | { type: 'association/error'; error: string | null }
  | { type: 'clear-error' };

export function walletReducer(
  state: WalletSessionState,
  action: WalletAction
): WalletSessionState {
  switch (action.type) {
    case 'auth-required':
      return { ...initialWalletState, status: 'auth-required' };

    case 'loading':
      return { ...initialWalletState, status: 'loading' };

    case 'scope':
      return {
        ...initialWalletState,
        status: action.address ? 'locked' : 'missing',
        userId: action.userId,
        address: action.address,
      };

    case 'locked':
      return {
        ...state,
        status: 'locked',
        balanceLoading: false,
        signer: null,
        contract: null,
      };

    case 'unlocked':
      return {
        ...state,
        status: 'unlocked',
        userId: action.userId,
        address: action.address,
        signer: action.signer,
        contract: action.contract,
        error: null,
        balanceWei: null,
        balanceLoading: true,
        networkVerified: false,
      };

    case 'balance/loading':
      return { ...state, balanceLoading: true };

    case 'balance':
      return {
        ...state,
        balanceLoading: false,
        balanceWei: action.balanceWei,
        networkVerified: true,
        error: null,
      };

    case 'balance/error':
      return {
        ...state,
        balanceLoading: false,
        balanceWei: null,
        networkVerified: false,
        error: action.error,
      };

    case 'error':
      return {
        ...state,
        status: 'error',
        error: action.error,
        signer: null,
        contract: null,
      };

    case 'association/error':
      return { ...state, associationError: action.error };

    case 'clear-error':
      return { ...state, error: null };

    default:
      return state;
  }
}

/** Only these fields may be rendered or serialized outside the provider. */
export function publicWalletView(state: WalletSessionState) {
  return {
    status: state.status,
    userId: state.userId,
    address: state.address,
    balanceWei: state.balanceWei,
    balanceLoading: state.balanceLoading,
    networkVerified: state.networkVerified,
    error: state.error,
    associationError: state.associationError,
  };
}
