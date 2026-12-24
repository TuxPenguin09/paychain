# PayChain Progress Tracking

- **Project:** PayChain — transparent payroll records and statutory checks for Filipino *kasambahay* (domestic workers), with a thesis target of **Polygon Amoy testnet** (Chain ID 80002).
- **Last verified:** 2026-12-24 (backend ABI regression tests and backend suite rerun)
- **Overall status:** `IN_PROGRESS`
- **Source of truth:** This directory records verified repository evidence, milestone status, decisions, blockers, and remaining work. Historical claims in the root/subproject READMEs and `AGENTS.md` files are context only until re-verified.

## Current Scope Caveat

The repository currently contains an off-chain payroll validation/persistence workflow, a compliance/rule engine, five synthetic-trained Naive Bayes classifiers, an internal self-custodial wallet, and a **ledger-only** smart contract. The contract records salary entries but **does not transfer MATIC**, and payroll runs stop at `APPROVED_PENDING_RELEASE` with `release.executed = false`.

On **2026-12-20** the team recorded proposals for all seven adviser/architecture decisions (D1–D7) in [DECISIONS.md](./DECISIONS.md): retain Polygon Amoy testnet, worker self-custodial wallet, Expo Web portal, ledger-only payroll records with salary paid separately, corrected statutory rules with sources, and employer/worker/limited-admin roles with escrow and additional institutional roles out of initial scope. These are **proposals pending written adviser confirmation**, not approved decisions. They also conflict in several places with the available thesis draft (Chapters I–II only), which describes a permissioned L2/consortium, escrow lock-and-release, direct salary transfers, and DOLE/Barangay roles. See [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md) and risk R18.

No approved thesis proposal, chapters, requirements, evaluation instruments, or adviser sign-off are present in the repository; `docs/thesis/README.md` is only a placeholder checklist. The available draft has Chapters I–II only and is not confirmed as adviser-approved.

## Milestone Dashboard

| ID | Milestone | Status | Verified evidence / blocker |
|---|---|---|---|
| M0 | Academic and Architecture Decisions | `IN_PROGRESS` (partially blocked) | Team proposals for D1–D7 recorded 2026-12-20; awaiting written adviser confirmation. Thesis draft Ch I–II reviewed; conflicts with proposed scope recorded (R18). No approved thesis materials in repository. |
| M1 | Green Baseline | `VERIFIED` | Fresh checks on 2026-12-20: backend 71 tests pass and `pip-audit` clean; contracts 29 tests pass; frontend typecheck/lint/31 tests pass and web export succeeds. Residual dependency/audit drift is open under R09/M5. |
| M2 | Compliance Engine + Rule-Based R1–R8 | `NEEDS_REVIEW` | NWPC domestic-worker wage orders for all 17 regions, statutory calculations, R1–R8, and gate implemented and covered by passing tests; legal/adviser review and thesis R1/R3/R4 wording corrections remain open. |
| M3 | Escrow Vertical Slice + RBAC | `BLOCKED` | Team proposal D4/D7 would re-baseline M3 to ledger record + RBAC (no escrow/asset transfers), pending adviser approval; current contract is ledger-only, no chain write path, deployment, or dual-confirmation attendance. |
| M4 | Dual-Classifier Anomaly Gate | `IMPLEMENTED` | R1–R8 + Naive Bayes gate integrated and tested; five models trained on synthetic data only. Thesis-appropriate evaluation and extra-model scope review remain pending. |
| M5 | Testing, UAT, Benchmarking, and Thesis Completion | `IN_PROGRESS` | Baseline verification complete; integration/E2E coverage, UAT, gas/latency benchmarking, deployment evidence, security/privacy review, and thesis completion remain pending or blocked. Target completion stated by team: 2027-04-03 (to confirm). |

See [ROADMAP.md](./ROADMAP.md) for task-level status, acceptance criteria, and dependencies.

## Progress Documents

| Document | Purpose |
|---|---|
| [CURRENT_STATUS.md](./CURRENT_STATUS.md) | Verified repository state, exact commands/results, subsystem details, technical debt, and historical discrepancies |
| [ROADMAP.md](./ROADMAP.md) | M0–M5 milestones, tasks, acceptance criteria, dependencies, and evidence |
| [DECISIONS.md](./DECISIONS.md) | Confirmed technical decisions, team proposals for D1–D7 pending adviser confirmation, and decision process |
| [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md) | Shareable decision memo covering D1–D7 proposals, thesis conflicts, and requested adviser sign-off |
| [CHANGELOG.md](./CHANGELOG.md) | Chronological record of meaningful verified progress and documentation changes |
| [MILESTONE_3_READINESS.md](./MILESTONE_3_READINESS.md) | 11-section readiness assessment for M3 (currently blocked; proposed ledger-only re-baseline pending adviser approval) |
| [risks-and-blockers.md](./risks-and-blockers.md) | Risk register with severity, status, affected milestones, and mitigations |

The earlier M01–M10 tracking files from the initial 2026-12-20 pass were consolidated into these canonical documents to avoid stale/duplicate status schemes.

## Status Labels

Use only these status labels in progress documents:

| Status | Meaning |
|---|---|
| `NOT_STARTED` | Work has not begun. |
| `IN_PROGRESS` | Work is underway or partially complete. |
| `BLOCKED` | Progress is prevented by a known unresolved decision, dependency, or missing input. |
| `IMPLEMENTED` | Code/configuration/docs exist and basic tests may pass, but acceptance criteria are not fully verified. |
| `VERIFIED` | Acceptance criteria are met and supported by executed checks or directly inspected evidence. |
| `NEEDS_REVIEW` | Implementation exists but requires adviser, legal, security, or scope validation before acceptance. |
| `DEFERRED` | Work is intentionally postponed; not currently part of confirmed scope. |

Rules:

- Distinguish **implemented** from **verified**; a file or endpoint existing is not proof of acceptance.
- Milestone `M0` is **partially blocked**: its documentation/process work and team proposals exist, while written adviser confirmation of D1–D7 and approved thesis materials are still pending. This is shown as `IN_PROGRESS` with the qualifier, not as a separate status label.
- Never claim real salary disbursement, legal compliance, adviser approval, or thesis evaluation results without evidence.
- Model metrics from synthetic data are sanity checks only, not thesis evaluation results.
- Record actual commands, dates, and limitations. Mark unavailable checks as not run/unverified.

## Immediate Priorities

1. **Unblock M0:** send [ADVISER_DECISION_MEMO.md](./ADVISER_DECISION_MEMO.md) to the adviser, obtain written confirmation of D1–D7, reconcile thesis Chapters I–II with the proposed ledger-only/self-custodial/Amoy scope, and place approved thesis materials under `docs/thesis/` (without fabricating missing documents).
2. **Keep M3 blocked until architecture is approved:** do not implement escrow, custody, or chain writes speculatively. If D4/D7 are approved, formally re-baseline M3 to ledger record + RBAC (no escrow/asset transfers) and revise contract semantics, evaluation, and thesis text.
3. **Safe architecture-independent work while blocked:**
   - fix stale Home-screen copy (MetaMask/native-wallet and "62 tests" claims);
   - continue M5-T11 work on stale Home copy, production config, migrations, and auth hardening (R06 ABI mismatch was fixed and regression-tested 2026-12-24);
   - align Expo SDK 58 package versions and resolve/accept npm advisories using scoped overrides (never `npm audit fix --force`);
   - add schema migrations and fail-fast production secret/config checks;
   - address privacy/auth hardening (RA 10173 review, password reset/lockout, JWT web storage risk);
   - expand backend/frontend tests and add approved integration/E2E coverage.
4. **Prepare for M5:** obtain an approved evaluation/UAT plan and instruments, then benchmark the approved contract and document actual results.

## Session Workflow

Every OpenCode session must:

1. Read this file, [CURRENT_STATUS.md](./CURRENT_STATUS.md), and the relevant section of [ROADMAP.md](./ROADMAP.md).
2. Check [DECISIONS.md](./DECISIONS.md) for open decisions and [risks-and-blockers.md](./risks-and-blockers.md) for known issues.
3. Verify current behavior with relevant checks before relying on historical claims.
4. Identify the milestone/task ID before implementation; do not duplicate completed work or silently expand scope.
5. After meaningful implementation or validation, update `CURRENT_STATUS.md`, `ROADMAP.md`, `CHANGELOG.md`, and `risks-and-blockers.md` as applicable; update `DECISIONS.md` when a decision changes and `MILESTONE_3_READINESS.md` when M3 readiness changes.
6. Record actual test commands/results and clearly separate implemented, verified, pending, blocked, and deferred work.
7. Never alter Git history or branch state, deploy to public networks, handle real funds, or commit private local notes/secrets to tracked documentation.
