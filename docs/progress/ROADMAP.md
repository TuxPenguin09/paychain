# Roadmap

- **Last updated:** 2026-12-24
- **Status labels:** `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `IMPLEMENTED`, `VERIFIED`, `NEEDS_REVIEW`, `DEFERRED` (definitions in [README.md](./README.md)).
- **Scope caveat:** No approved thesis proposal, requirements, evaluation plan, or adviser sign-off is present in the repository. Team proposals for D1–D7 were recorded 2026-12-20 (pending written adviser confirmation) and conflict with parts of the available thesis draft (Chapters I–II only). Items dependent on those inputs are marked `BLOCKED` or `NEEDS_REVIEW`; they are not treated as approved requirements.

## Roadmap Summary

| ID | Milestone | Status | Key evidence / blocker |
|---|---|---|---|
| M0 | Academic and Architecture Decisions | `IN_PROGRESS` (partially blocked) | Team proposals for D1–D7 recorded 2026-12-20; awaiting written adviser confirmation. Thesis draft Ch I–II reviewed; conflicts recorded (R18); no approved thesis materials in repository |
| M1 | Green Baseline | `VERIFIED` | Backend 71 tests + `pip-audit` clean; contracts 29 tests; frontend typecheck/lint/31 tests + web export pass; residual dependency drift tracked under R09/M5 |
| M2 | Compliance Engine + Rule-Based R1–R8 | `NEEDS_REVIEW` | All-region wage orders, statutory calculations, R1–R8 and gate implemented/tested; legal/adviser review and R1/R3/R4 corrections pending |
| M3 | Escrow Vertical Slice + RBAC | `BLOCKED` | Proposed re-baseline to ledger record + RBAC (no escrow/transfers) pending adviser approval; current contract ledger-only, no chain write path/deployment |
| M4 | Dual-Classifier Anomaly Gate | `IMPLEMENTED` | Gate integrated/tested; models synthetic-only; evaluation and extra-model scope review pending |
| M5 | Testing, UAT, Benchmarking, and Thesis Completion | `IN_PROGRESS` | Baseline verification done; coverage/E2E, UAT, benchmarking, deployment, security/privacy review, and thesis deliverables pending/blocked |

---

## M0 — Academic and Architecture Decisions

- **Status:** `IN_PROGRESS` (partially blocked — team proposals pending written adviser confirmation)
- **Description:** Confirm the approved academic scope and architecture decisions that govern ledger/escrow, RBAC, network, custody, compliance interpretation, and evaluation. Maintain the evidence-based tracker.
- **Objectives:**
  - Place approved thesis materials under `docs/thesis/` and obtain written adviser confirmation for D1–D7.
  - Record decisions with source/date before architecture-dependent implementation.
  - Keep progress documentation current and truthful.
- **Deliverables:** Approved thesis source materials; recorded adviser-confirmed decisions D1–D7; maintained tracker/decision log/roadmap/risks/changelog.
- **Acceptance criteria:**
  - Approved thesis materials are present and referenced.
  - D1–D7 are confirmed in writing and recorded in [DECISIONS.md](./DECISIONS.md) with evidence/date.
  - Scope, roles, network, custody, asset/ledger, evaluation, and legal interpretation are confirmed in writing and reconciled with the thesis.
  - Progress docs remain synchronized with verified evidence.
- **Dependencies:** Adviser/team inputs; no technical dependency for documentation work.
- **Evidence:** Tracker and decision log established 2026-12-20; team proposals for D1–D7 recorded and [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md) drafted 2026-12-20. No written adviser confirmation yet.
- **Blockers:** Written adviser confirmation of D1–D7; thesis scope conflicts (R18); R02, R03, R04, R14.

| ID | Task | Status | Evidence / Notes |
|---|---|---|---|
| M0-T01 | Establish/update progress tracker (`README`, `CURRENT_STATUS`, `ROADMAP`, `DECISIONS`, `CHANGELOG`, `MILESTONE_3_READINESS`) and root `AGENTS.md` instructions. | `VERIFIED` | Canonical docs written 2026-12-20; old duplicate tracking files consolidated; root `AGENTS.md` updated; adviser decision memo added. |
| M0-T02 | Obtain/confirm approved thesis version and place proposal, objectives, scope, requirements, Chapters 3–5, adviser comments, approved diagrams, and evaluation instruments under `docs/thesis/`. | `IN_PROGRESS` | Draft Chapters I–II (53 pages) reviewed from private local materials 2026-12-20; only placeholder `docs/thesis/README.md` in repo; no Chapters III–V, adviser approval, or instruments. |
| M0-T03 | Decide network/architecture: permissioned Layer-2/consortium vs public Polygon Amoy (D1). | `NEEDS_REVIEW` | Team proposal 2026-12-20: retain Polygon Amoy testnet; consider permissioned only if required. Thesis Ch I–II mentions permissioned L2/consortium; awaiting written adviser confirmation. |
| M0-T04 | Decide worker custody/signing model: non-custodial, embedded, or custodial/auto-generated account; backend/relayer/custodian responsibilities (D2). | `NEEDS_REVIEW` | Team proposal: worker-controlled self-custodial internal wallet; backend stores public address only. Thesis mentions custodial/auto-generated accounts for unbanked workers; awaiting adviser confirmation. |
| M0-T05 | Decide platform/scope: whether Expo Web satisfies the React web-portal requirement, native mobile requirements, all-region engine vs NCR evaluation, must-have scope, UAT/ethics approvals, deadline (D3, D6). | `NEEDS_REVIEW` | Team proposal: unified Expo/React Native with Expo Web portal; target completion 2027-04-03 (reconcile earlier March 2027). Awaiting adviser confirmation. |
| M0-T06 | Confirm legal/compliance interpretation: RA 10361 §25 "in cash" vs crypto/escrow, and correct thesis R1/R3/R4 wording/rates with adviser/legal review (D4, D5). | `NEEDS_REVIEW` | Team proposal: ledger records not crypto settlement; correct statutory descriptions/figures with official sources, region/effective-date aware; legal wording subject to adviser review. Thesis R1 still shows ₱6,500 vs ₱7,800 in rule engine. Awaiting confirmation. |
| M0-T07 | Confirm ledger/escrow/RBAC design and asset: ledger vs escrow, MATIC vs ERC-20/stablecoin, roles/permissions, dual-confirmation attendance, privacy/explorer requirements (D7). | `NEEDS_REVIEW` | Team proposal: ledger-based initial scope; employer authorizes records; worker verifies/acknowledges receipt; employer/worker/limited admin roles; escrow/asset transfers/additional institutional roles out of scope unless approved. Conflicts with thesis escrow/DOLE/Barangay text; awaiting confirmation. |
| M0-T08 | Record adviser-confirmed decisions, reconcile thesis scope/evaluation, and update roadmap/readiness report/thesis docs. | `NOT_STARTED` | Blocked by written confirmation of M0-T02 through M0-T07. |

---

## M1 — Green Baseline

- **Status:** `VERIFIED`
- **Description:** Independently verify that the existing prototype's test/build baseline is reproducible and record discrepancies from historical claims.
- **Objectives:** Run current backend, contract, and frontend checks; record exact commands/results; identify what is implemented versus merely claimed.
- **Deliverables:** Reproducible baseline evidence in `CURRENT_STATUS.md` and `CHANGELOG.md`.
- **Acceptance criteria:**
  - Backend tests and dependency audit run with recorded results.
  - Contract tests run and ledger-only behavior is verified.
  - Frontend typecheck, lint, Node tests, and a web export run with recorded results.
  - Discrepancies from historical 2026-12-02 claims are documented.
  - Residual dependency/audit/copy issues are recorded as risks/debt rather than hidden.
- **Dependencies:** Existing repository state; no architecture decision required.
- **Evidence:** Executed 2026-12-20 (details in [CURRENT_STATUS.md](./CURRENT_STATUS.md)).
- **Blockers:** None for baseline verification. Residual dependency/audit drift is open under R09/M5-T06 and does not change the verified test/build baseline.

| ID | Task | Status | Evidence / Notes |
|---|---|---|---|
| M1-T01 | Verify backend API/auth/models/payroll/wallet/rule/ML baseline. | `VERIFIED` | `unittest discover`: 71 passed, exit 0; `pip-audit`: no known vulnerabilities, exit 0; source inspected. |
| M1-T02 | Verify current ledger contract behavior, access control, and tests. | `VERIFIED` | `npx hardhat test`: 29 passing (14 Solidity, 15 Mocha); build/typecheck clean; source confirms no MATIC transfer. |
| M1-T03 | Verify frontend screens, internal wallet, API clients, static checks, tests, and web export. | `VERIFIED` | `tsc --noEmit` exit 0; `npm run lint` exit 0; 31 Node tests pass; `expo export --platform web` exit 0 with `@noble/hashes` warning. Expo/audit drift recorded. |
| M1-T04 | Reconcile historical baseline claims and record verified discrepancies. | `VERIFIED` | `CURRENT_STATUS.md` and `CHANGELOG.md` record 2026-12-20 results vs 2026-12-02 claims. |

---

## M2 — Compliance Engine + Rule-Based R1–R8

- **Status:** `NEEDS_REVIEW`
- **Description:** Implement and verify Philippine domestic-worker payroll calculations, all-region wage orders, and the R1–R8 statutory rule gate; obtain legal/adviser review before treating outputs as compliant.
- **Objectives:**
  - Support all 17 regions with NWPC domestic-worker wage orders and area-class tiers where applicable.
  - Compute SSS, PhilHealth, Pag-IBIG, withholding tax, deduction caps, 13th month, and SIL.
  - Implement R1–R8 with explicit missing-data flags and the dual-classifier combination rule.
  - Persist payroll-run snapshots and payslip data.
- **Deliverables:** Rule engine, API endpoints, payroll persistence, payslip snapshot, tests, and documented legal-review status.
- **Acceptance criteria:**
  - Wage orders resolve for every region and reject dates before verified orders.
  - Statutory calculations and R1–R8 behavior are covered by passing tests with cited sources/effective dates.
  - Adviser/legal review is documented and thesis rule wording/rates are reconciled.
  - Payroll runs persist exact salary/rule/ML snapshots; no funds are represented as released.
- **Dependencies:** M0-T06 (legal interpretation and thesis rule corrections); M0-T02 (approved source materials).
- **Evidence:** Implementation and tests verified 2026-12-20; legal/adviser review and R1/R3/R4 wording corrections remain pending.
- **Blockers:** D4/D5, R04; no legal certification exists.

| ID | Task | Status | Evidence / Notes |
|---|---|---|---|
| M2-T01 | Implement NWPC domestic-worker wage orders for all 17 regions with area classes and `as_of` handling. | `VERIFIED` | `WAGE_ORDERS` covers 17 regions; tests verify every region resolves, cities/other tiers, and unknown-region rejection. Data verified as of 2026-11-26; legal review pending. |
| M2-T02 | Implement statutory contributions, withholding tax, 20% authorized-deduction cap, 13th month, and SIL calculation. | `NEEDS_REVIEW` | Code and tests exist; adviser/legal review of rates, thresholds, and SIL presentation (informational amount only) remains open. |
| M2-T03 | Implement R1–R8 classifier and `combine_gate()` requiring both rule and Naive Bayes pass. | `VERIFIED` | Source and tests confirm R1–R8, missing-data flags, PASS/FLAG, MANUAL_REVIEW, PENDING_ML behavior. Rule wording corrections remain under M2-T05. |
| M2-T04 | Persist payroll runs and expose saved payslip snapshot. | `VERIFIED` | Backend tests cover payroll creation/role access/snapshot; payslip screen source reads saved run. No browser/device UI runtime E2E. |
| M2-T05 | Obtain adviser/legal review and correct thesis R1/R3/R4 wording/rates (e.g., current NCR domestic-worker rate vs outdated thesis rate). | `BLOCKED` | No legal review or approved corrections in repository; depends on M0-T06. |

---

## M3 — Escrow Vertical Slice + RBAC (proposed re-baseline: Ledger Record + RBAC)

- **Status:** `BLOCKED`
- **Proposed re-baseline (2026-12-20, pending written adviser approval):** Team proposals D4/D7 retain a ledger-only payroll-record workflow: employer authorizes records, worker verifies and acknowledges receipt, roles limited to employer/worker/limited admin, with escrow/asset transfers/additional institutional roles out of initial scope. The milestone title is retained for continuity until the adviser confirms; if approved, this milestone should be formally renamed/re-baselined to a ledger-record + RBAC vertical slice, and thesis/evaluation wording must be revised (R18).
- **Description:** Implement the approved escrow/payment or ledger-record lifecycle and role-based access control across contract, backend, database, and frontend, with custody/signing, deployment, and security verification.
- **Objectives:**
  - Obtain written confirmation of D1/D2/D7 and approval for network, ledger/escrow, custody, roles, and privacy.
  - Implement approved ledger/escrow behavior only as confirmed (if ledger-only: accurate record/acknowledgement events and state; no escrow or transfers).
  - Implement provisioning/authorization for employer, worker, and approved limited admin roles; additional institutional roles only if confirmed.
  - Add database migrations, receipt/acknowledgement persistence, and end-to-end verification; dual-confirmation attendance only if confirmed in scope.
- **Deliverables:** Approved architecture/scope decision; migrated schema; approved contract/ABI; backend write/receipt path; frontend flows; deployment evidence; security review.
- **Acceptance criteria:**
  - Approved network/ledger/RBAC design is recorded before implementation.
  - Contract lifecycle matches approved semantics and emits accurate events/state; tests cover authorization, invalid inputs, security, and the approved record/acknowledgement (or release/claim) paths.
  - Backend/frontend/contract ABIs and network config match; chain writes persist verified transaction hashes/receipts/status.
  - Approved role provisioning and worker acknowledgement (and dual confirmation only if confirmed in scope) are implemented and tested.
  - No private keys/secrets handled outside the approved custody design; privacy/legal review addressed.
  - Approved deployment/config evidence is recorded, or deployment is explicitly documented as out of scope.
- **Dependencies:** M0-T03/T04/T05/T06/T07; M2-T05; approved credentials for any deployment.
- **Evidence:** Current ledger-only contract and tests verified (M3-T01); team proposals D1–D7 recorded 2026-12-20 but awaiting written adviser confirmation; no approved architecture; escrow/RBAC work not started. Full assessment: [MILESTONE_3_READINESS.md](./MILESTONE_3_READINESS.md).
- **Blockers:** Written adviser confirmation of D1–D7; R01, R02, R04, R10, R11, R12, R14, R18.

| ID | Task | Status | Evidence / Notes |
|---|---|---|---|
| M3-T01 | Verify current contract/ledger baseline and document that no funds move. | `VERIFIED` | 29 tests pass; source confirms `recordSalary` stores `disbursed=false` and transfers no MATIC; no escrow/claim/withdraw. |
| M3-T02 | Confirm network, ledger/escrow scope, custody/signing, and RBAC decisions (D1/D2/D7). | `NEEDS_REVIEW` | Team proposals recorded 2026-12-20; awaiting written adviser confirmation; no approved architecture. |
| M3-T03 | Add database migrations and schema for approved ledger/RBAC/acknowledgement (or escrow) state. | `NOT_STARTED` | `create_app()` uses `db.create_all()`; no migrations. |
| M3-T04 | Implement approved contract lifecycle, events, ABI, and on-chain RBAC. | `BLOCKED` | Pending D7. If ledger-only approved, escrow/transfer work is out of initial scope; implement accurate record/acknowledgement events/state and remove misleading disbursement semantics only after approval. |
| M3-T05 | Implement approved backend custody/signing, chain write path, receipt verification, idempotency, retries, and SQLite↔chain reconciliation. | `BLOCKED` | Pending D2/D7; current `Web3Service` is read-only; no signer or transaction persistence. If ledger-only, write path covers record/acknowledgement/receipt, not fund transfer. |
| M3-T06 | Implement approved role provisioning and worker acknowledgement/attendance confirmation if confirmed in scope. | `BLOCKED` | Roles reserved/read-only without provisioning; payroll attendance auto-generated; proposed scope includes worker receipt acknowledgement, while DOLE/Barangay and dual attendance confirmation require adviser confirmation. |
| M3-T07 | Implement frontend record/verify/acknowledge (or deposit/release/claim) UX, transaction status/explorer, and wallet integration for approved flows. | `BLOCKED` | Depends on M3-T02/T04/T05; current frontend has no contract calls. Proposed ledger scope excludes deposit/release/claim UI. |
| M3-T08 | Deploy to approved network (if in scope), configure address/ABI, and record owner/transaction/evidence. | `BLOCKED` | No deployment record; contract address defaults empty; public-network deployment requires explicit approval/credentials. |
| M3-T09 | Perform independent contract/ledger security review or static analysis and resolve/accept findings. | `NOT_STARTED` | Depends on M3-T04; no audit/static-analysis report exists. |
| M3-T10 | If ledger-only proposal approved, formally re-baseline M3 scope, contract semantics, thesis RQ2/RQ3/architecture text, and evaluation/benchmarking plan (replace funding/locking/release benchmarks with approved ledger operations). | `BLOCKED` | Pending written adviser confirmation of D4/D7; thesis Ch I–II currently describes escrow, fund release, and funding/locking/release benchmarking. |

---

## M4 — Dual-Classifier Anomaly Gate

- **Status:** `IMPLEMENTED`
- **Description:** Verify the R1–R8 + Naive Bayes gate and its models, align the ML feature set/scope with approved requirements, and produce valid evaluation evidence rather than relying on synthetic training metrics.
- **Objectives:**
  - Keep the gate fail-safe: both classifiers must pass; missing model never auto-approves.
  - Confirm which ML models are actually required; avoid unconfirmed scope expansion.
  - Evaluate on thesis-appropriate data with documented metrics, baselines, and limitations.
- **Deliverables:** Verified gate integration; model/feature mapping; reproducible training/evaluation scripts and saved results; adviser-confirmed scope.
- **Acceptance criteria:**
  - Gate integration is covered by tests for PASS, MANUAL_REVIEW, PENDING_ML, and anomaly handling.
  - Required model features match approved specification and artifacts are reproducible.
  - Evaluation metrics (e.g., accuracy, precision, recall, F1) come from an approved/held-out dataset with documented limitations, not synthetic training data alone.
  - Unneeded models are confirmed or removed/deferred with adviser approval.
- **Dependencies:** M0-T02/T05 (approved ML scope/evaluation), M2 (rule engine), approved data/ethics for evaluation.
- **Evidence:** Gate and model artifacts inspected/executed 2026-12-20; synthetic sanity check only (accuracy 0.9575, precision 0.9701, recall 0.8125, F1 0.8844 on generated synthetic holdout). Not thesis evaluation.
- **Blockers:** No approved evaluation plan/data; scope of four extra models unconfirmed; R05.

| ID | Task | Status | Evidence / Notes |
|---|---|---|---|
| M4-T01 | Implement payroll anomaly Naive Bayes model with the eight specified features (`wage_amount`, `hours_logged`, `sss_deduction`, `philhealth_deduction`, `pagibig_deduction`, `submission_hour`, `wage_variance`, `hours_variance`). | `IMPLEMENTED` | `ml_service.py` and `train_payroll_anomaly.py` use these features; local `.joblib` artifact loads and predicts. Trained on synthetic data only; artifact gitignored. |
| M4-T02 | Integrate R1–R8 + Naive Bayes gate into payroll/validate-payout flow with fail-safe behavior. | `VERIFIED` | Backend tests pass for compliant PASS, rule/ML review, sparse attendance, and missing to_address; `combine_gate` returns PENDING_ML if model unavailable; no funds move. |
| M4-T03 | Confirm scope of additional models (`FraudDetector`, `EmployerRiskScorer`, `EmployeeRiskScorer`, `ContractClassifier`) or cut/defer them. | `NEEDS_REVIEW` | All four exist and load from synthetic artifacts; not confirmed in approved repository requirements; scoring routes lack dedicated tests. |
| M4-T04 | Evaluate models on approved/held-out data and document accuracy/precision/recall/F1, baselines, and limitations. | `BLOCKED` | Requires approved evaluation plan/data/ethics (M0/M5); current evidence is synthetic only and must not be presented as thesis evaluation. |
| M4-T05 | Commit reproducible evaluation evidence (dataset description, splits, metrics, confusion matrices/logs) in an approved location. | `NOT_STARTED` | Training scripts exist; no saved evaluation results/confusion matrices in repository. |

---

## M5 — Testing, UAT, Benchmarking, and Thesis Completion

- **Status:** `IN_PROGRESS`
- **Description:** Expand verification from unit tests to coverage, integration/E2E, approved UAT, contract gas/latency benchmarking, deployment/config evidence, security/privacy review, and final thesis deliverables.
- **Objectives:**
  - Close test coverage gaps and add end-to-end/failure-path tests for approved flows.
  - Execute approved UAT and benchmarking with documented results.
  - Resolve or explicitly accept security/privacy/dependency findings.
  - Complete approved thesis chapters, diagrams, and defense materials using verified evidence only.
- **Deliverables:** Coverage/test evidence; integration/E2E tests; UAT and benchmarking results; security/privacy review; deployment evidence if in scope; thesis chapters/diagrams/defense materials; final regression record.
- **Acceptance criteria:**
  - Evaluation/UAT methodology, participants, instruments, metrics, and thresholds are approved in writing.
  - Critical success/failure/authorization paths are covered by automated tests and recorded results.
  - Benchmarking reports actual measured results (e.g., gas/latency mean and standard deviation) with environment/limitations.
  - Security/privacy/legal reviews and dependency audits are documented/resolved or explicitly accepted.
  - Thesis materials contain only verified claims and disclose ledger-only status, synthetic ML, legal-review status, and limitations.
  - Final regression evidence is recorded.
- **Dependencies:** M0, M2-T05, M3, M4-T04; approved participants/ethics/schedule.
- **Evidence:** Baseline verification done (M5-T01); all other deliverables pending or blocked.
- **Blockers:** R02, R03, R04, R05, R08, R09, R10, R14, R17.

| ID | Task | Status | Evidence / Notes |
|---|---|---|---|
| M5-T01 | Record reproducible baseline checks and discrepancies. | `VERIFIED` | See [CURRENT_STATUS.md](./CURRENT_STATUS.md) and [CHANGELOG.md](./CHANGELOG.md) (2026-12-20). |
| M5-T02 | Establish coverage baseline and close unit-test gaps (ML scoring routes, `/api/contract/info` paths, frontend auth/employee/payroll/payslip flows). | `NOT_STARTED` | Test counts known; coverage not measured; identified routes/screens untested. |
| M5-T03 | Add integration/E2E tests (API + DB + local/mock chain + UI where practical) including failure paths. | `NOT_STARTED` | No cross-system/E2E suite; write-path tests blocked by M3. |
| M5-T04 | Execute approved UAT with participants, instruments, and ethics/data-privacy approvals. | `BLOCKED` | No approved plan/instruments/ethics/recruitment evidence in repository. |
| M5-T05 | Benchmark approved contract operations (e.g., gas and latency mean/std dev); if ledger-only scope approved, benchmark approved ledger/acknowledgement operations instead of funding/locking/release. | `BLOCKED` | Depends on M3 scope/implementation and approved network/harness; thesis Ch II currently describes funding/locking/release benchmarking, which conflicts with D4/D7 ledger-only proposal. |
| M5-T06 | Remediate dependency/Expo drift and stale UI/documentation claims; resolve/accept npm advisories via scoped overrides. | `NOT_STARTED` | `expo install --check` exit 1 (7 packages); `expo-doctor` 18/20 (multiple lock files/version mismatches); npm audits 6 moderate (contracts)/1 moderate (frontend); Home copy stale; root/subproject docs retain 2026-12-02 claims. |
| M5-T07 | Complete security/privacy/legal review: RA 10173 data handling, wallet/JWT threat model, auth hardening, contract review, wage/contribution legal review. | `BLOCKED` | No formal review/approval; unencrypted SQLite, JWT web `localStorage`, dev JWT fallback, no password reset/lockout, no migrations; depends on M2/M3/M0. |
| M5-T08 | Deploy/configure approved testnet and record address/ABI/transaction evidence (if in scope). | `BLOCKED` | No deployment/address; requires explicit approval and credentials. |
| M5-T09 | Produce approved thesis Chapters 4–5, diagrams, and defense materials from verified evidence. | `BLOCKED` | Missing approved Chapters 3–5/outline, evaluation results, and adviser schedule. |
| M5-T10 | Run final regression suite and record evidence. | `NOT_STARTED` | Depends on completion of M0/M3/M5 work. |
| M5-T11 | Fix architecture-independent defects (backend `employeeBalances` ABI omission, stale Home copy, production config fail-fast, migrations, auth hardening). | `IN_PROGRESS` | Added ABI getter and focused regression tests on 2026-12-24. Test execution is pending because the project venv interpreter failed to start and system Python lacks dependencies. Remaining listed defects are open. |

---

## Cross-Milestone Dependencies

- **M0 blocks M3** (network, custody, escrow/RBAC, asset, legal interpretation) and **M2-T05/M4-T04/M5** (legal review, evaluation, thesis completion).
- **M2 and M4** are integrated in the current backend gate but need adviser/legal/evaluation review.
- **M3** blocks write-path integration, gas/latency benchmarking, deployment evidence, and final end-to-end release verification.
- **M5** consumes verified evidence from all prior milestones; it must not invent results or mark deliverables complete from documentation alone.
