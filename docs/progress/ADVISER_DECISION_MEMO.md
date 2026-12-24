# Adviser Decision Memo — PayChain Scope and Architecture

- **Date:** 2026-12-20
- **Prepared for:** Thesis adviser / panel
- **Purpose:** Confirm seven scope and architecture decisions and reconcile them with the current thesis draft (Chapters I–II) and prototype before further implementation.
- **Status of this memo:** Team proposal only; not yet approved. No application or thesis changes should be treated as approved until confirmed in writing.

## Why this memo is needed

The repository prototype currently contains an off-chain payroll validation flow (Flask/SQLite), a rule engine for Philippine domestic-worker payroll checks, synthetic-trained Naive Bayes classifiers, an internal self-custodial wallet, and a ledger-only smart contract on Polygon Amoy testnet. The contract records salary entries but does not transfer funds.

The available thesis draft contains Chapters I–II only (53 pages). It describes a different scope in several places: a permissioned Layer-2/consortium network, smart-contract escrow with fund lock-and-release, direct salary transfers, DOLE/Barangay roles, and an outdated NCR minimum wage figure (₱6,500). These differences must be resolved before implementing more features or finalizing evaluation instruments.

## Decisions requested

### D1 — Blockchain network

**Team proposal:** Retain **Polygon Amoy testnet** because it is publicly accessible, independently verifiable, and already integrated into the prototype. Consider a permissioned network only if the research requirements specifically require restricted validator participation.

**Why confirmation is needed:** Thesis Chapters I–II describe a permissioned Layer-2 or consortium network and state that public chains are inappropriate for sensitive payroll data; Chapter II also refers to deployment on Polygon Amoy testnet. Please confirm whether public Amoy testnet is acceptable for the prototype, with privacy handled through off-chain storage and limited on-chain data, or whether a permissioned network is required. This affects contract design, deployment, benchmarking, and the thesis architecture discussion.

### D2 — Worker custody and signing model

**Team proposal:** Use a **worker-controlled, self-custodial internal wallet**. Private keys and recovery phrases remain on the user's device; the backend stores only public wallet associations and has no access to signing credentials.

**Why confirmation is needed:** Thesis Chapters I–II refer to automatic account generation or custodial account provisions for unbanked workers. Please confirm whether a self-custodial wallet with a clear onboarding/recovery flow is acceptable, and how the thesis should address workers who are new to wallets. This affects wallet UX, key handling, recovery, and security review.

### D3 — Web portal and platforms

**Team proposal:** Use a **unified Expo/React Native application**, with **Expo Web** serving as the browser-accessible portal, alongside Android and iOS support.

**Why confirmation is needed:** The thesis refers to React and React Native interface layers, an employer web portal, and a worker mobile application. Please confirm whether Expo Web satisfies the browser portal requirement or whether a separate React web application is required. This affects frontend scope, UAT, and platform validation.

### D4 — Ledger records versus cryptocurrency settlement

**Team proposal:** Focus on **transparent and tamper-evident payroll records**, not cryptocurrency-based salary settlement. Actual salary payment occurs separately; the blockchain serves as an independently verifiable payroll record. This avoids assuming cryptocurrency payments satisfy Section 25 of RA 10361.

**Why confirmation is needed:** Thesis Chapters I–II currently describe smart-contract escrow, salary allocation, fund release, and direct salary transfers, and several research questions refer to smart-contract execution and fund release. Please confirm whether the thesis should be re-scoped to a **ledger/record-verification system** with salary paid separately, and approve the corresponding revisions to the thesis scope, research questions, architecture, and evaluation plan. Legal wording will still require adviser/legal review.

### D5 — Statutory rules, rates, and effective dates

**Team proposal:** Correct outdated statutory descriptions and contribution figures using applicable Philippine laws, official agency contribution schedules, and current NWPC regional wage orders. Make calculations region-aware and effective-date-aware, with documented sources for each rule. Final legal interpretation and wording remain subject to adviser review.

**Why confirmation is needed:** The thesis currently states an NCR minimum wage of **₱6,500** for R1, while the rule engine uses **₱7,800** for NCR under NCR-DW-06 (wage data verified as of 2026-11-26). The thesis also uses simplified R3 (PhilHealth 5%) and R4 (Pag-IBIG ₱100 minimum) wording. Please confirm the authoritative rule table, citations, effective dates, and disclaimer wording. This is not legal advice and the system will not be described as legally certified.

### D6 — Academic materials, evaluation methodology, and deadline

**Team proposal:** Finalize approved thesis materials, system evaluation methodology, data privacy and ethics requirements, and the exact deliverables and timeline. Target completion: **April 3, 2027** (earlier planning references mention March 2027 — please confirm the final deadline).

**Current status and gaps:** The available draft contains Chapters I–II only; Chapters III–V, approved diagrams, evaluation instruments, ethics/data-privacy approvals, and adviser sign-off are not present in the repository. Chapter II describes evaluation with 5–10 employer-worker pairs in Metro Manila, a baseline/post-test 5-point Likert questionnaire, synthetic training data with real participant data as a held-out test set, and gas/latency benchmarking of funding, locking, and release. If the ledger-only proposal is approved, the benchmarking operations and UAT flow must be revised, and using real participant data requires an approved data-privacy and ethics plan. Please provide or approve the thesis materials, evaluation plan/instruments, data privacy and ethics requirements, and defense deliverables.

### D7 — Initial ledger/RBAC scope and roles

**Team proposal:** Retain a **ledger-based architecture** for the initial thesis scope. The employer authorizes payroll records; workers can independently verify records and acknowledge receipt. The system uses employer, worker, and limited administrative roles. Cryptocurrency escrow, asset transfers, and additional institutional roles remain outside the initial scope unless approved by the adviser.

**Why confirmation is needed:** Thesis Chapters I–II describe escrow lock-and-release, DOLE/Barangay roles, multi-signature dispute resolution, dual-confirmation attendance, and automatic account creation. Please confirm the initial scope cut, specifically:

- whether escrow, deposits, fund transfers, and withdrawals are excluded;
- whether worker receipt acknowledgement is recorded on-chain, off-chain, or both;
- whether dual employer-worker attendance confirmation is required or deferred;
- which administrative roles are required and whether DOLE/Barangay access is excluded or limited to read-only verification.

## Requested decision record

| Item | Approve / Approve with revisions / Not approved | Adviser comments |
|---|---|---|
| D1 — Polygon Amoy testnet | | |
| D2 — Self-custodial worker wallet | | |
| D3 — Expo Web portal | | |
| D4 — Ledger records, not crypto settlement | | |
| D5 — Corrected statutory rules and sources | | |
| D6 — Thesis materials, evaluation, deadline (April 3, 2027) | | |
| D7 — Ledger/RBAC initial scope and roles | | |

**Adviser name / signature:** ______________________________

**Date:** ______________________________

**Notes:** Once confirmed, decisions will be recorded in `docs/progress/DECISIONS.md`, approved thesis materials placed under `docs/thesis/`, and implementation/evaluation plans updated before further work.
