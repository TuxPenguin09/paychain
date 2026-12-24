# Changelog

## 2026-12-24 — Web3 ABI regression and runtime verification

- Confirmed `PayChain.sol` declares `mapping(address => uint256) public employeeBalances`; the ABI getter entry matches.
- Corrected the regression assertion to inspect Web3 function names and patched the import-time connectivity probe so focused tests do not require live Amoy RPC.
- Focused pytest: 3 passed. Full backend pytest suite: 74 passed, 17 subtests. Both ran in an isolated Python 3.11.15 venv using `backend/requirements.txt` plus pytest. Five model-artifact scikit-learn version warnings and one websockets deprecation warning remain.
- The project venv could not launch: `pyvenv.cfg` points to a zero-byte Microsoft Store `WindowsApps` Python alias; its executable and `py` launcher failed before interpreter startup.
- Local backend `/health` and Expo web HTTP smoke checks passed; CORS preflight from localhost:8081 passed. Backend had no live Amoy connection and no authenticated/payroll UI journey was exercised. Both started services were stopped.
- Closed R06 based on passing tests; deployed-contract and live RPC verification remain unverified.

## 2026-12-24 — Backend ABI source correction (verification pending)

- Added the `employeeBalances(address) -> uint256` getter to `backend/services/web3_service.py`, matching the public mapping in `PayChain.sol`.
- Added focused tests for ABI exposure, checksum-normalized lookup calls, and the no-contract fallback in `backend/tests/test_web3_service.py`.
- The project venv interpreter could not start (“A specified logon session does not exist”); system Python lacks Flask/web3 and other backend dependencies. The full suite did not run, so R06 remains open pending verification.
- Updated the progress dashboard, current status, roadmap, and risk register to record the change and limitation.

Chronological record of meaningful verified PayChain progress and documentation changes. Dates are verification/change dates; historical claims are labeled as such.

## 2026-12-20 — Team Decision Proposals, Thesis Draft Review, and Adviser Decision Memo

- Recorded team proposals for all seven adviser/architecture decisions (D1–D7) in `DECISIONS.md` as `NEEDS_REVIEW` pending written adviser confirmation:
  - **D1:** retain Polygon Amoy testnet (public, independently verifiable, already integrated); consider permissioned network only if research requirements require restricted validator participation.
  - **D2:** worker-controlled self-custodial internal wallet; private keys/recovery phrases on device; backend stores public wallet associations only.
  - **D3:** unified Expo/React Native application with Expo Web as browser portal, Android/iOS support.
  - **D4:** transparent/tamper-evident payroll records rather than crypto salary settlement; actual salary paid separately; avoids assuming crypto satisfies RA 10361 §25.
  - **D5:** correct outdated statutory descriptions/contribution figures using applicable laws, official schedules, current NWPC regional wage orders; region-aware and effective-date-aware with documented sources; final legal interpretation/wording subject to adviser review.
  - **D6:** finalize approved thesis materials, evaluation methodology, data privacy/ethics requirements, and deliverables; team target completion stated as **April 3, 2027** (earlier tracking referenced March 2027 — to confirm).
  - **D7:** ledger-based initial scope; employer authorizes payroll records; workers verify and acknowledge receipt; employer/worker/limited admin roles; escrow, asset transfers, and additional institutional roles outside initial scope unless approved.
- Reviewed the available thesis draft from private local materials: **Chapters I–II only (53 pages)**. Identified conflicts with team proposals: thesis describes permissioned Layer-2/consortium, escrow lock-and-release, direct salary transfers, DOLE/Barangay roles, multi-signature dispute resolution, dual-confirmation attendance, automatic account creation, R1 NCR rate ₱6,500 (vs ₱7,800 in rule engine), evaluation with 5–10 NCR employer-worker pairs, real participant held-out data, and funding/locking/release gas/latency benchmarking. Added risk **R18**.
- Drafted `docs/progress/ADVISER_DECISION_MEMO.md` with the seven proposals, thesis conflicts, and requested written adviser decision/signature.
- Updated `README.md`, `CURRENT_STATUS.md`, `ROADMAP.md`, `DECISIONS.md`, `MILESTONE_3_READINESS.md`, and `risks-and-blockers.md` to reflect proposals pending confirmation, proposed M3 re-baseline to ledger record + RBAC (still `BLOCKED`), target date, and R18. No application source code was changed and no Git history/branch operations were performed.

## 2026-12-20 — Verified Baseline and Progress Tracker Restructure

### Verified / Executed

- Re-ran and recorded fresh checks for all three subprojects:
  - **Backend:** `.\venv\Scripts\python.exe -m unittest discover -s tests -v` → **71 tests passed, exit 0**; `.\venv\Scripts\python.exe -m pip_audit -r requirements.txt` → **no known vulnerabilities, exit 0**.
  - **Contracts:** `npx hardhat test` → **29 passing (14 Solidity, 15 Mocha), exit 0**; `npx hardhat build` reported no contracts to compile; `npx tsc --noEmit` exit 0; `npm audit --omit=dev` clean; full `npm audit` → **6 moderate vulnerabilities, exit 1** (`glob`/`typechain` no fix, `semver`).
  - **Frontend:** `npx tsc --noEmit` exit 0; `npm run lint` exit 0; `npm test` → **31 passed, 0 failed, exit 0**; `npx expo install --check` → **exit 1, seven package mismatches**; `npx expo-doctor` → **18/20 checks passed, 2 failed** (multiple lock files `package-lock.json`/`bun.lock`, package version mismatches); `npm audit --omit=dev` and full `npm audit` → **1 moderate vulnerability, exit 1** (`semver` paths); `npx expo export --platform web` → **exit 0**, exported `dist/` with `@noble/hashes/crypto.js` subpath warning (generated `dist/` deleted afterward).
- Verified the current smart contract is ledger-only: `recordSalary()` records an entry with `disbursed=false` and emits `SalaryDisbursed`, but transfers no MATIC; no escrow/claim/withdraw exists.
- Verified payroll runs end at `APPROVED_PENDING_RELEASE` with `release.executed=false`; backend Web3 service is read-only; frontend has no contract write calls.
- Ran a synthetic-data sanity check on the local payroll-anomaly model (4,000 generated samples, 800 anomalies, 80/20 stratified split): accuracy `0.9575`, precision `0.9701`, recall `0.8125`, F1 `0.8844`. **This is not thesis evaluation evidence** and must not be presented as real-world model performance.
- Inspected `docs/thesis/README.md`: placeholder checklist only; no approved thesis materials, chapters, requirements, or evaluation instruments present.

### Documentation / Repository Changes

- Restructured `docs/progress/` into the canonical M0–M5 scheme with statuses `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `IMPLEMENTED`, `VERIFIED`, `NEEDS_REVIEW`, `DEFERRED`:
  - added `CURRENT_STATUS.md`, `ROADMAP.md`, `DECISIONS.md`, `CHANGELOG.md`, `MILESTONE_3_READINESS.md`;
  - rewrote `README.md` dashboard/conventions;
  - updated `risks-and-blockers.md` to the new milestone IDs and expanded technical-debt tracking;
  - consolidated/removed the earlier duplicate M01–M10 progress files (`milestones.md`, `project-baseline.md`, `progress-log.md`, `backend.md`, `contracts.md`, `frontend.md`, `integration.md`, `thesis.md`).
- Updated root `AGENTS.md` with verified 2026-12-20 baseline facts and mandatory progress-tracking instructions for the new documents.
- Removed the uncommitted `docs/progress/*` ignore line from `.gitignore` so progress documentation can be tracked; existing private local ignore entries were preserved.
- No application source code, dependency manifests, or lockfiles were modified by this documentation/verification pass.

### Decisions / Blockers

- Recorded seven unresolved adviser/architecture decisions (D1–D7) in `DECISIONS.md`; M0 remains `IN_PROGRESS` (partially blocked).
- M3 Escrow Vertical Slice + RBAC remains `BLOCKED`; `MILESTONE_3_READINESS.md` documents the 11-section readiness assessment.
- No milestone beyond M1 (`VERIFIED`) is complete; M2 `NEEDS_REVIEW`, M4 `IMPLEMENTED`, M5 `IN_PROGRESS`.

## 2026-12-02 — Historical Repository Baseline (Recorded Claim)

The repository previously recorded this baseline. It was treated as historical context and re-verified on 2026-12-20:

- Backend: 71 tests pass; `pip-audit` clean; salary/contribution/rule/payout endpoints return 200; all five Naive Bayes models trained.
- Contracts: 29 tests pass (14 Solidity, 15 Mocha); claimed `npm audit` 0 vulnerabilities after scoped overrides; contract records entries but does not transfer MATIC.
- Frontend: Expo SDK 58; typecheck, lint, 31 Node tests pass; claimed web/Android exports pass, `npx expo install --check` up to date, and `npm audit` 0 vulnerabilities.
- Thesis: no approved thesis documents in repository.

**2026-12-20 discrepancies:** clean npm audits and up-to-date Expo dependency checks were **not** reproduced; web export was re-verified with a warning, Android/native checks were not re-run; all other baseline test counts were reproduced.
