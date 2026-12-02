# PayChain Frontend

Expo SDK 58 app for the PayChain salary disbursement platform, targeting Filipino *kasambahay* on **Polygon Amoy testnet**. Supports **iOS, Android, and Web** from a single codebase.

The wallet is **internal and self-custodial**: PayChain generates it on the device, encrypts it with a password, and never asks for a browser extension, MetaMask, or a server-held key.

## Setup

```bash
npm install
npx expo install --check
npx expo start
```

### Run on Web

```bash
npx expo start --web
```

Opens at `http://localhost:8081`. No browser extension is required.

### Run on Native

```bash
npx expo start --android
npx expo start --ios
```

The same internal wallet is available on native. The encrypted keystore is stored in Expo SecureStore; web stores only the encrypted keystore in `localStorage`.

### Checks

```bash
npx tsc --noEmit
npm run lint
npm test
npx expo export --platform web
npx expo export --platform android
```

`npm test` runs 31 Node tests for the keystore, wallet storage, network validation, wallet state, and navigation. Delete the generated `dist/` folder after exports.

## Environment Variables

Copy `.env.example` to `.env.local`:

```
EXPO_PUBLIC_API_URL=http://localhost:5000
EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS=
```

The API defaults to `http://localhost:5000` on web/iOS and `http://10.0.2.2:5000` on the Android emulator. Physical devices need the development machine's LAN address. When a web build is served from a different origin, add that origin to the backend's `CORS_ORIGINS`.

## Screens

| Screen | Purpose |
|--------|---------|
| Home | PayChain overview and status |
| Payroll | Region/area selection, statutory pay computation, R1–R8 + Naive Bayes gate |
| Account | Employer/worker sign-in, employee records, payroll runs, payslip history |
| Payslip | Full saved payroll snapshot for a run, including R1–R8 details |
| Wallet | Create/recover/unlock the internal wallet, address, MATIC balance, network info, backup, lock |

The payroll and account screens call the Flask backend. They validate and persist results only; no funds move on-chain. The starter Explore tab and its sample components have been removed.

## Internal Wallet

### First use

The Wallet tab supports three paths:

1. **Create** — generates a random 12-word wallet, encrypts it with the user's password, and shows the recovery phrase once.
2. **Recovery phrase** — restores an existing wallet from a 12/15/18/21/24-word BIP-39 phrase.
3. **Backup file** — imports a standard encrypted Ethereum keystore JSON, re-encrypting it with a new device password.

Only the checksummed public address is sent to `PUT /api/wallet`. Passwords, recovery phrases, private keys, and encrypted keystores never leave the device.

### Locked and unlocked states

- Signing in does **not** unlock the wallet. A stored wallet starts locked and requires its wallet password.
- While unlocked, the screen shows the address, MATIC balance, Polygon Amoy network details, a Polygonscan link, an encrypted backup action, and a lock action.
- While locked, the public address and balance can still be read, but the signing object is cleared from memory.
- Creating, restoring, or importing a wallet **unlocks** it for the current session.
- The recovery phrase is kept only in React state until the user confirms it was saved. It is never persisted, logged, or sent to the API.

### Backup and recovery

- **Web**: the encrypted backup action downloads a `.json` keystore file.
- **Native**: it opens the system Share sheet with the encrypted JSON.
- A forgotten password can be recovered with the recovery phrase or the encrypted backup plus its original password.
- Restoring a different wallet replaces the encrypted wallet saved for the signed-in account on that device; the UI warns before doing this.

### Storage isolation

Wallet storage keys include the authenticated user ID (`paychain.wallet.keystore.v1.<userId>`). Switching accounts cannot display another account's wallet. The stored payload contains the public address, creation timestamp, and password-encrypted keystore only.

## Web3 Integration

- **ethers.js v6** — wallet generation, BIP-39 recovery, scrypt/AES keystore encryption, RPC reads.
- **`JsonRpcProvider`** against `POLYGON_AMOY.rpcUrl` — never an injected provider.
- **Chain validation** — every balance read verifies `eth_chainId` equals `80002` (`0x13882`).
- **`lib/web3/keystore.ts`** — generation, recovery, encryption, decryption, re-encryption, password validation, safe formatting.
- **`lib/web3/network.ts`** — RPC provider, Amoy chain check, MATIC balance, safe error messages.
- **`lib/web3/wallet-store.ts`** — per-user persistence with integrity checks against the encrypted keystore.
- **`lib/web3/storage.ts`** — `localStorage` on web, Expo SecureStore on native (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
- **`lib/web3/secure-random.ts`** — fail-closed CSPRNG bridge to `expo-crypto` on native; web/Node use Web Crypto.
- **`lib/web3/state.ts`** — reducer that keeps the signer in memory only and exposes a public view without signer/contract objects.
- **`lib/web3/provider.tsx`** — `Web3Provider` and `useWallet()`.

The `useWallet()` hook exposes `status`, `address`, `balance`, `balanceLoading`, `networkVerified`, `error`, `associationError`, `signer`, `contract`, and the actions `createWallet`, `restoreWallet`, `importKeystore`, `unlock`, `lock`, `refreshBalance`, `exportKeystore`, `getSigner`, and `clearError`.

## Structure

```
frontend/
├── app/
│   ├── _layout.tsx          Root layout (Auth provider wraps Web3 provider)
│   ├── payslip/[id].tsx     Saved payroll snapshot / payslip
│   └── (tabs)/
│       ├── _layout.tsx      Tab navigator (Home, Payroll, Account, Wallet)
│       ├── index.tsx        Home screen
│       ├── payroll.tsx      Salary + compliance gate
│       ├── account.tsx      Auth, employees, payroll history
│       └── wallet.tsx       Internal wallet UI
├── lib/
│   ├── api/                 Typed backend client
│   ├── auth/                JWT session + platform-aware token storage
│   └── web3/                Keystore, network, storage, state, provider
├── tests/                   Node test runner coverage for wallet and navigation
└── components/              Shared UI components
```

## Security Model and Limits

- The wallet password is the protection boundary for the encrypted keystore. PayChain cannot reset it and does not store it.
- On web, the encrypted keystore lives in `localStorage`; an XSS flaw on the app's origin could expose that file to offline password guessing. Keep the web app free of third-party scripts.
- Native backups marked this-device-only are not migrated by iOS backups.
- The balance is an RPC read and can fail independently of the wallet state; the UI reports RPC and chain errors without exposing key material.
- The contract's `recordSalary()` function records an entry; it does not transfer MATIC. There is no transaction history, escrow, claim, or withdrawal flow in the frontend.

## Network

- **Polygon Amoy Testnet** (Chain ID: 80002, hex `0x13882`)
- RPC: `https://polygon-amoy-bor-rpc.publicnode.com`
- Explorer: `https://amoy.polygonscan.com`
- Contract address: `EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS`
