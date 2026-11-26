# PayChain Frontend

Expo SDK 58 app for the PayChain salary disbursement platform, targeting Filipino *kasambahay* on **Polygon Amoy testnet**. Supports **iOS, Android, and Web** from a single codebase.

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

Opens in a browser at `http://localhost:8081`. MetaMask extension required for wallet connection.

### Run on Native

```bash
npx expo start --android
npx expo start --ios
```

> Wallet connection is currently web-only (MetaMask). Native apps show a message to use the web version.

### Checks

```bash
npx tsc --noEmit
npm run lint
npx expo export --platform web
```

Delete the generated `dist/` folder after export.

## Environment Variables

Copy `.env.example` to `.env.local`:

```
EXPO_PUBLIC_API_URL=http://localhost:5000
EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS=
```

The API defaults to `http://localhost:5000` on web/iOS and `http://10.0.2.2:5000` on the Android emulator. Physical devices need the development machine's LAN address.

## Screens

| Screen | Purpose |
|--------|---------|
| Home | PayChain overview and status |
| Payroll | Region/area selection, statutory pay computation, R1–R8 + Naive Bayes gate |
| Account | Employer/worker sign-in, employee records, payroll runs, payslip history |
| Payslip | Full saved payroll snapshot for a run, including R1–R8 details |
| Wallet | MetaMask connection (web only) |
| Explore | Starter Expo screen (not PayChain-specific yet) |

The payroll and account screens call the Flask backend. They validate and persist results only; no funds move on-chain.

## Structure

```
frontend/
├── app/
│   ├── _layout.tsx          Root layout (Web3 + Auth providers)
│   ├── payslip/[id].tsx     Saved payroll snapshot / payslip
│   └── (tabs)/
│       ├── _layout.tsx      Tab navigator
│       ├── index.tsx        Home screen
│       ├── payroll.tsx      Salary + compliance gate
│       ├── account.tsx      Auth, employees, payroll history
│       ├── wallet.tsx       Wallet connection screen
│       └── explore.tsx      Starter Expo screen
├── lib/
│   ├── api/                 Typed backend client
│   ├── auth/                JWT session + platform-aware token storage
│   └── web3/                Polygon Amoy config, ABI, wallet provider
└── components/              Shared UI components
```

## Web3 Integration

- **ethers.js v6** — Wallet and contract interaction
- **Platform-aware storage** — `localStorage` on web, `expo-secure-store` on native
- **WalletContext** — React context providing `address`, `provider`, `signer`, `contract`, `connectWallet()`, `disconnectWallet()`, `error`
- **MetaMask events** — Listens for `accountsChanged` and `chainChanged` to auto-disconnect

The `useWallet()` hook provides all wallet state and actions.

## Network

- **Polygon Amoy Testnet** (Chain ID: 80002)
- RPC: `https://polygon-amoy-bor-rpc.publicnode.com`
- Explorer: `https://amoy.polygonscan.com`
