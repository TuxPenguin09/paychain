# Current Status

- **Last verified:** 2026-12-24 (backend focused/full tests and local web smoke checks)
- **Repository:** `D:\school\paychain` (read-only inspection; branch `main` at `8b45f1b31c9ff6203acfee5b47e7d2dd23d64e5e`)
- **Overall status:** `IN_PROGRESS`
- **M3 status:** `BLOCKED` — see [MILESTONE_3_READINESS.md](./MILESTONE_3_READINESS.md)
- **Adviser decisions:** Team proposals for D1–D7 recorded 2026-12-20; awaiting written adviser confirmation. See [DECISIONS.md](./DECISIONS.md) and [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md).

This document records what is actually implemented and what was freshly verified on 2026-12-20. Historical 2026-12-02 claims in the repository are treated as historical context.

## Repository State at Inspection

Pre-existing working-tree items observed (preserved; not modified by this documentation pass):

- Modified: `AGENTS.md` (prior progress-tracking section; this pass updated it), `.gitignore` (prior added `docs/progress/*` line; removed in this pass so progress docs can be tracked), `contracts/package-lock.json`, `frontend/package-lock.json`.
- Untracked: `CLAUDE.md`, `frontend/bun.lock`.
- No application source files were changed by this pass; no Git history/branch operations were performed.

Local, gitignored artifacts observed:

- `backend/.env` exists and is empty.
- `backend/instance/paychain.db` exists locally.
- `backend/services/models/` contains six `.joblib` files (`fraud_detector`, `employer_risk_scorer`, `employee_risk_scorer`, `region_encoder`, `contract_classifier`, `payroll_anomaly`). Model files are gitignored; a fresh clone must run training scripts or otherwise provide them.
- No contract deployment directory/record or configured contract address was found.

## Verification Commands and Results (2026-12-20)

| Area | Command executed | Actual result |
|---|---|---|
| Backend tests | `.\venv\Scripts\python.exe -m unittest discover -s tests -v` (in `backend/`) | **71 tests passed, exit 0** (rule engine, API helpers/models, auth/payroll/wallet APIs) |
| Backend audit | `.\venv\Scripts\python.exe -m pip_audit -r requirements.txt` (in `backend/`) | **No known vulnerabilities found, exit 0** |
| Contracts tests | `npx hardhat test` (in `contracts/`) | **29 passing (14 Solidity, 15 Mocha), exit 0** |
| Contracts compile/typecheck | `npx hardhat build; npx tsc --noEmit` (in `contracts/`) | No contracts to compile; TypeScript check completed without errors (exit 0) |
| Contracts production audit | `npm audit --omit=dev` (in `contracts/`) | 0 vulnerabilities |
| Contracts full audit | `npm audit` (in `contracts/`) | **6 moderate vulnerabilities, exit 1** (`glob <=14.0.5` via `typechain`/Hardhat tooling with no fix available; `semver 7.0.0–7.8.5` with a fix available) |
| Frontend typecheck | `npx tsc --noEmit` (in `frontend/`) | **exit 0** |
| Frontend lint | `npm run lint` (in `frontend/`) | **exit 0** |
| Frontend tests | `npm test` (in `frontend/`) | **31 tests passed, 0 failed, exit 0** |
| Frontend Expo check | `npx expo install --check` (in `frontend/`) | **exit 1 — 7 packages flagged** (see list below) |
| Frontend Expo doctor | `npx expo-doctor` (in `frontend/`) | **18/20 checks passed, 2 failed:** multiple lock files (`package-lock.json`, `bun.lock`) and package version mismatches |
| Frontend production audit | `npm audit --omit=dev` (in `frontend/`) | **1 moderate vulnerability, exit 1** (`semver` paths) |
| Frontend full audit | `npm audit` (in `frontend/`) | **1 moderate vulnerability, exit 1** (`semver` paths across runtime/dev dependency trees) |
| Frontend web export | `npx expo export --platform web` (in `frontend/`) | **exit 0**; exported `dist/` with 12 web bundles/static routes. Warning: `@noble/hashes/crypto.js` subpath is not listed in `exports`, falling back to file-based resolution. `dist/` was deleted after verification. |
| ML synthetic sanity check | Loaded `payroll_anomaly.joblib`; 80/20 stratified split of 4,000 generated synthetic samples (800 anomalies) | accuracy `0.9575`, precision `0.9701`, recall `0.8125`, F1 `0.8844` — **synthetic sanity check only, not thesis evaluation** |

`npx expo install --check` expected versions:

- `expo@58.1.0` → `~58.1.4`
- `expo-router@58.0.33` → `~58.1.1`
- `expo-secure-store@58.0.3` → `~58.0.4`
- `expo-status-bar@58.0.5` → `~58.0.6`
- `react-native@0.88.1` → `0.88.2`
- `react-native-screens@4.30.1` → `~4.31.0`
- `react-native-worklets@0.13.0` → `0.13.3`

### Not Re-executed / Unverified

- Live Flask server process/network boot (the Flask test client exercised the app factory and `/health`); live CORS/browser interaction.
- Android and iOS `expo export`; native runtime/emulator/physical-device testing. Only the web export was re-run on 2026-12-20.
- Live Polygon Amoy RPC connectivity, contract deployment, or any on-chain transaction.
- GitHub Dependabot/code-scanning/secret-scanning alert status (access unavailable in this environment).
- Frontend visual, accessibility, and penetration testing; independent security audit; coverage measurement; UAT; gas/latency benchmarking.

## Backend

### Implemented and Verified

- Flask app factory (`backend/app.py`) registers `ml`, `auth`, `payroll`, and `wallet` blueprints; exposes `GET /`, `GET /health`, and `GET /api/contract/info`; sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`; configures CORS from `CORS_ORIGINS`.
- SQLite through Flask-SQLAlchemy with `User`, `EmployerProfile`, `EmployeeProfile`, `PayrollRun`, `WalletAssociation`, and `AuditLog` (`backend/models/tables.py`). `create_app()` calls `db.create_all()`; no migrations exist.
- JWT auth via Flask-JWT-Extended (`backend/routes/auth.py`): employer/worker public registration, login, `/me`, worker employee-code linking, role checks. `admin`, `dole`, and `barangay` roles are reserved for read-only access but have no provisioning flow and cannot self-register.
- Employer employee records and persisted payroll runs (`backend/routes/payroll.py`): 8-hex uppercase employee codes; role/ownership-filtered employee and payroll reads; server-side salary computation; R1–R8 and Naive Bayes gate; immutable snapshot persisted; PASS → `APPROVED_PENDING_RELEASE`, `release.executed = false`. Attendance is generated from period settings with zero overtime; worker attendance confirmation and dual confirmation are not implemented.
- Rule engine (`backend/services/rule_engine.py`): NWPC domestic-worker wage orders for all 17 regions (verified data as of 2026-11-26, including late-2026 orders for IV-A, VI, VII, XII), SSS/PhilHealth/Pag-IBIG/withholding-tax calculations, 20% cap on authorized non-statutory deductions, 13th-month calculation, informational SIL calculation, R1–R8 classifier, and `combine_gate()`. Explicitly not a substitute for legal review.
- Wallet association (`backend/routes/wallet.py`, `backend/services/wallet.py`): authenticated `GET`/`PUT /api/wallet`; checksummed public address only; unique per user and per address; rejects key material; audit-logged.
- Five Naive Bayes models in `backend/services/ml_service.py` (fraud, employer risk, employee risk, contract classifier, payroll anomaly), trained by scripts under `backend/training/` on synthetic data only. Six `.joblib` files are present locally and load at runtime; scoring endpoints return live predictions when artifacts exist.
- Blockchain service (`backend/services/web3_service.py`) is read-only: block number, native balance, contract owner, `totalDeposited`, `salaryRecords`, and `employeeBalances`. The ABI now includes the public mapping getter; focused tests were added but could not be executed in this environment. No transaction signing or write path exists.
- Backend tests: 74 passing with 17 subtests using an isolated Python 3.11.15 venv built from `requirements.txt`; focused Web3 tests 3/3 pass. Six warnings: five scikit-learn artifact-version warnings (artifacts trained with 1.9.0; verification env resolved 1.9.1) and one websockets deprecation. Existing project venv could not start because its configured Store Python executable is a zero-byte WindowsApps alias.

### Gaps and Limitations

- No on-chain write integration, signing/custody implementation, transaction hash/receipt persistence, or fund release.
- No database migrations; schema management relies on `create_all()` and local resets.
- Development fallback JWT secret in `backend/config.py`; no fail-fast production secret check. No password reset, email verification, or account lockout.
- Employee names, wallet addresses, payroll snapshots, and audit data are stored unencrypted in SQLite; RA 10173/privacy review and at-rest hardening are outstanding.
- `admin`, `dole`, and `barangay` roles exist in code/read-only route checks but cannot be provisioned; no admin/DOLE/Barangay onboarding or role-management API.
- Attendance is synthetic/auto-generated; no worker attendance capture or dual-confirmation workflow.
- Backend tests do not exercise every ML scoring route (`score-transaction`, `employer-risk`, `employee-risk`, `contract-safety`) or `/api/contract/info` configuration/error paths.
- Backend verification follow-up (2026-12-24): `employeeBalances(address) -> uint256` matches the Solidity public mapping getter. Focused `python -m pytest tests/test_web3_service.py -q`: 3 passed; `python -m pytest tests -q`: 74 passed, 17 subtests. Both used an isolated Python 3.11.15 venv populated from existing requirements plus pytest; project manifests and venv were not modified. Tests patch the module connectivity probe so they do not rely on live Amoy RPC.
- Local runtime smoke (2026-12-24): Flask started under the temporary venv; `/health` returned HTTP 200 with `blockchain_connected:false`. Expo web bundled and served HTTP 200 at localhost:8081; backend CORS preflight accepted `http://localhost:8081`. No authenticated/payroll journey was exercised. Both launched services were stopped and their ports closed.
- Model metrics come from synthetic data only and are not thesis evaluation results.

## Smart Contracts

### Implemented and Verified

- `contracts/contracts/PayChain.sol` (Solidity `^0.8.28`) is an owner-controlled salary **ledger**:
  - `owner`, `totalDeposited`, `nonce`, `nextSalaryId`; mappings `employeeBalances`, `salaryRecords`, `salaryClaimed`.
  - `registerEmployee(address,string)` is `onlyOwner`, rejects zero address, and only emits `EmployeeRegistered` (no stored registry).
  - `deposit()` is payable `onlyOwner`, rejects zero value, increments `totalDeposited`, emits `SalaryDeposited`.
  - `recordSalary(address,uint256)` is `onlyOwner`, validates non-zero address/amount and accounting balance, decrements `totalDeposited`, stores `SalaryRecord` with `disbursed: false`, and emits `SalaryDisbursed` — **without transferring any MATIC**.
  - `transferOwner(address)` transfers ownership; `receive()` accepts direct MATIC from any sender and increments `totalDeposited`.
- No escrow, claim, withdraw, transfer, or ERC-20 payout function exists. Deposited MATIC has no exit path through the contract.
- `nonce`, `employeeBalances`, and `salaryClaimed` are unused by contract logic. `SalaryRecord.disbursed` is always stored as `false` while the event is named `SalaryDisbursed`.
- `contracts/contracts/MockERC20.sol` is a test mock for possible future stablecoin work; it is not integrated.
- Hardhat 3 configuration uses Solidity 0.8.28, a `production` optimizer profile, simulated networks, and `polygonAmoy` via `configVariable` for RPC/private key. Ignition module `PayChainModule` deploys `PayChain`.
- `npx hardhat test`: 29 passing (14 Solidity, 15 Mocha). No deployment record/address or live-network transaction evidence exists.

### Gaps and Limitations

- No actual salary disbursement/transfer, claim/withdraw, escrow, or per-employer accounting.
- No on-chain RBAC beyond `onlyOwner`; event-only employee registration.
- Misleading/unwired semantics and potential locked funds if MATIC is deposited.
- No independent security audit/static-analysis report. Current contract makes no external value transfers, but adding escrow transfers changes the threat model (reentrancy, access control, accounting invariants).
- `npm audit` currently reports 6 moderate vulnerabilities in tooling dependencies (`npm audit --omit=dev` is clean); historical clean-audit claim is not reproduced.
- No Polygon Amoy deployment or configured address; public-network deployment requires explicit approval and credentials.

## Frontend

### Implemented and Verified

- Expo SDK 58 application (`frontend/package.json`: `expo ~58.1.0`, React Native 0.88.1, React 19.3.0, `expo-router ~58.0.33`, `ethers ^6.17.0`) with file-based routing under `frontend/app/`.
- Four tabs: Home (`index.tsx`), Payroll (`payroll.tsx`), Account (`account.tsx`), Wallet (`wallet.tsx`), plus saved payslip route `app/payslip/[id].tsx` and a modal route.
- Payroll screen computes region-aware salary and runs the R1–R8 + Naive Bayes gate through `lib/api/paychain.ts`; validation only, no contract calls.
- Account screen supports employer/worker sign-up/login, employer employee management, worker employee-code linking, payroll-run history, and navigation to payslips through `lib/api/auth.ts` and `lib/auth/provider.tsx`. JWT is persisted in `localStorage` on web and `expo-secure-store` on native.
- Internal self-custodial wallet on web/iOS/Android: ethers v6 encrypted JSON keystore, per-user storage namespace, password-protected keystore in web `localStorage` / native SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), one-time recovery phrase, encrypted backup export, lock/unlock, address copy, MATIC balance reads, Polygon Amoy chain-ID verification via RPC, native CSPRNG bridge, signer only in memory while unlocked. Login does not auto-unlock; lock/sign-out/account-switch clears signer state; no MetaMask/injected provider is used.
- Backend API URL via `EXPO_PUBLIC_API_URL` (default `http://localhost:5000`; Android emulator `http://10.0.2.2:5000`); contract address via `EXPO_PUBLIC_PAYCHAIN_CONTRACT_ADDRESS` (empty/unconfigured locally).
- `lib/web3/contracts.ts` contains ABI entries for `registerEmployee` and `recordSalary`, but no screen currently calls contract methods.
- Checks on 2026-12-20: typecheck exit 0, lint exit 0, 31 Node tests pass, web export exit 0 (with `@noble/hashes` warning), `expo-doctor` 18/20.

### Gaps and Limitations

- **Stale Home-screen copy:** `frontend/app/(tabs)/index.tsx` still says "Connect wallet" / "MetaMask on web; native wallet support is pending" and "Backend tests cover 62 cases." This contradicts the internal wallet on all platforms and the 71-test backend suite.
- **Dependency drift:** `npx expo install --check` exits 1 with seven package updates expected; `npx expo-doctor` fails the version-mismatch check and the multiple-lock-file check (`package-lock.json` and untracked `bun.lock`).
- **Audit drift:** `npm audit` reports 1 moderate `semver` advisory (also present with `--omit=dev`); historical clean-audit claim is not reproduced.
- Web export emits an `@noble/hashes/crypto.js` package-exports warning and falls back to file-based resolution; build succeeds but the warning should be reviewed before release.
- No UI/component/E2E tests; 31 tests cover pure Node wallet/network/state/storage/navigation modules. No Android/iOS export or native runtime validation in this pass; no accessibility audit or confirmed accessibility requirements.
- No contract write UI (deposit/record/release/claim) and no release/claim flow.
- JWT in web `localStorage` is exposed to XSS risk; no password reset/account lockout flow in app or backend.

## Integration and End-to-End State

- **Frontend ↔ backend (off-chain):** implemented via REST clients (`lib/api/`) and JWT auth. Backend tests verify registration/login, employee creation/linking, payroll-run creation, and role-filtered reads. No full browser/device-to-backend automated E2E test exists.
- **Backend ↔ blockchain:** read-only `Web3Service` only; no signing/write path or receipt handling. Contract address is empty unless configured; local `.env` is empty. The getter ABI matches Solidity and mocked regression tests pass. Live Amoy connectivity and deployed-contract behavior remain unverified.
- **Frontend ↔ blockchain:** internal wallet verifies Amoy chain ID and reads MATIC balance; no frontend code calls contract write methods. No transaction signing flow for payroll/deposits/release exists.
- **Payroll approval/release:** backend persists validation result and status `APPROVED_PENDING_RELEASE` with `release.executed = false`; frontend can display saved payslip snapshot. No release action, chain transaction, receipt, or claim flow exists.
- **Data consistency/lifecycle:** wallet association is stored separately from payroll runs and is not referenced by release/claim authorization. No idempotency keys, retry logic, transaction projection, reconciliation, or chain-to-DB status sync exists.
- **End-to-end evidence:** no automated test spans UI/API/database/contract, and no deployment evidence exists.

## Thesis / Academic Materials

- `docs/thesis/README.md` exists only as placeholder guidance with an unchecked checklist. No approved proposal, chapters, requirements, methodology, evaluation instruments, ethics/privacy approvals, architecture diagram set, or defense materials are present in the repository.
- **Draft review (2026-12-20):** The available thesis draft (private local materials) contains **Chapters I–II only (53 pages)**. It describes a permissioned Layer-2/consortium network, smart-contract escrow with fund lock-and-release, direct salary transfers, DOLE/Barangay roles, multi-signature dispute resolution, dual-confirmation attendance, automatic account creation for unbanked workers, and evaluation with 5–10 NCR employer-worker pairs, baseline/post-test 5-point Likert questionnaires, real participant held-out data, and funding/locking/release gas/latency benchmarking. It also states R1 NCR minimum wage as ₱6,500, while the rule engine uses ₱7,800 (NCR-DW-06 as of 2026-11-26), and uses simplified R3/R4 wording.
- These thesis statements conflict with the 2026-12-20 team proposals (Polygon Amoy testnet, self-custodial wallet, Expo Web, ledger-only records with salary paid separately, employer/worker/limited admin roles, no escrow/asset transfers). The conflicts must be resolved with the adviser; see [DECISIONS.md](./DECISIONS.md), [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md), and R18.
- The team states the target completion date is **April 3, 2027** (earlier tracking referenced March 2027; confirm with adviser).
- The repository cannot currently demonstrate actual fund disbursement, UAT, benchmarking, or thesis evaluation results.

## Security and Technical Debt Register

| Item | Evidence | Status / Risk |
|---|---|---|
| Unencrypted PII/payroll snapshots | Employee names, wallet addresses, payroll snapshots, and audit records stored unencrypted in SQLite; no RA 10173 review | `OPEN` — R08 |
| JWT in web `localStorage` | `frontend/lib/auth/storage.ts` uses `window.localStorage` on web; XSS would expose session tokens | `OPEN` — R13 |
| No database migrations | `create_app()` uses `db.create_all()` only | `OPEN` — R08 |
| No password reset / email verification / lockout | No routes or UI found for these flows | `OPEN` — R17 |
| Vulnerable npm dependencies | Contracts: 6 moderate (`glob`/`typechain`, `semver`); frontend: 1 moderate (`semver`) | `OPEN/MITIGATING` — R09 |
| Incomplete admin role provisioning | `admin`, `dole`, `barangay` roles reserved/read-only but cannot be created through API | `OPEN` — R17 |
| Missing dual-confirmation attendance | Payroll route auto-generates attendance from period settings; no worker confirmation | `OPEN` — R12 |
| No on-chain salary release | `recordSalary` stores entry with `disbursed=false`, emits `SalaryDisbursed`, sends no MATIC; payroll status ends `APPROVED_PENDING_RELEASE` | `OPEN` — R01/R11 |
| No deployment/configured address | No deployment record; `PAYCHAIN_CONTRACT_ADDRESS` defaults to empty; local `.env` empty | `OPEN` — R14 |
| Development JWT fallback secret | Hardcoded fallback in `backend/config.py`; no production fail-fast guard | `OPEN` — R07 |
| Backend ABI omission | Getter added and focused backend tests pass; deployed contract unavailable | `RESOLVED` — R06 |
| Stale UI/documentation claims | Home copy says MetaMask/native pending and 62 tests; root README/subproject docs retain 2026-12-02 audit/Expo claims | `OPEN` — R16 |
| Web export warning | `@noble/hashes/crypto.js` exports subpath fallback warning during web export | `OPEN` — review with R09/R15 |
| No approved thesis materials / evaluation | `docs/thesis/README.md` placeholder only; draft Ch I–II reviewed; no approved scope/instruments/ethics approvals; proposed scope conflicts with draft (R18) | `OPEN` — R03/R04/R05/R18 |

## Discrepancies vs Historical 2026-12-02 Baseline

- **Reproduced:** 71 backend tests and clean `pip-audit`; 29 contract tests; 31 frontend Node tests; frontend typecheck/lint; web export now re-verified (with warning).
- **Not reproduced:** historical claims that contracts and frontend `npm audit` report 0 vulnerabilities (current: 6 moderate in contracts, 1 moderate in frontend); historical claim that `npx expo install --check` reports dependencies up to date (current: exit 1, seven mismatches); `npx expo-doctor` 18/20 with multiple lock files and version mismatches.
- **Not re-verified:** Android export/native runtime; live Amoy deployment/RPC; GitHub security alert categories; legal review; thesis deliverables.
