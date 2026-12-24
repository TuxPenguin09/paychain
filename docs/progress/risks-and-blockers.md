# Risks and Blockers

- **Last verified:** 2026-12-24
- **Purpose:** Track known and potential risks/blockers with evidence, impact, severity, status, affected milestones, and mitigations.

## Conventions

- **Severity:** `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`
- **Status:** `OPEN`, `MITIGATING`, `RESOLVED`, `ACCEPTED`
- **Classification:** distinguish confirmed issues/gaps from potential/unverified risks. Do not claim a vulnerability exists without evidence.
- **Current counts:** 9 `HIGH`, 8 `MEDIUM`, 1 `LOW`; 13 `OPEN`, 4 `MITIGATING`, 1 `RESOLVED`, 0 `ACCEPTED`.

## Summary

| ID | Risk | Severity | Status | Affected milestones |
|---|---|---|---|---|
| R01 | No actual salary disbursement/release; payroll stops pending release | `HIGH` | `OPEN` | M3, M5 |
| R02 | Network/asset/custody/escrow/RBAC architecture decisions awaiting written adviser confirmation (D1–D7 proposals recorded) | `HIGH` | `MITIGATING` | M0, M3, M5 |
| R03 | Approved thesis scope, requirements, and evaluation materials absent (draft Ch I–II only) | `HIGH` | `MITIGATING` | M0, M2, M4, M5 |
| R04 | Legal/regulatory and wage-data review not evidenced | `HIGH` | `OPEN` | M2, M3, M5 |
| R05 | ML models trained/evaluated on synthetic data only | `MEDIUM` | `OPEN` | M4, M5 |
| R06 | Backend ABI omits `employeeBalances` called by Web3 service | `MEDIUM` | `RESOLVED` | M5 |
| R07 | Development JWT secret fallback remains available | `HIGH` | `OPEN` | M5 |
| R08 | Sensitive SQLite data unencrypted and no migrations | `HIGH` | `OPEN` | M3, M5 |
| R09 | Dependency/Expo drift, multiple lock files, and current npm advisories | `MEDIUM` | `MITIGATING` | M5 |
| R10 | No cross-system blockchain integration or transaction lifecycle | `HIGH` | `OPEN` | M3, M5 |
| R11 | Misleading/unwired contract semantics and potential locked funds | `HIGH` | `OPEN` | M3 |
| R12 | Synthetic attendance; no worker/dual confirmation | `MEDIUM` | `OPEN` | M3, M5 |
| R13 | Internal-wallet/JWT client-storage threat model unreviewed | `MEDIUM` | `MITIGATING` | M5 |
| R14 | Missing deployment evidence and testnet/external dependencies | `MEDIUM` | `OPEN` | M3, M5 |
| R15 | Testing gaps beyond unit tests and unverified platform checks | `MEDIUM` | `OPEN` | M5 |
| R16 | Stale/inconsistent UI and documentation claims | `LOW` | `OPEN` | M5 |
| R17 | Auth hardening and privileged-role provisioning gaps | `MEDIUM` | `OPEN` | M3, M5 |
| R18 | Team-proposed ledger-only/Amoy/self-custodial scope conflicts with thesis draft Chapters I–II | `HIGH` | `OPEN` | M0, M2, M3, M4, M5 |

---

## Detailed Register

### R01 — Salary disbursement is not implemented on-chain

- **Classification:** Confirmed gap
- **Description:** `PayChain.recordSalary()` stores a ledger entry and decrements accounting `totalDeposited`, but does not transfer MATIC. Payroll runs persist `APPROVED_PENDING_RELEASE` with `release.executed=false`. No claim/withdraw path exists in the contract.
- **Impact:** PayChain cannot currently pay workers; any demo claiming actual disbursement would be inaccurate. Severity would be `CRITICAL` if the confirmed thesis scope requires real fund movement.
- **Severity:** `HIGH`
- **Status:** `OPEN`
- **Affected milestones:** M3, M5
- **Recommended mitigation:** Resolve D1/D2/D4/D7; implement and test the approved transfer/claim/escrow workflow with verified receipts; until then describe the system strictly as validation/ledger prototype.
- **Evidence:** `contracts/contracts/PayChain.sol`; `backend/routes/payroll.py`; `CURRENT_STATUS.md`; `MILESTONE_3_READINESS.md`.

### R02 — Architecture/custody/network/escrow/RBAC decisions await written adviser confirmation

- **Classification:** Confirmed blocker (proposals recorded, not yet approved)
- **Description:** Team proposals for D1–D7 (network, custody/signing, platform, ledger-only vs escrow/RA 10361 §25 framing, rule wording/rates, academic materials/deadline, ledger/RBAC scope) were recorded 2026-12-20 and a decision memo was drafted. They are **not** adviser-approved; D6 still lacks Chapters III–V, instruments, and ethics/privacy approvals.
- **Impact:** Contract, backend, and frontend write-path work and thesis/evaluation revisions cannot be finalized without rework risk; scope could silently diverge from thesis/legal requirements.
- **Severity:** `HIGH`
- **Status:** `MITIGATING` (team proposals and adviser memo exist; written confirmation pending)
- **Affected milestones:** M0, M3, M5
- **Recommended mitigation:** Send [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md), obtain written adviser decisions, record them in `DECISIONS.md` with source/date, and place approved materials under `docs/thesis/` before implementation.
- **Evidence:** `DECISIONS.md`; `ADVISER_DECISION_MEMO.md`; `docs/thesis/README.md`; `MILESTONE_3_READINESS.md`.

### R03 — Approved thesis scope, requirements, and evaluation plan are missing

- **Classification:** Confirmed gap (partial draft exists; not approved/tracked)
- **Description:** `docs/thesis/README.md` is only a placeholder guidance checklist. The available draft (private local materials) contains Chapters I–II only (53 pages); no approved Chapters III–V, functional/non-functional requirements, approved diagrams, evaluation instruments, ethics/privacy approvals, or defense requirements are present in the repository.
- **Impact:** Team cannot verify alignment with academic requirements, know required metrics/deliverables, or determine when milestones satisfy thesis completion.
- **Severity:** `HIGH`
- **Status:** `MITIGATING` (Chapters I–II reviewed and conflicts identified; approval and remaining materials pending)
- **Affected milestones:** M0, M2, M4, M5
- **Recommended mitigation:** Obtain and place approved materials in `docs/thesis/`; confirm scope, requirements, evaluation plan, data privacy/ethics, deadline (April 3, 2027 vs earlier March 2027), and deliverables with adviser before substantive feature/evaluation work.
- **Evidence:** `docs/thesis/README.md`; `CURRENT_STATUS.md`; `ROADMAP.md` M0/M5; `DECISIONS.md` D6.

### R04 — Legal/regulatory and wage-data review is not evidenced

- **Classification:** Confirmed absence of review; correctness unverified (not proof of legal violation)
- **Description:** The rule engine contains NWPC domestic-worker wage orders and statutory contribution logic, but no legal/adviser review record or legal certification exists. RA 10361 §25 "in cash" vs crypto/escrow and RA 10173 data privacy obligations also lack documented review.
- **Impact:** Computations or claims could be challenged academically or legally; presenting outputs as legally compliant would be unsupported.
- **Severity:** `HIGH`
- **Status:** `OPEN`
- **Affected milestones:** M2, M3, M5
- **Recommended mitigation:** Obtain documented review from appropriate adviser/legal resource; keep disclaimers explicit; do not present rule output as legal advice or certification; resolve D4/D5.
- **Evidence:** `backend/services/rule_engine.py`; `DECISIONS.md` D4/D5; `ROADMAP.md` M2-T05.

### R05 — Machine learning evaluation relies on synthetic data only

- **Classification:** Confirmed limitation
- **Description:** Five Naive Bayes models are trained on synthetic data generated by `backend/training/generate_data.py`. A 2026-12-20 synthetic sanity check produced accuracy 0.9575 / precision 0.9701 / recall 0.8125 / F1 0.8844 on generated data; these are not thesis evaluation results. No appropriate held-out/representative evaluation is documented.
- **Impact:** Accuracy/risk conclusions may not generalize; academic evaluation could be invalid if real or representative data is required. Four additional models (fraud, employer risk, employee risk, contract safety) are of unconfirmed scope.
- **Severity:** `MEDIUM`
- **Status:** `OPEN`
- **Affected milestones:** M4, M5
- **Recommended mitigation:** Confirm ML role/scope in M0; define appropriate datasets with privacy/ethics approval; report baselines, metrics, and limitations; cut/defer unconfirmed models.
- **Evidence:** `backend/training/*.py`; `backend/services/ml_service.py`; `CURRENT_STATUS.md`; `ROADMAP.md` M4.

### R06 — Backend contract ABI mismatch for `employeeBalances`

- **Classification:** Confirmed code defect (latent; not called by current routes)
- **Description:** `Web3Service.get_employee_balance()` calls `self.contract.functions.employeeBalances(...)`. The ABI entry matches the Solidity public mapping getter (`address` input, `uint256` output). Focused regression tests passed on 2026-12-24.
- **Impact:** The source mismatch is corrected and the ABI/service path is covered by tests. Live deployed-contract behavior remains unverified because no contract address is configured and RPC connectivity was unavailable.
- **Severity:** `MEDIUM`
- **Status:** `RESOLVED`
- **Affected milestones:** M5 (also M3 ABI alignment)
- **Resolution evidence:** `python -m pytest tests/test_web3_service.py -q` passed 3 tests and `python -m pytest tests -q` passed 74 tests plus 17 subtests on 2026-12-24 in an isolated venv based on existing requirements. Live Amoy verification is outside this specific ABI mismatch risk.
- **Evidence:** `backend/services/web3_service.py` (`PAYCHAIN_ABI`, `get_employee_balance`); `contracts/contracts/PayChain.sol`; `ROADMAP.md` M5-T11.

### R07 — Development JWT secret fallback

- **Classification:** Confirmed insecure default pattern; production exposure unverified
- **Description:** `backend/config.py` falls back to a hardcoded development JWT secret when `JWT_SECRET_KEY` is not set. Local `backend/.env` is empty. There is no fail-fast production guard.
- **Impact:** If deployed without setting `JWT_SECRET_KEY`, tokens could be forged using the known default, compromising auth/role controls.
- **Severity:** `HIGH`
- **Status:** `OPEN`
- **Affected milestones:** M5
- **Recommended mitigation:** Require a strong secret outside development (startup check), document environment setup, and add configuration validation tests.
- **Evidence:** `backend/config.py`; `CURRENT_STATUS.md`; `ROADMAP.md` M5-T07/M5-T11.

### R08 — Unencrypted SQLite personal data and no migrations

- **Classification:** Confirmed limitation
- **Description:** Employee names, wallet addresses, payroll snapshots, and related records are stored unencrypted in SQLite; `create_app()` uses `db.create_all()` with no migrations or documented backup/retention policy. RA 10173 review is outstanding.
- **Impact:** Privacy/regulatory exposure for real data; schema changes risk data loss or inconsistent environments; access/retention controls not evidenced.
- **Severity:** `HIGH`
- **Status:** `OPEN`
- **Affected milestones:** M3, M5
- **Recommended mitigation:** Introduce migrations; complete privacy assessment; implement approved encryption/access/retention controls; use anonymized data outside approved environments.
- **Evidence:** `backend/models/tables.py`; `backend/app.py`; `CURRENT_STATUS.md`; `ROADMAP.md` M3-T03/M5-T07.

### R09 — Dependency/Expo drift, multiple lock files, and current npm advisories

- **Classification:** Confirmed current audit/check results
- **Description:** On 2026-12-20 full `npm audit` reported 6 moderate advisories in `contracts/` (`glob` via `typechain`/Hardhat tooling with no fix available, and `semver`; `--omit=dev` clean) and 1 moderate advisory in `frontend/` (`semver` paths, also present with `--omit=dev`). `npx expo install --check` exited 1 with seven expected package updates; `npx expo-doctor` passed 18/20 checks, failing on multiple lock files (`package-lock.json`, `bun.lock`) and version mismatches. Web export emitted an `@noble/hashes/crypto.js` package-exports warning.
- **Impact:** Potential tooling/runtime security or compatibility issues; Expo dependency drift could affect builds/runtime; historical clean-audit/up-to-date claims are stale.
- **Severity:** `MEDIUM`
- **Status:** `MITIGATING` (existing overrides present; findings remain)
- **Affected milestones:** M5
- **Recommended mitigation:** Apply scoped dependency updates/overrides without `npm audit fix --force`; resolve/decide multiple lock file; re-run checks; document any residual advisory and acceptance decision; review web export warning.
- **Evidence:** `contracts/package.json`, `frontend/package.json`; `CURRENT_STATUS.md`; `ROADMAP.md` M5-T06.

### R10 — No cross-system blockchain integration or transaction lifecycle

- **Classification:** Confirmed gap
- **Description:** Frontend does not call contract methods; backend Web3 service is read-only with no signing/write path; wallet association is not used by payroll; there is no transaction hash/receipt persistence, retry/idempotency/reconciliation, or end-to-end integration test.
- **Impact:** Approved payroll workflow cannot connect validation to on-chain action; data consistency and failure handling are unverified.
- **Severity:** `HIGH`
- **Status:** `OPEN`
- **Affected milestones:** M3, M5
- **Recommended mitigation:** After M0 decisions, define signing/custody architecture, implement verified write/read path with receipt handling and reconciliation, add local/mock integration tests.
- **Evidence:** `frontend/lib/web3/provider.tsx`; `backend/services/web3_service.py`; `backend/routes/payroll.py`; `ROADMAP.md` M3/M5.

### R11 — Misleading/unwired contract semantics and potential locked funds

- **Classification:** Confirmed behavior/design deficiency; exploitability not assessed because no deployment/funds evidence
- **Description:** `recordSalary` stores `disbursed=false` but emits `SalaryDisbursed`; `registerEmployee` only emits an event without storing a registry; `nonce`/`employeeBalances`/`salaryClaimed` are unused; `receive()` lets any address send MATIC and increments `totalDeposited`; there is no withdrawal/claim path for deposited MATIC.
- **Impact:** Events/state can misrepresent payment; deposited testnet MATIC could become locked; authorization/custody assumptions are unclear for future implementation.
- **Severity:** `HIGH`
- **Status:** `OPEN`
- **Affected milestones:** M3
- **Recommended mitigation:** Resolve D7; rename/fix events/state, enforce consistent authorization, add exit/claim only as approved, test thoroughly, obtain security review before funded deployment.
- **Evidence:** `contracts/contracts/PayChain.sol`; contract tests; `MILESTONE_3_READINESS.md`.

### R12 — Synthetic attendance and missing confirmation workflow

- **Classification:** Confirmed implementation limitation; requirement unconfirmed
- **Description:** `backend/routes/payroll.py` generates attendance from period settings with zero overtime; worker attendance confirmation and dual confirmation are not implemented.
- **Impact:** Payroll validation may accept synthetic inputs that do not reflect real work; approver accountability/audit trail may be inadequate if required by thesis.
- **Severity:** `MEDIUM`
- **Status:** `OPEN`
- **Affected milestones:** M3, M5
- **Recommended mitigation:** Confirm requirement in M0; if required, design/implement attendance capture and confirmation states with tests; otherwise disclose limitation clearly.
- **Evidence:** `backend/routes/payroll.py`; `CURRENT_STATUS.md`; `ROADMAP.md` M3-T06.

### R13 — Internal-wallet/JWT client-storage threat model not independently reviewed

- **Classification:** Potential/unverified risk; existing controls verified but no confirmed vulnerability
- **Description:** Encrypted keystore is stored in web `localStorage` / native SecureStore; JWT session token is stored in web `localStorage` (XSS could expose it) and native SecureStore. Browser XSS, device compromise, and offline password guessing are residual threats. No independent threat-model review or penetration test exists.
- **Impact:** Compromise of browser origin/device could expose session tokens or enable offline attempts against the keystore; security claims should remain measured.
- **Severity:** `MEDIUM`
- **Status:** `MITIGATING` (encrypted keystore, per-user storage, CSPRNG, signer clearing, and tests exist)
- **Affected milestones:** M5
- **Recommended mitigation:** Document threat model; verify storage/XSS/token handling and error messages; consider safer web token storage/headers; add edge-case tests; obtain independent review if required.
- **Evidence:** `frontend/lib/web3/*.ts*`; `frontend/lib/auth/storage.ts`; `frontend/tests/*.test.ts`; `ROADMAP.md` M5-T07.

### R14 — Deployment evidence and external testnet dependencies

- **Classification:** Confirmed missing evidence; external availability unverified
- **Description:** No Polygon Amoy deployment address/owner/transaction evidence exists in the repository; backend `.env` is empty; `PAYCHAIN_CONTRACT_ADDRESS` defaults to empty; Amoy uses a public RPC endpoint and requires explicit approval/credentials for deployment. Live RPC connectivity was not tested.
- **Impact:** Demo/integration cannot be reproduced from repository evidence alone; public RPC/testnet outages or unconfigured contract address could block demonstration.
- **Severity:** `MEDIUM`
- **Status:** `OPEN`
- **Affected milestones:** M3, M5
- **Recommended mitigation:** After scope approval, perform and record deployment/config evidence; add connectivity/config checks and demo fallback/runbook; do not deploy without explicit consent.
- **Evidence:** `contracts/hardhat.config.ts`; `contracts/ignition/modules/PayChain.ts`; `backend/config.py`; `CURRENT_STATUS.md`.

### R15 — Testing gaps beyond unit tests and unverified platform checks

- **Classification:** Confirmed gap
- **Description:** Backend tests omit several scoring/config routes; frontend's 31 tests cover pure Node wallet/state/store/network/navigation modules without UI/device/E2E coverage; Android/iOS exports and native runtime were not re-executed on 2026-12-20; web export succeeded with an `@noble/hashes` warning; no coverage measurement, UAT, gas/latency benchmark, or final regression record exists.
- **Impact:** Integration/runtime regressions could go undetected; historical baseline claims cannot be relied on without re-running checks.
- **Severity:** `MEDIUM`
- **Status:** `OPEN`
- **Affected milestones:** M5
- **Recommended mitigation:** Add route/flow/E2E tests, measure coverage, execute platform builds/runtime checks, review export warning, and record fresh reproducible validation evidence.
- **Evidence:** `backend/tests/*.py`; `frontend/tests/*.test.ts`; `CURRENT_STATUS.md`; `ROADMAP.md` M5-T02/T03/T10.

### R16 — Stale or inconsistent UI/documentation claims

- **Classification:** Confirmed inconsistency
- **Description:** Home screen says "MetaMask on web; native wallet support is pending" and "Backend tests cover 62 cases" despite internal wallet on all platforms and 71 backend tests. Root `README.md`, root baseline, and subproject `AGENTS.md` files retain historical 2026-12-02 claims of clean npm audits/up-to-date dependencies and web/Android exports, not reproduced on 2026-12-20. Root `AGENTS.md` and progress docs were updated 2026-12-20; stale UI/subproject docs remain.
- **Impact:** Misleads users, evaluators, or future sessions; could undermine demo credibility.
- **Severity:** `LOW`
- **Status:** `OPEN`
- **Affected milestones:** M5
- **Recommended mitigation:** Update UI copy and reconcile historical README/subproject references with verified tracker; cite verification date in all status claims.
- **Evidence:** `frontend/app/(tabs)/index.tsx`; root `README.md`; subproject `AGENTS.md`; `CURRENT_STATUS.md`; `ROADMAP.md` M5-T06.

### R17 — Auth hardening and privileged-role provisioning gaps

- **Classification:** Confirmed implementation gaps
- **Description:** Backend has no password reset, email verification, or account lockout flow. `admin`, `dole`, and `barangay` roles are defined/read-only in route checks but cannot be provisioned through any API or documented admin flow; no UI exists for privileged roles.
- **Impact:** Account recovery/brute-force protection is inadequate for production/UAT; RBAC roles required by M3 cannot be tested or operated end-to-end.
- **Severity:** `MEDIUM`
- **Status:** `OPEN`
- **Affected milestones:** M3, M5
- **Recommended mitigation:** Design and implement approved account recovery/lockout/verification controls and a secure privileged-role provisioning flow; add tests and audit logging; align with D7 RBAC matrix.
- **Evidence:** `backend/routes/auth.py`; `backend/models/tables.py`; `backend/routes/payroll.py`; `CURRENT_STATUS.md`; `ROADMAP.md` M3-T06/M5-T07/M5-T11.

### R18 — Team-proposed scope conflicts with thesis draft Chapters I–II

- **Classification:** Confirmed scope/alignment risk
- **Description:** The 2026-12-20 team proposals (public Polygon Amoy testnet, self-custodial worker wallet, Expo Web portal, ledger-only payroll records with salary paid separately, employer/worker/limited admin roles, no escrow/asset transfers) conflict with the available thesis draft Chapters I–II. The draft describes a permissioned Layer-2/consortium network, smart-contract escrow with fund lock-and-release, direct salary transfers, DOLE/Barangay roles, multi-signature dispute resolution, dual-confirmation attendance, automatic account creation for unbanked workers, R1 NCR minimum wage of ₱6,500 (vs ₱7,800 in the rule engine), and benchmarking of funding/locking/release operations. The draft also proposes 5–10 NCR employer-worker pairs, real participant held-out data, and baseline/post-test Likert questionnaires without ethics/data-privacy approvals in the repository.
- **Impact:** If implementation proceeds on the team proposal without adviser approval and thesis revision, the system may not match the thesis's research questions, methodology, legal framing, evaluation plan, or expected deliverables; conversely, implementing escrow would contradict the proposed ledger-only scope.
- **Severity:** `HIGH`
- **Status:** `OPEN`
- **Affected milestones:** M0, M2, M3, M4, M5
- **Recommended mitigation:** Send [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md) to the adviser, obtain written decisions on D1–D7, revise thesis Chapters I–III/research questions/architecture/evaluation plan accordingly, and only then implement scope-dependent work. Keep M3 `BLOCKED` until then.
- **Evidence:** `DECISIONS.md`; `ADVISER_DECISION_MEMO.md`; `CURRENT_STATUS.md`; `ROADMAP.md` M0/M3; `MILESTONE_3_READINESS.md`.
