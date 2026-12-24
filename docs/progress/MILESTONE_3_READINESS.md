# Milestone 3 Readiness Report — Escrow Vertical Slice + RBAC

- **Assessment date:** 2026-12-20
- **Milestone:** M3 — Escrow Vertical Slice + RBAC (proposed re-baseline: Ledger Record + RBAC, pending adviser approval)
- **Status:** `BLOCKED`
- **Proposed scope update (2026-12-20):** Team proposals D4/D7 recorded in [DECISIONS.md](./DECISIONS.md) would replace escrow/asset transfer with a ledger-only payroll-record workflow (employer authorizes records; worker verifies and acknowledges receipt; employer/worker/limited admin roles). These are **not approved**; M3 remains `BLOCKED` pending written adviser confirmation and reconciliation with thesis Chapters I–II (R18). See [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md).
- **Evidence base:** Repository inspection and fresh checks recorded in [CURRENT_STATUS.md](./CURRENT_STATUS.md), decisions in [DECISIONS.md](./DECISIONS.md), roadmap in [ROADMAP.md](./ROADMAP.md), risks in [risks-and-blockers.md](./risks-and-blockers.md).

## 1. Purpose and Scope

This report assesses whether PayChain is ready to implement M3: an approved escrow/payment vertical slice with role-based access control (RBAC) across smart contract, backend, database, and frontend, or — if the 2026-12-20 team proposal is approved — a **ledger-record + RBAC vertical slice** without escrow/asset transfers. It covers:

- escrow funding, accounting, release/claim, receipt/evidence handling **or** the approved ledger record/acknowledgement workflow;
- on-chain and off-chain roles and permissions (employer, worker, limited admin; DOLE/Barangay only if confirmed in scope);
- custody/signing architecture, network/asset choice, database migrations, and deployment/configuration;
- worker acknowledgement/attendance and dual-confirmation requirements where applicable;
- security, privacy, legal/compliance, and test prerequisites.

It intentionally does **not** implement architecture-dependent code. No deployment or real-funds transaction was performed.

## 2. Readiness Verdict

**Verdict: `BLOCKED` — not ready to implement M3.**

The repository has a verified green test baseline and a working off-chain payroll-validation prototype, and the team recorded proposals for D1–D7 on 2026-12-20. However, those proposals are not yet confirmed in writing by the adviser, and they conflict with parts of the available thesis draft (Chapters I–II only), which describes a permissioned L2/consortium, escrow lock-and-release, direct salary transfers, DOLE/Barangay roles, and funding/locking/release benchmarking.

Remaining gaps:

- No **written adviser confirmation** of network, custody/signing, ledger/escrow scope, roles, or thesis/evaluation changes (D1–D7); proposals await sign-off.
- No escrow, claim, withdraw, or transfer function; `PayChain` is ledger-only, and its event/state naming still implies payment.
- No backend chain-write/signing path, transaction receipt persistence, or reconciliation.
- No on-chain RBAC beyond `onlyOwner`; admin/DOLE/Barangay roles are reserved but not provisionable.
- No database migrations; SQLite data is unencrypted and lacks production hardening.
- No dual-confirmation attendance; payroll attendance is generated from period inputs. Worker receipt acknowledgement is proposed but not implemented.
- No deployment address/config/evidence or independent contract security review.
- No approved thesis materials (Chapters III–V, instruments, ethics/privacy approvals), legal review, or evaluation plan.

Proceeding now would require guessing whether the final scope is escrow-based or ledger-only and would risk rework or thesis/scope misalignment. The safe path is to obtain written adviser confirmation of D1–D7 and reconcile the thesis/evaluation plan first, then implement M3 against the approved design.

## 3. Verified Current Baseline

Fresh checks executed on 2026-12-20:

| Area | Result |
|---|---|
| Backend tests | 71 passed, exit 0 (`unittest discover`) |
| Backend dependency audit | `pip-audit`: no known vulnerabilities, exit 0 |
| Contract tests | 29 passing (14 Solidity, 15 Mocha), exit 0 |
| Contract compile/typecheck | No contracts to compile; TypeScript check exit 0 |
| Contract audits | `npm audit --omit=dev` clean; full `npm audit`: 6 moderate, exit 1 |
| Frontend typecheck/lint/tests | `tsc --noEmit` exit 0; lint exit 0; 31 Node tests pass |
| Frontend Expo checks | `npx expo install --check` exit 1 (7 mismatches); `npx expo-doctor` 18/20 (multiple lock files + version mismatches) |
| Frontend audits | `npm audit` (including `--omit=dev`): 1 moderate, exit 1 |
| Frontend web export | Exit 0 with `@noble/hashes/crypto.js` package-exports warning; `dist/` deleted afterward |
| ML artifacts | Local `.joblib` files load; synthetic-only sanity check run; not thesis evaluation |
| Thesis materials | Draft Chapters I–II (53 pages) reviewed from private local materials; `docs/thesis/` still placeholder; no approved Chapters III–V, instruments, ethics/privacy approvals, or adviser sign-off |

Not verified: Android/iOS export/native runtime, live Amoy RPC/deployment, GitHub alert categories, formal security/privacy/legal review, UAT, gas/latency benchmarking.

## 4. What Already Exists for M3

| Capability | Current state | Evidence |
|---|---|---|
| Off-chain accounts/auth | Flask + SQLite + JWT; employer/worker public registration/login; employee-code linking; role checks | `backend/routes/auth.py`; 71 backend tests |
| Employer employee records | Create/list/get/update with region, area class, wage, employment status, optional wallet address | `backend/routes/payroll.py`; backend tests |
| Payroll runs and snapshots | Server-side salary + R1–R8 + Naive Bayes; immutable snapshot; role-filtered reads; status `APPROVED_PENDING_RELEASE` on PASS with `release.executed=false` | `backend/routes/payroll.py`; backend tests |
| Compliance engine | NWPC domestic-worker wage orders for 17 regions; statutory contributions/tax/deduction cap/13th month/SIL; R1–R8; `combine_gate()` | `backend/services/rule_engine.py`; backend tests |
| Dual-classifier gate | R1–R8 + NB must both pass; missing model returns `PENDING_ML`; ML anomalies/rules flags → `MANUAL_REVIEW` | `backend/services/ml_service.py`, `rule_engine.py`, `routes/ml.py` |
| Internal wallet | Self-custodial ethers v6 encrypted keystore on web/iOS/Android; create/recover/import/unlock/lock; address copy; MATIC balance; Amoy chain-ID check; no injected provider | `frontend/lib/web3/*`; frontend tests |
| Public address association | Authenticated `GET`/`PUT /api/wallet`; checksummed public address only; unique per user/address; audit-logged | `backend/routes/wallet.py`; backend tests |
| Ledger contract | Owner-only `registerEmployee` (event only), `deposit`, `recordSalary` (records entry, no transfer), `transferOwner`, open `receive` | `contracts/contracts/PayChain.sol`; 29 tests |
| Read-only Web3 service | Block number, native balance, owner, total deposited, salary record, employee balance call | `backend/services/web3_service.py` |
| Audit logging | Wallet/employee/payroll actions persisted in `AuditLog` | `backend/models/tables.py`, routes |
| Payslip view | Saved snapshot screen showing salary, deductions, wage order, R1–R8 | `frontend/app/payslip/[id].tsx` (source inspected; no runtime E2E) |

These are building blocks, not an escrow implementation. The wallet and public-address association are **not** wired into payroll release/claim authorization.

## 5. Gap Analysis

| Gap | Current evidence | Impact on M3 |
|---|---|---|
| No escrow/claim/withdraw/transfer | `PayChain.sol` has no value transfer or exit path; `recordSalary` stores `disbursed=false` and emits `SalaryDisbursed` | Cannot move or release salary; deposited MATIC has no exit path; events/state misrepresent payment |
| No on-chain RBAC or employee registry | `registerEmployee` only emits an event; all mutating functions are `onlyOwner` | No employer/worker/admin/DOLE/Barangay authorization or per-employer accounting |
| Unused contract state | `nonce`, `employeeBalances`, `salaryClaimed` declared but unused; open `receive()` accepts any sender | Semantics unclear; potential locked funds; design must be finalized |
| No backend signing/custody/write path | `Web3Service` read-only; no signer, transaction submission, receipts, idempotency, or reconciliation | Backend cannot execute approved chain actions or prove payment |
| ABI mismatch | `get_employee_balance()` calls `employeeBalances`, missing from backend `PAYCHAIN_ABI` | Latent failure if used; must align ABI with final contract |
| No DB migrations | `create_app()` uses `db.create_all()` only | Schema evolution for escrow/transaction/attendance/RBAC risks data loss/inconsistent environments |
| Incomplete role provisioning | `admin`, `dole`, `barangay` reserved/read-only; no provisioning flow/API/UI | RBAC roles cannot be onboarded or tested end-to-end |
| Synthetic attendance / no dual confirmation | Payroll route builds attendance days from `days_in_period`/`hours_per_day` with zero overtime | Worker confirmation and mutual verification absent; validation may not reflect real attendance |
| No deployment/config evidence | No deployment directory/address; `PAYCHAIN_CONTRACT_ADDRESS` defaults empty; local `.env` empty | Integration cannot run against a configured contract; deployment requires explicit approval/credentials |
| No frontend contract write UX | Wallet only reads balance/network; no deposit/release/claim/explorer transaction UI | Employer/worker cannot perform or verify on-chain actions |
| Privacy/security gaps | SQLite PII/payroll snapshots unencrypted; dev JWT fallback; JWT in web `localStorage`; no password reset/lockout; npm advisories | Must be addressed before real/funded or UAT deployment; RA 10173/legal review outstanding |
| No approved thesis/legal inputs | Placeholder thesis README; no approved rules/architecture/evaluation | M3 scope, compliance, and acceptance cannot be finalized |

## 6. Adviser / Architecture Decisions (D1–D7) — Team Proposals Pending Confirmation

Full details are in [DECISIONS.md](./DECISIONS.md) and [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md). Team proposals were recorded 2026-12-20; all require written adviser confirmation and remain `NEEDS_REVIEW`:

| ID | Decision | Team proposal (pending confirmation) | M3 impact / conflict |
|---|---|---|---|
| D1 | Permissioned Layer-2/consortium vs public Polygon Amoy | Retain Polygon Amoy testnet; consider permissioned only if required | Thesis Ch I–II describes permissioned L2/consortium; affects network, privacy, RPC, deployment, benchmarking |
| D2 | Worker custody/signing model | Worker-controlled self-custodial internal wallet; keys on device; backend stores public address only | Thesis mentions custodial/auto-generated accounts for unbanked workers; affects onboarding, recovery, signing, security review |
| D3 | Expo Web vs separate React web portal; native requirements | Unified Expo/React Native app with Expo Web portal | Thesis references React/React Native layers; affects frontend scope and UAT |
| D4 | RA 10361 §25 "in cash" vs crypto/escrow; payment vs record | Transparent/tamper-evident payroll records; salary paid separately; no crypto settlement | Conflicts with thesis escrow/fund-release/disbursement text and RQs; affects legal framing, contract semantics, evaluation |
| D5 | Thesis R1/R3/R4 wording/rates | Correct outdated figures/descriptions using laws, official schedules, current NWPC orders; region/effective-date aware with sources; legal review subject to adviser | Thesis R1 ₱6,500 vs rule engine ₱7,800 (NCR-DW-06 as of 2026-11-26); R3/R4 wording; affects rules/disclosures |
| D6 | Approved thesis materials, evaluation methodology, data privacy/ethics, deliverables/deadline | Finalize materials/evaluation/privacy/ethics/deliverables; target completion 2027-04-03 (reconcile earlier March 2027) | Only Ch I–II draft available; no Ch III–V/instruments/ethics approvals; evaluation plan assumes escrow benchmarks and real participant held-out data |
| D7 | Escrow/RBAC design and asset | Ledger-based initial scope; employer authorizes records; worker verifies/acknowledges receipt; employer/worker/limited admin roles; escrow/asset transfers/institutional roles out of initial scope unless approved | Conflicts with thesis escrow, DOLE/Barangay roles, multi-signature dispute resolution, dual confirmation, auto account creation; determines contract/ABI/backend/frontend/tests |

Additional pending inputs: specific adviser requirements/related studies, final deadline confirmation, must-have scope/cut list, UAT recruitment/instruments/ethics/data-privacy approvals, NCR-only evaluation vs all-region engine confirmation, defense schedule/rubric, and revised benchmarking/evaluation plan if ledger-only scope is approved.

## 7. Conditional M3 Vertical Slice Design (Proposed, Not Approved)

The following is a planning sketch only; it must not be implemented until D1–D7 are confirmed and approved. It is not a confirmed requirement or design decision.

### If ledger-only proposal (D4/D7) is approved

- **Record creation:** Employer creates employee/payroll run; backend computes salary/contributions, runs R1–R8 + Naive Bayes gate, persists the snapshot, and prepares a payroll record for the employer to authorize.
- **Authorization/recording:** Approved roles authorize the record; avoid storing unnecessary PII on-chain. If D2/D7 define an employer write path, document who signs and how keys are handled; otherwise keep chain interaction read-only and record only a hash/reference.
- **Worker verification and acknowledgement:** Worker independently verifies the record and acknowledges receipt (on-chain or off-chain as approved). Define exactly what acknowledgement proves and how duplicates/replays are handled.
- **Receipt/evidence:** Persist transaction hash/status or off-chain audit evidence, link to payroll run, and expose verification/status in UI.
- **Failure handling:** Cover RPC/DB errors, retries/idempotency, and reconciliation between SQLite and chain/audit records.
- **Privacy:** Apply approved selective disclosure/role visibility and avoid unnecessary PII on-chain.

### If escrow/transfer scope is retained

- **Funding/accounting:** Employer funds an escrow balance (per-employer accounting; avoid public employee names on-chain).
- **Authorization/approval:** Apply approved role checks and any required worker attendance/dual confirmation; only approved roles can authorize release.
- **Release/claim:** Implement the approved model (push release and/or worker claim) with accurate state/events, authorization, insufficient-funds handling, reentrancy protection if external calls/transfers are introduced, and idempotency/receipt handling.
- **Receipt/evidence and failure handling:** Persist tx hash/status/block receipt, link to payroll run, handle RPC errors/reverts/retries/reconciliation.
- **Privacy:** Apply approved selective disclosure and avoid unnecessary PII on-chain.

## 8. RBAC and Role Requirements

Current state:

- Backend roles: `employer`, `worker` (public registration); `admin`, `dole`, `barangay` reserved read-only roles, not self-registerable and not provisionable.
- Route checks: employer owns employees/payroll runs; worker sees own linked employee profile/runs; read-only roles can read employee/payroll data.
- Contract: only `owner` authorization; no role registry or per-employer authorization.
- Wallet: per-user client storage; backend stores public address only.

Minimum M3 RBAC work (subject to D7 approval):

1. Define and approve a role/permission matrix. Team proposal: employer, worker, and limited administrative roles; DOLE/Barangay and other institutional roles only if approved.
2. Define provisioning/onboarding for privileged/read-only roles; do not allow self-registration as admin/DOLE/Barangay.
3. Align off-chain route checks with approved role matrix and add tests for allowed/forbidden actions.
4. Implement on-chain authorization only as approved (e.g., owner/admin role management, employer-scoped record authorization, worker acknowledgement) and test unauthorized callers.
5. Ensure worker sees only authorized payslips/history; employer sees only own employees/runs; audit privileged actions.
6. Implement worker record verification and acknowledgement as approved; add dual-confirmation attendance only if confirmed in scope.

## 9. Required Implementation Work and Dependencies

Mapped to [ROADMAP.md](./ROADMAP.md) M3 tasks:

| Task | Work | Dependency / status |
|---|---|---|
| M3-T01 | Verify current ledger baseline | Done (`VERIFIED`) |
| M3-T02 | Confirm network, ledger/escrow scope, custody/signing, RBAC design | Team proposals recorded 2026-12-20; awaiting written adviser confirmation (`NEEDS_REVIEW`) |
| M3-T03 | Add migrations and schema for approved ledger/RBAC/acknowledgement (or escrow) state | `NOT_STARTED`; align with approved design |
| M3-T04 | Implement approved contract lifecycle, events, ABI, on-chain RBAC | Blocked by M3-T02; if ledger-only approved, escrow/transfer work is out of initial scope |
| M3-T05 | Implement approved backend custody/signing, write path, receipts, idempotency, reconciliation | Blocked by M3-T02 |
| M3-T06 | Implement approved role provisioning and worker acknowledgement/attendance confirmation if confirmed | Blocked by scope decisions |
| M3-T07 | Frontend record/verify/acknowledge (or deposit/release/claim) UX and transaction status/explorer | Blocked by contract/backend design |
| M3-T08 | Approved network deployment/config/address/ABI/evidence | Blocked; requires explicit approval/credentials |
| M3-T09 | Independent contract/ledger security review/static analysis | `NOT_STARTED`; depends on implementation |
| M3-T10 | If ledger-only approved, formally re-baseline M3, contract semantics, thesis text, and evaluation/benchmarking plan | Blocked by written adviser confirmation (D4/D7); R18 |

Architecture-independent fixes that can proceed safely while blocked: stale Home copy, backend `employeeBalances` ABI omission, Expo dependency alignment/audit remediation, migrations/config/auth hardening, and test expansion (see M5-T06/M5-T11 and [CURRENT_STATUS.md](./CURRENT_STATUS.md)).

## 10. Test, Security, Privacy, and Compliance Plan

### Testing

- **Contract:** Solidity unit/fuzz tests for the approved contract semantics — if ledger-only: record authorization, accurate events/state, worker acknowledgement, invalid inputs, unauthorized callers, duplicate/replay handling, ownership/role changes; if escrow/transfers retained: escrow accounting, deposit, release/claim/withdraw, insufficient funds, reentrancy/security. Mocha integration tests for ABI/events.
- **Backend:** unit/mocked-provider tests for signing/write/receipt/error paths, idempotency, retries, reconciliation, role provisioning, and route authorization; add tests for currently untested ML scoring/config routes.
- **Frontend:** tests for auth/account/payroll/payslip flows, wallet/transaction status, error/loading/empty states; web/native validation as approved.
- **End-to-end:** API + DB + local/mock chain + UI (where practical) covering success, manual review, revert/RPC failure (or record/acknowledgement failure), unauthorized access, and receipt/acknowledgement persistence. If ledger-only, do not claim fund transfer; benchmark approved ledger operations only.

### Security and Privacy

- Complete RA 10173 data-handling review; protect PII/payroll snapshots/wallet addresses at rest; define retention/access controls.
- Review wallet/JWT threat model: web `localStorage` XSS risk, encrypted keystore password boundary, native SecureStore, token handling; remove development JWT fallback and require production secrets.
- Add password reset/email verification/account lockout and migration-based schema management before real/UAT deployment.
- Perform independent contract security review/static analysis; document threat model, authorization, custody, and findings before any funded deployment. If ledger-only, focus on record integrity, access control, and acknowledgement semantics; do not describe it as escrow/payment.
- Resolve or explicitly accept npm advisories under scoped override policy; verify Expo dependency alignment and multiple-lockfile issue.

### Legal/Compliance

- Obtain adviser/legal review of NWPC wage orders, SSS/PhilHealth/Pag-IBIG/tax logic, deduction caps, SIL presentation, and RA 10361 §25 "in cash" interpretation. If ledger-only scope is approved, align thesis wording so the system is described as a payroll record, not salary settlement; salary is paid separately.
- Correct thesis R1/R3/R4 wording/rates and keep disclaimers explicit; do not present rule outputs as legal advice/certification.
- Do not deploy to a public network or use real funds without explicit approval; use testnet only after approval and never commit secrets/private keys.

## 11. Entry/Exit Criteria and Recommendation

### Entry Criteria to Unblock M3

- [ ] D1–D7 confirmed in writing and recorded in `DECISIONS.md` with adviser source/date.
- [ ] Approved thesis/architecture materials stored under `docs/thesis/` (including required chapters/diagrams/evaluation instruments) and reconciled with D1–D7.
- [ ] Approved role/permission matrix, ledger or escrow lifecycle, custody model, network, and privacy/selective-disclosure design.
- [ ] Written legal/compliance interpretation and plan for RA 10361 §25 / RA 10173 review, including ledger-only framing if approved.
- [ ] Explicit approval/credentials plan for any testnet deployment; no real funds.
- [ ] Agreed M3 test/security acceptance criteria and environment (local/mock chain vs approved testnet), plus revised evaluation/benchmarking plan for the approved scope.

### Exit Criteria for M3

- [ ] Approved contract/ledger semantics and RBAC implemented with accurate state/events and passing unit/fuzz/integration tests (no misleading `SalaryDisbursed`/`disbursed=false` semantics).
- [ ] Backend/frontend/contract ABIs and network config aligned; write path persists verified tx hashes/receipts/status (or approved audit evidence) with failure/idempotency handling.
- [ ] Approved role provisioning and authorization enforced/tested across backend/frontend/contract; worker record verification/acknowledgement implemented; dual confirmation implemented only if in scope.
- [ ] Migrations and privacy/security controls implemented; legal/security reviews documented or accepted.
- [ ] Approved deployment/config evidence recorded (or deployment explicitly out of scope).
- [ ] End-to-end tests cover success, manual review, failure, unauthorized access, and receipt/acknowledgement persistence.

### Recommendation

Keep M3 `BLOCKED` until the adviser confirms D1–D7 in writing and the thesis scope/evaluation are reconciled with the chosen ledger or escrow model. Send [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md) for sign-off and place approved thesis materials under `docs/thesis/`. In parallel, perform only architecture-independent fixes and tests (M5-T06/M5-T11) that do not prejudge D1–D7. Do not describe current payroll runs as paid, do not deploy, and do not claim escrow/RBAC or ledger-acknowledgement completion until the entry and exit criteria above are satisfied with evidence.
