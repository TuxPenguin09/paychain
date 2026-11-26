# PayChain

Salary disbursement platform powered by blockchain (iACADEMY thesis). Three independent subprojects — no root build tooling, no CI, no root manifests. Each subproject has its own `package.json`/`node_modules`; work inside the relevant directory.

## Current baseline (verified 2026-11-26)

Do not assume the app is demo-ready. Run the relevant checks before adding features.

- Backend boots; `GET /` and `GET /health` work. Salary, contribution, rule-evaluation, and payout-validation endpoints return 200; all five Naive Bayes models are trained, so scoring endpoints return live predictions. Off-chain accounts, employee records, and payroll-run history use SQLite. 62 backend tests pass.
- `npx hardhat test` passes (29 tests: 14 Solidity, 15 Mocha).
- Frontend typecheck and lint pass on Expo SDK 58. `npx expo export --platform web` bundles successfully.
- The contract **records** salary entries but does **not** transfer MATIC. Do not describe it as an actual disbursement.
- The rule engine uses verified NWPC domestic-worker wage orders for all 17 regions, but it is not a substitute for legal review. Model metrics come from synthetic data only, not thesis evaluation.

## Target

Filipino *kasambahay* (domestic/household workers) — transparent salary disbursement using **Polygon Amoy testnet** (Chain ID 80002).

## Git policy (hard rule)

Do NOT use any Git commands that write or alter repository history: no `commit`, `push`, `pull`/`fetch` with writes, `rebase`, `reset`, `stash`, `tag`, `checkout -b`, or branch operations. Read-only Git commands (e.g. `status`, `log`, `diff`) are allowed. Make file edits only and leave all Git state to the user.

## Web3 stack

| Project | Language | Web3 Library | Purpose |
|---------|----------|-------------|---------|
| `contracts/` | Solidity | forge-std (tests) | PayChain smart contract on Polygon |
| `backend/` | Python | web3.py 7.x | Server-side blockchain interaction |
| `frontend/` | TypeScript | ethers.js v6 | Wallet connection + contract UI |

## backend/ — Flask (Python)

- `app.py` — Flask entry point with blockchain-aware API endpoints.
- `config.py` — Centralized env config (POLYGON_AMOY_RPC_URL, PAYCHAIN_CONTRACT_ADDRESS).
- `services/web3_service.py` — Web3 service: connects to Polygon Amoy, interacts with PayChain contract.
- `services/rule_engine.py` — Verified NWPC domestic-worker wage orders for all 17 regions, statutory contributions (SSS, PhilHealth, Pag-IBIG, withholding tax), deduction caps, the R1–R8 classifier, and `combine_gate()`. Not a substitute for legal review.
- `services/ml_service.py` — Five Naive Bayes classifiers: FraudDetector (GaussianNB), EmployerRiskScorer (GaussianNB), EmployeeRiskScorer (CategoricalNB), ContractClassifier (MultinomialNB), PayrollAnomalyDetector (GaussianNB).
- `models/tables.py` — SQLAlchemy `User`, `EmployerProfile`, `EmployeeProfile`, `PayrollRun`, `AuditLog`. SQLite database via `DATABASE_URL` (default `sqlite:///paychain.db`).
- `routes/auth.py` / `routes/payroll.py` — JWT auth (employer/worker), employer employee records, employee-code linking, and persisted payroll runs. No migrations; `create_app()` calls `db.create_all()`.
- `training/` — Synthetic data generation + model training scripts (including `train_payroll_anomaly.py`). Trained models saved to `services/models/*.joblib`.
- Tests: `.\venv\Scripts\python.exe -m unittest discover -s tests -v` (62 passing).
- `requirements.txt` — Python dependencies (flask, web3, eth-account, pydantic, scikit-learn, pandas, numpy, joblib).
- `venv/` is a Windows-built Python 3.13 venv (untracked, gitignored). It works on this Windows machine; do not assume it works in Linux/WSL.

## contracts/ — Hardhat 3

- Read `contracts/AGENTS.md` first: it points to the local `hardhat` skill (`.agents/skills/`) covering Solidity `.t.sol` unit tests vs TypeScript mocha tests, the compile-then-typecheck workflow, and `network.create()`.
- Commands: `npx hardhat test` (run one layer with `npx hardhat test solidity` or `npx hardhat test mocha`), deploy with `npx hardhat ignition deploy ignition/modules/<name>.ts`.
- This is Hardhat **3**, not v2 — `hardhat.config.ts` uses `defineConfig`/`configVariable`, and Polygon Amoy requires `POLYGON_AMOY_RPC_URL` + `POLYGON_AMOY_PRIVATE_KEY` config variables. Solidity 0.8.28; a `production` build profile (optimizer on) is defined.
- `contracts/PayChain.sol` — Salary ledger contract: employer registers employees, deposits MATIC, records salary entries. It does **not** transfer funds to employees.
- `contracts/MockERC20.sol` — Simple ERC-20 mock for future stablecoin testing.

## frontend/ — Expo SDK 58

- `package.json` targets Expo SDK 58 (`expo ~58.0.26`, React Native 0.88.1, React 19.3.0, expo-router ~58.0.32). `npx expo install --check` reports dependencies up to date.
- Read `frontend/AGENTS.md` before changing navigation or Expo APIs; SDK 58 moved several `@react-navigation` exports into `expo-router`.
- Supports **iOS, Android, and Web** from a single codebase (`npx expo start --web` for browser).
- expo-router file-based routing (`app/`), typed routes and React Compiler experiments enabled in `app.json`. The new architecture is the SDK 58 default; do not add the removed `newArchEnabled`/`edgeToEdgeEnabled` keys.
- `npm run reset-project` wipes/moves the starter layout — do not run it.
- Checks: `npx tsc --noEmit` and `npm run lint` both pass; `npx expo export --platform web` bundles successfully.
- Web3: `ethers ^6.17.0` + `expo-secure-store ~58.0.3`.
- `lib/web3/provider.tsx` — Web3Provider wrapping the app, `useWallet()` hook for wallet state. Uses `localStorage` on web, `expo-secure-store` on native (dynamic import to avoid web crashes).
- `lib/api/` — Backend client (`EXPO_PUBLIC_API_URL`, default `http://localhost:5000`; Android emulator `http://10.0.2.2:5000`).
- `lib/auth/` — JWT session provider; token in `localStorage` on web and `expo-secure-store` on native.
- `app/(tabs)/payroll.tsx` — Region-aware salary computation and R1–R8 + Naive Bayes payout gate. Validation only; no contract calls.
- `app/(tabs)/account.tsx` — Employer/worker accounts, employer employee records, payroll-run history, and employee-code linking.
- `app/payslip/[id].tsx` — Saved payroll snapshot with salary, deductions, wage order, and R1–R8 details.
- `app/(tabs)/wallet.tsx` — Wallet connection screen (platform-aware: MetaMask on web, message on native).
- Contract address via `EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS` env var.
