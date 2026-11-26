# Expo + Web3 for PayChain

> **Status (2026-11-26):** the app targets **Expo SDK 58** (`expo ~58.0.26`, React Native 0.88.1, React 19.3.0, expo-router ~58.0.32). `npx expo install --check` reports dependencies up to date, and both `npx tsc --noEmit` and `npm run lint` pass. Keep the SDK 58 graph consistent when adding packages (`npx expo install <package>`).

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
npx expo export --platform web  # production web bundle
```

Delete the generated `dist/` folder after export; it is gitignored.

## Backend integration

- `lib/api/config.ts` resolves `EXPO_PUBLIC_API_URL`, defaulting to `http://localhost:5000` (web/iOS) or `http://10.0.2.2:5000` (Android emulator).
- `lib/api/paychain.ts` wraps `compute-salary`, `contributions`, `minimum-wage`, `evaluate-rules`, and `validate-payout`.
- `lib/api/auth.ts` wraps registration, login, employee records, and payroll runs.
- `lib/auth/provider.tsx` holds the JWT session. Tokens live in `localStorage` on web and `expo-secure-store` on native (`lib/auth/storage.ts`).
- `app/(tabs)/payroll.tsx` lets an employer pick a region and area class, compute statutory pay, and run the R1–R8 plus Naive Bayes gate.
- `app/(tabs)/account.tsx` provides sign-in/sign-up, employer employee management, employee-code linking for workers, and payroll-run history.
- `app/payslip/[id].tsx` shows a saved payroll snapshot, including salary, deductions, wage order, and R1–R8 details.
- Copy `.env.example` to `.env.local` when the backend is not on the same machine. Physical devices need the machine's LAN address.
- The payroll screens validate and persist results only; they do not call the contract or move funds.

## Platform Support

Expo supports **iOS, Android, and Web** from a single codebase. Run with `npx expo start --web` for browser, or `--android`/`--ios` for native. Native wallet connection is **not implemented** (the wallet screen tells native users to use web).

## Web3 Stack

- **ethers.js v6** (`^6.17.0`) for wallet/signer/contract interaction (matches contracts project)
- **Platform-aware storage** — `localStorage` on web, `expo-secure-store` on native (imported dynamically to avoid web crashes)
- **Web3Provider** wraps the root layout in `app/_layout.tsx`
- **useWallet()** hook from `@/lib/web3/provider` provides: `address`, `provider`, `signer`, `contract`, `connected`, `connecting`, `error`, `connectWallet()`, `disconnectWallet()`

## Web vs Native Differences

- **Web**: Wallet connection via `window.ethereum` (MetaMask). Storage uses `localStorage`.
- **Native**: Shows message to use web version. Storage uses `expo-secure-store`.
- **Never import `expo-secure-store` at top level** — use dynamic `import()` inside platform checks to avoid web crashes.

## Polygon Amoy Testnet

- Chain ID: `80002` (hex `0x13882`)
- RPC: `https://polygon-amoy-bor-rpc.publicnode.com`
- Explorer: `https://amoy.polygonscan.com`
- Contract address set via `EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS`

## Path Alias

`@/` maps to the project root (`./`), configured in `tsconfig.json`.
