# PayChain

Salary disbursement platform powered by blockchain (iACADEMY thesis). Three independent subprojects — no root build tooling, no CI, no root manifests. Each subproject has its own `package.json`/`node_modules`; work inside the relevant directory.

## Current baseline (verified 2026-12-20)

Do not assume the app is demo-ready. The facts below reflect checks executed on 2026-12-20; see `docs/progress/CURRENT_STATUS.md` for commands, results, limitations, and discrepancies from the earlier 2026-12-02 claims. Run the relevant checks before adding features.

- Backend: 71 tests pass; `pip-audit -r requirements.txt` reports no known vulnerabilities. Salary, contribution, rule-evaluation, and payout-validation endpoints work; all five Naive Bayes models are trained locally on synthetic data only, so scoring endpoints return live predictions when `.joblib` artifacts exist. Off-chain accounts, employee records, payroll-run history, and public wallet associations use SQLite. Payroll runs stop at `APPROVED_PENDING_RELEASE` with `release.executed = false`. No approved thesis materials exist in the repository; `docs/thesis/README.md` is only a placeholder. The available thesis draft (private local materials) has Chapters I–II only and conflicts in places with the team's 2026-12-20 scope proposals (R18).
- Contracts: `npx hardhat test` passes (29 tests: 14 Solidity, 15 Mocha). `npm audit --omit=dev` is clean, but full `npm audit` reports 6 moderate advisories in tooling dependencies (`glob` via typechain/Hardhat with no fix available, and `semver`); the historical 2026-12-02 clean-audit claim was not reproduced.
- Frontend: typecheck, lint, and 31 Node tests pass on Expo SDK 58; web export succeeds with an `@noble/hashes/crypto.js` package-exports warning. `npx expo install --check` exits 1 with 7 expected package updates; `npx expo-doctor` passes 18/20 checks (fails on multiple lock files `package-lock.json`/`bun.lock` and version mismatches). Full `npm audit` (including `--omit=dev`) reports 1 moderate advisory (`semver`). Android/iOS exports and native runtime were not re-verified on 2026-12-20.
- The wallet is internal and self-custodial on web/iOS/Android (ethers v6 encrypted keystore). It does not use MetaMask or an injected provider. Only the public address is stored by the backend.
- The contract **records** salary entries but does **not** transfer MATIC; there is no escrow, claim, or withdrawal path. Do not describe it as an actual disbursement.
- The rule engine uses verified NWPC domestic-worker wage orders for all 17 regions, but it is not a substitute for legal review. Model metrics come from synthetic data only, not thesis evaluation.
- Milestone M3 (Escrow Vertical Slice + RBAC) is `BLOCKED` pending written adviser confirmation of the team's 2026-12-20 proposals for D1–D7 in `docs/progress/DECISIONS.md`; see `docs/progress/ADVISER_DECISION_MEMO.md` and `docs/progress/MILESTONE_3_READINESS.md`. The team proposes a ledger-only scope (no escrow/asset transfers) with employer/worker/limited-admin roles and worker receipt acknowledgement; the available thesis draft (Chapters I–II only) conflicts in places and must be reconciled (R18). Team target completion: 2027-04-03 (earlier tracking referenced March 2027; confirm).
- GitHub Dependabot/code-scanning/secret-scanning alerts could not be read from this environment (no `gh`, no token, unauthenticated API returns 401). Do not claim those categories were verified.

## Target

Filipino *kasambahay* (domestic/household workers) — transparent salary disbursement records, with the repository currently targeting **Polygon Amoy testnet** (Chain ID 80002). Team proposals (2026-12-20, pending written adviser confirmation) are to retain Amoy, use a worker self-custodial wallet and Expo Web portal, keep ledger-only payroll records with salary paid separately, and limit roles to employer/worker/limited admin. These proposals are not approved decisions; see `docs/progress/DECISIONS.md`.

## Git policy (hard rule)

Do NOT use any Git commands that write or alter repository history: no `commit`, `push`, `pull`/`fetch` with writes, `rebase`, `reset`, `stash`, `tag`, `checkout -b`, or branch operations. Read-only Git commands (e.g. `status`, `log`, `diff`) are allowed. Make file edits only and leave all Git state to the user.

## Web3 stack

| Project | Language | Web3 Library | Purpose |
|---------|----------|-------------|---------|
| `contracts/` | Solidity | forge-std (tests) | PayChain smart contract on Polygon |
| `backend/` | Python | web3.py 7.x | Server-side blockchain interaction |
| `frontend/` | TypeScript | ethers.js v6 | Internal encrypted wallet + RPC reads |

## backend/ — Flask (Python)

- `app.py` — Flask entry point with blockchain-aware API endpoints.
- `config.py` — Centralized env config (POLYGON_AMOY_RPC_URL, PAYCHAIN_CONTRACT_ADDRESS).
- `services/web3_service.py` — Web3 service: connects to Polygon Amoy, interacts with PayChain contract.
- `services/rule_engine.py` — Verified NWPC domestic-worker wage orders for all 17 regions, statutory contributions (SSS, PhilHealth, Pag-IBIG, withholding tax), deduction caps, the R1–R8 classifier, and `combine_gate()`. Not a substitute for legal review.
- `services/ml_service.py` — Five Naive Bayes classifiers: FraudDetector (GaussianNB), EmployerRiskScorer (GaussianNB), EmployeeRiskScorer (CategoricalNB), ContractClassifier (MultinomialNB), PayrollAnomalyDetector (GaussianNB).
- `models/tables.py` — SQLAlchemy `User`, `EmployerProfile`, `EmployeeProfile`, `PayrollRun`, `WalletAssociation`, `AuditLog`. SQLite database via `DATABASE_URL` (default `sqlite:///paychain.db`).
- `routes/auth.py` / `routes/payroll.py` — JWT auth (employer/worker), employer employee records, employee-code linking, and persisted payroll runs. No migrations; `create_app()` calls `db.create_all()`.
- `routes/wallet.py` / `services/wallet.py` — authenticated `GET`/`PUT /api/wallet` for a checksummed public address; unique per user and per address; no key material accepted.
- `training/` — Synthetic data generation + model training scripts (including `train_payroll_anomaly.py`). Trained models saved to `services/models/*.joblib`.
- Tests: `.\venv\Scripts\python.exe -m unittest discover -s tests -v` (71 passing). Dependency audit: `.\venv\Scripts\python.exe -m pip_audit -r requirements.txt`.
- `requirements.txt` — Python dependencies (flask, web3, eth-account, pydantic, scikit-learn, pandas, numpy, joblib).
- `venv/` is a Windows-built Python 3.13 venv (untracked, gitignored). It works on this Windows machine; do not assume it works in Linux/WSL.

## contracts/ — Hardhat 3

- Read `contracts/AGENTS.md` first: it points to the local `hardhat` skill (`.agents/skills/`) covering Solidity `.t.sol` unit tests vs TypeScript mocha tests, the compile-then-typecheck workflow, and `network.create()`.
- Commands: `npx hardhat test` (run one layer with `npx hardhat test solidity` or `npx hardhat test mocha`), deploy with `npx hardhat ignition deploy ignition/modules/<name>.ts`.
- This is Hardhat **3**, not v2 — `hardhat.config.ts` uses `defineConfig`/`configVariable`, and Polygon Amoy requires `POLYGON_AMOY_RPC_URL` + `POLYGON_AMOY_PRIVATE_KEY` config variables. Solidity 0.8.28; a `production` build profile (optimizer on) is defined.
- Tooling: Hardhat 3.24, Hardhat Ignition 3.1, toolbox 4.0, Mocha 12, ethers 6.17. Toolbox 4 peers are explicit devDependencies; transitive fixes live in `overrides` (never `npm audit fix --force`).
- `contracts/contracts/PayChain.sol` — Owner-controlled salary ledger contract: owner can register employees (event only), deposit MATIC, and record salary entries. It does **not** transfer funds to employees; no escrow, claim, or withdrawal path exists.
- `contracts/contracts/MockERC20.sol` — Simple ERC-20 mock for future stablecoin testing.

## frontend/ — Expo SDK 58

- `package.json` targets Expo SDK 58 (`expo ~58.1.0`, React Native 0.88.1, React 19.3.0, expo-router ~58.0.33). As of 2026-12-20 `npx expo install --check` exits 1 with 7 expected package updates (see `docs/progress/CURRENT_STATUS.md`); dependency drift is open under R09/M5-T06.
- Read `frontend/AGENTS.md` before changing navigation or Expo APIs; SDK 58 moved several `@react-navigation` exports into `expo-router`.
- Supports **iOS, Android, and Web** from a single codebase (`npx expo start --web` for browser).
- expo-router file-based routing (`app/`), typed routes and React Compiler experiments enabled in `app.json`. The new architecture is the SDK 58 default; do not add the removed `newArchEnabled`/`edgeToEdgeEnabled` keys.
- `npm run reset-project` wipes/moves the starter layout — do not run it.
- Checks: `npx tsc --noEmit`, `npm run lint`, and `npm test` (31 Node tests) pass. Web export succeeds with an `@noble/hashes/crypto.js` warning; Android/native export was not re-verified on 2026-12-20. Full `npm audit` reports 1 moderate advisory (`semver`), not clean as previously claimed.
- Web3: `ethers ^6.17.0`, `expo-secure-store`, `expo-crypto` (native CSPRNG), and `expo-clipboard` (address/phrase copy).
- `lib/web3/` — Internal wallet: `keystore.ts` (ethers encrypted JSON), `network.ts` (RPC + chain 80002 check), `wallet-store.ts` (per-user persistence), `storage.ts` (`localStorage`/SecureStore), `state.ts` (signer only in memory), `provider.tsx` (`Web3Provider`/`useWallet()`), `secure-random.ts` (expo-crypto CSPRNG bridge).
- Wallet security invariants: no private key/mnemonic/password/keystore logging or backend transfer; login never auto-unlocks; storage is namespaced by authenticated user ID; lock clears the signer.
- `lib/api/` — Backend client (`EXPO_PUBLIC_API_URL`, default `http://localhost:5000`; Android emulator `http://10.0.2.2:5000`). `GET`/`PUT /api/wallet` sends only the public address.
- `lib/auth/` — JWT session provider; token in `localStorage` on web and `expo-secure-store` on native.
- `app/(tabs)/payroll.tsx` — Region-aware salary computation and R1–R8 + Naive Bayes payout gate. Validation only; no contract calls.
- `app/(tabs)/account.tsx` — Employer/worker accounts, employer employee records, payroll-run history, and employee-code linking.
- `app/payslip/[id].tsx` — Saved payroll snapshot with salary, deductions, wage order, and R1–R8 details.
- `app/(tabs)/wallet.tsx` — Internal wallet create/recover/import, locked/unlocked states, address copy, MATIC balance, Polygon Amoy details, encrypted backup, lock. Works on web/iOS/Android.
- The starter Explore tab and its unused sample components/assets were removed; the app has four tabs (Home, Payroll, Account, Wallet).
- Contract address via `EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS` env var.

## Progress Tracking — Mandatory

The evidence-based progress tracker in `docs/progress/` is the current source of truth for verified status, evidence, open decisions, and remaining work. The baseline above reflects checks performed on 2026-12-20; verify against `docs/progress/CURRENT_STATUS.md` and rerun relevant checks before relying on it. `docs/thesis/` is currently a placeholder; no approved thesis materials are present.

Every future OpenCode session must:

1. Read `docs/progress/README.md` and `docs/progress/CURRENT_STATUS.md` when beginning a development task.
2. Read the relevant sections of `docs/progress/ROADMAP.md` (milestones M0–M5 and task IDs), `docs/progress/DECISIONS.md` (open decisions), and `docs/progress/risks-and-blockers.md` before implementation.
3. Identify the associated milestone and task IDs in `docs/progress/ROADMAP.md`; check `docs/progress/ADVISER_DECISION_MEMO.md` for pending decisions and `docs/progress/MILESTONE_3_READINESS.md` before any escrow/RBAC/chain-write work.
4. Avoid duplicating existing work; do not implement architecture-dependent work while M3 is `BLOCKED` pending D1–D7.
5. Verify current behavior and rerun relevant checks before relying on historical claims.
6. Update the relevant progress documents (`CURRENT_STATUS.md`, `ROADMAP.md`, `CHANGELOG.md`, `risks-and-blockers.md`, and `DECISIONS.md`/`MILESTONE_3_READINESS.md` when decisions or readiness change) whenever meaningful implementation or validation work is completed.
7. Update milestone status only when the corresponding acceptance criteria are satisfied and supported by evidence.
8. Record actual test commands/results, validation evidence, and what was not verified.
9. Record new blockers, limitations, and risks in `docs/progress/risks-and-blockers.md`.
10. Keep the overall progress dashboard (`docs/progress/README.md`) synchronized.
11. Clearly distinguish implemented, verified, pending, blocked, and unverified functionality; use only the status labels defined in `docs/progress/README.md`.
12. Never invent project progress or mark unverified work as complete; never cite private local notes or secrets in tracked documentation.

### Important behavior

A future session working exclusively on the frontend should not need to update unrelated backend documentation unless the change affects backend functionality or integration.

Similarly, a documentation-only task should not automatically mark development milestones complete.

If a task does not contribute to any existing milestone, determine whether it belongs under an existing milestone or whether a new proposed milestone is necessary.

Do not silently expand the thesis scope.

All existing Git restrictions above remain in force: do not modify repository history or branch state; leave Git operations to the user.
