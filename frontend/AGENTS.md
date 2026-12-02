# Expo + Web3 for PayChain

> **Status (2026-12-02):** the app targets **Expo SDK 58** (`expo ~58.1.0`, React Native 0.88.1, React 19.3.0, expo-router ~58.0.33). `npx expo install --check` reports dependencies up to date. `npx tsc --noEmit`, `npm run lint`, `npm test` (31 tests), and web/Android exports pass. `npm audit` reports 0 known vulnerabilities after scoped overrides.

## SDK 58 navigation changes

SDK 58 bundles its own React Navigation exports. Do **not** import `@react-navigation/*` directly; the standalone packages are no longer declared.

- `Tabs` and `BottomTabBarButtonProps` come from `expo-router/js-tabs`.
- `ThemeProvider`, `DarkTheme`, `DefaultTheme`, and `PlatformPressable` come from `expo-router` / `expo-router/react-navigation`.
- `Stack` comes from `expo-router`.

`components/haptic-tab.tsx` and `components/ui/icon-symbol.*.tsx` are the reference implementations for the prop-type differences (processed color values, `OpaqueColorValue`).

## Checks

```bash
npx expo install --check   # dependency alignment
npx tsc --noEmit           # typecheck
npm run lint               # expo lint
npm test                   # Node test runner (tsx), pure wallet/network/navigation tests
npx expo export --platform web
npx expo export --platform android
```

Delete the generated `dist/` folder after exports. Do not use `npm audit fix --force`; keep fixes in the `overrides` block of `package.json` and verify with the checks above.

## Internal wallet (important)

The app no longer uses `window.ethereum`, MetaMask, or any injected browser wallet. Do not reintroduce one.

- `lib/web3/keystore.ts` — `Wallet.createRandom()` / `Wallet.fromPhrase()` / `wallet.encrypt()` / `Wallet.fromEncryptedJson()`. Ethers v6 encrypted JSON keystore (scrypt + AES-128-CTR). Password minimum is 8 characters. Recovery phrases are returned to the UI once and never persisted.
- `lib/web3/wallet-store.ts` — stored payload is `{ version, address, createdAt, keystore }`, keyed by `paychain.wallet.keystore.v1.<userId>`. It validates that the keystore address matches the stored public address.
- `lib/web3/storage.ts` — web uses `localStorage`; native uses `expo-secure-store` with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`. Import SecureStore dynamically (as the file does) to avoid web crashes.
- `lib/web3/state.ts` — reducer with statuses `auth-required`, `loading`, `missing`, `locked`, `unlocked`, `error`. The decrypted signer and contract exist only while unlocked and are never exposed by `publicWalletView()`.
- `lib/web3/provider.tsx` — `Web3Provider`/`useWallet()`. It loads the stored wallet on account change, starts **locked**, verifies Amoy, reads the public MATIC balance via RPC, and syncs only the public address to `PUT /api/wallet`.
- `lib/web3/network.ts` — `JsonRpcProvider` only. `verifyAmoyNetwork()` checks chain ID 80002 before balance reads. All user-facing errors go through `toWalletMessage()`; never surface raw RPC errors or key material.
- `lib/web3/secure-random.ts` — installs a synchronous, fail-closed `crypto.getRandomValues` backed by `expo-crypto` on native. It is called once in `app/_layout.tsx`. Do not replace it with a polyfill that falls back to `Math.random`.

Security invariants:

- Private keys, mnemonics, passwords, and keystores must never be logged, stored in JWT/session storage, or sent to the backend.
- Signing in must not auto-unlock the wallet.
- Creating/restoring/importing may unlock for the current session; locking must clear the signer.
- Wallet storage is namespaced by authenticated user ID so accounts cannot see each other's wallets.
- The Wallet UI is `app/(tabs)/wallet.tsx`: create, recovery phrase, encrypted backup import, lock/unlock, address copy, MATIC balance, network info, backup download/share, and error/loading/empty states. Keep it working in light/dark and on web/iOS/Android.

## Backend integration

- `lib/api/config.ts` resolves `EXPO_PUBLIC_API_URL`, defaulting to `http://localhost:5000` (web/iOS) or `http://10.0.2.2:5000` (Android emulator).
- `lib/api/paychain.ts` wraps `compute-salary`, `contributions`, `minimum-wage`, `evaluate-rules`, and `validate-payout`.
- `lib/api/auth.ts` wraps registration, login, employee records, payroll runs, and `GET`/`PUT /api/wallet`.
- `lib/auth/provider.tsx` holds the JWT session. Tokens live in `localStorage` on web and `expo-secure-store` on native (`lib/auth/storage.ts`).
- `app/_layout.tsx` nests `AuthProvider` outside `Web3Provider` so wallet association can use the JWT.
- `app/(tabs)/payroll.tsx` lets an employer pick a region and area class, compute statutory pay, and run the R1–R8 plus Naive Bayes gate.
- `app/(tabs)/account.tsx` provides sign-in/sign-up, employer employee management, employee-code linking for workers, and payroll-run history.
- `app/payslip/[id].tsx` shows a saved payroll snapshot, including salary, deductions, wage order, and R1–R8 details.
- Copy `.env.example` to `.env.local` when the backend is not on the same machine. Physical devices need the machine's LAN address. If a web build is served from a non-default origin, add it to the backend's `CORS_ORIGINS`.
- The payroll screens validate and persist results only; they do not call the contract or move funds.

## Platform Support

Expo supports **iOS, Android, and Web** from a single codebase. Run with `npx expo start --web` for browser, or `--android`/`--ios` for native. The internal wallet works on all three.

## Web vs Native Differences

- **Web**: encrypted keystore in `localStorage`; backup downloads an encrypted JSON file. The wallet password protects the file against offline guessing.
- **Native**: encrypted keystore in Expo SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`); backup opens the system Share sheet. iOS backups do not migrate the keystore.
- **Never import `expo-secure-store` at top level** — use dynamic `import()` inside platform checks to avoid web crashes.

## Polygon Amoy Testnet

- Chain ID: `80002` (hex `0x13882`)
- RPC: `https://polygon-amoy-bor-rpc.publicnode.com`
- Explorer: `https://amoy.polygonscan.com`
- Contract address set via `EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS`

## Path Alias

`@/` maps to the project root (`./`), configured in `tsconfig.json`.
