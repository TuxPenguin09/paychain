# Expo + Web3 for PayChain

> **Status warning (2026-11-26):** `package.json` declares `expo ~57.0.14` while the Expo subpackages are SDK 54-era (`expo-router ~6`, `expo-constants ~18`, etc.). `npx expo install --check` reports 23 mismatches. `ethers` and `expo-secure-store` are imported but not installed, so `npx tsc --noEmit` fails. Decide on one SDK and make the dependency graph consistent before adding features.

Read the Expo docs for the SDK you standardize on. The v54 docs are **not** authoritative while the project declares Expo 57.

## Platform Support

Expo supports **iOS, Android, and Web** from a single codebase. Run with `npx expo start --web` for browser, or `--android`/`--ios` for native. Native wallet connection is **not implemented** (the wallet screen tells native users to use web).

## Web3 Stack

- **ethers.js v6** for wallet/signer/contract interaction (matches contracts project)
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
