# Hardhat + ethers project

## Project layout

```
contracts/        Solidity source files (*.sol) and unit tests (*.t.sol)
test/             TypeScript integration tests and Solidity unit tests (*.sol)
ignition/         Hardhat Ignition deployment modules
scripts/          Standalone scripts run with `hardhat run`
hardhat.config.ts
```

## PayChain contracts

Salary ledger for Filipino *kasambahay* (domestic workers) on **Polygon Amoy testnet**.

- `PayChain.sol` — Main contract: owner registers employees, deposits MATIC, records salary entries. It does **not** transfer MATIC to employees; there is no claim/withdraw function.
- `MockERC20.sol` — Simple ERC-20 mock for future stablecoin testing.

> **Status (2026-12-02):** `npx hardhat test` passes — 29 tests (14 Solidity, 15 Mocha). Tooling is Hardhat 3.24, Hardhat Ignition 3.1, toolbox 4.0, Mocha 12, ethers 6.17. `npm audit` reports 0 known vulnerabilities after scoped overrides (`adm-zip`, `brace-expansion`, `glob`, `minimatch`, `ws`, `zod`); re-run the test suite after touching them. The contract still records salary entries without moving funds; escrow/RBAC are pending the adviser's network and custody decisions.

## Working in this project

When writing or modifying tests, configuring `hardhat.config.ts`, or interacting with the network from TypeScript, invoke the **`hardhat`** skill. It covers Solidity and TypeScript testing, how to choose between them, `forge-std` cheatcodes, the `network.create()` API, `networkHelpers`, and the compile-then-typecheck workflow. The skill itself points to the matching `hardhat-toolbox-*` skill for toolbox-specific guidance (signers, contract interaction, assertions).

## Dependency policy

- The toolbox 4 packages are declared as explicit `devDependencies` because toolbox 4 exposes them as peer dependencies.
- Keep transitive fixes in the `overrides` block, never `npm audit fix --force`. The `zod` override to 4.6.7 is deliberate and is exercised by `npx hardhat test`; do not loosen it without rerunning both test layers.
- No contract deployment or on-chain transaction is required by the test suite.

## Docs

- Hardhat 3 — https://hardhat.org/llms.txt
- ethers.js — https://docs.ethers.org/v6/
- Polygon Amoy — https://polygon.technology/blog/polygon-amoy-testnet-launch
