# Backend — PayChain

Flask (Python) backend for the PayChain salary disbursement platform, targeting Filipino *kasambahay* on **Polygon Amoy testnet**.

## Environment

- `venv/` is a Windows-built Python 3.13 venv (untracked, gitignored). It works on this Windows machine; do not assume it works in Linux/WSL.
- Use `pip install -r requirements.txt` to document dependencies; actual installs happen on Windows.
- Tests use `unittest`, not pytest: `.\venv\Scripts\python.exe -m unittest discover -s tests -v`.

## Current status (verified 2026-12-02)

- `GET /` and `GET /health` work. `/api/contract/info` works but is unconfigured without a contract address.
- Salary, contribution, rule-evaluation, and payout-validation endpoints return **200** with JSON-safe payloads.
- All five Naive Bayes models are trained in `services/models/*.joblib`; the scoring endpoints return live predictions instead of 503. Model files are gitignored, so rerun the training scripts on a fresh clone.
- `training/generate_data.py` runs on NumPy 2.x.
- **71 backend tests pass** (`tests/test_rule_engine.py`, `tests/test_api.py`, `tests/test_models.py`, `tests/test_payroll_api.py`, `tests/test_wallet_api.py`). `pip-audit -r requirements.txt` reports no known vulnerabilities.
- Off-chain accounts, JWT auth, employer employee records, payroll-run history, and public wallet associations are implemented on SQLite. The first account/employee/run flow is verified end to end over HTTP.
- The internal PayChain wallet is created and encrypted in the client. The backend stores only its checksummed public address; it never accepts private keys, recovery phrases, passwords, or keystores.
- The rule engine uses verified NWPC **domestic-worker** wage orders for all 17 regions (as of 2026-11-26), not general regional minimum wages. It is still not a substitute for an adviser's legal review.
- Model metrics come from **synthetic data only**; they are not thesis evaluation results.
- The contract still records salary entries without transferring funds, so an `APPROVED_PENDING_RELEASE` payroll run has not paid anyone.
- Payroll-run attendance is generated from the period settings; worker attendance confirmation and dual confirmation are not implemented.
- No on-chain RBAC, escrow, or write transactions yet; those wait on the adviser's network and custody decisions.

## Dependencies

- Flask + Flask-CORS + Flask-JWT-Extended + Flask-SQLAlchemy for the REST API
- web3 + eth-account + eth-abi for Polygon Amoy blockchain interaction
- pydantic for request validation
- python-dotenv for .env loading
- scikit-learn + pandas + numpy + joblib for Naive Bayes ML classifiers

## Services

- `services/web3_service.py` — Connects to Polygon Amoy, interacts with the PayChain smart contract.
- `services/rule_engine.py` — Verified domestic-worker wage orders (`WAGE_ORDERS`), statutory contributions (SSS, PhilHealth, Pag-IBIG, withholding tax), deduction caps, the R1–R8 rule classifier, and `combine_gate()`.
- `services/ml_service.py` — Five Naive Bayes classifiers:
  - `FraudDetector` (GaussianNB) — Flags suspicious salary transactions
  - `EmployerRiskScorer` (GaussianNB) — Scores employer trustworthiness
  - `EmployeeRiskScorer` (CategoricalNB) — Scores employee reliability
  - `ContractClassifier` (MultinomialNB) — Classifies smart contracts as safe/vulnerable
  - `PayrollAnomalyDetector` (GaussianNB) — Scores payroll submissions for the dual-classifier gate
- `routes/auth.py` — Registration, login, `/me`, worker employee-code linking, and the `role_required` decorator.
- `routes/payroll.py` — Employer employee records and persisted payroll runs.
- `routes/wallet.py` — Authenticated public wallet-address association (`GET`/`PUT /api/wallet`); audit-logged, unique per user and per address.
- `services/wallet.py` — Strict `0x` EVM address validation and EIP-55 checksum normalization.
- `services/serialization.py` — NumPy-safe JSON conversion shared by the routes.

## Database and auth

- SQLite through Flask-SQLAlchemy. `DATABASE_URL` defaults to `sqlite:///paychain.db`; the file lands in `backend/instance/` (gitignored).
- `models/tables.py` defines `User`, `EmployerProfile`, `EmployeeProfile`, `PayrollRun`, `WalletAssociation`, and `AuditLog`.
- `create_app()` calls `db.create_all()`. There are no migrations yet; delete the SQLite file to reset development data.
- JWTs come from Flask-JWT-Extended. Public registration is limited to `employer` and `worker`; `admin`, `dole`, and `barangay` roles are reserved and cannot be self-assigned.
- An employer creates an employee record with an 8-character `employee_code`. A worker registers with that code (or calls `/api/employees/link`) to see their own payslips.
- A payroll run stores an immutable snapshot of the salary computation, R1–R8 result, Naive Bayes result, and gate. `PASS` becomes `APPROVED_PENDING_RELEASE`; **no funds move**.
- The default `JWT_SECRET_KEY` is for development only. Set a strong secret in `.env` before deploying.
- Employee names, wallet addresses, and payroll snapshots are stored unencrypted in SQLite. RA 10173 (Data Privacy Act) review and encryption/access hardening are still required.
- Responses set `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`. CORS is restricted to `CORS_ORIGINS` (defaults to local Expo web origins).

## Rule engine notes

- Regions use NWPC codes (`NCR`, `CAR`, `I` … `XIII`, `BARMM`). `normalize_region()` accepts common aliases.
- `IV-A`, `VI`, `VII`, and `XII` have wage orders that took effect in October–November 2026; use `as_of` to select the correct order.
- `VIII` and `IX` have two area classes: `cities` and `other`. `normalize_area_class()` defaults to `cities`.
- NIR has no separate domestic-worker wage order; use `VI` for Negros Occidental and `VII` for Negros Oriental/Siquijor.
- Dates before the earliest verified order raise `ValueError` instead of guessing a historical rate.
- The 20% deduction cap applies only to authorized non-statutory deductions, not SSS/PhilHealth/Pag-IBIG/tax.
- The gate requires **both** R1–R8 and the Naive Bayes classifier to pass. A missing model returns `PENDING_ML`; it never auto-approves.

## ML Training

Training scripts and synthetic data generators are in `training/`:

```bash
python training/generate_data.py             # Generate synthetic CSV datasets
python training/train_fraud_detector.py      # Train fraud detection model
python training/train_risk_scorer.py         # Train employer + employee risk models
python training/train_contract_classifier.py # Train contract classifier
python training/train_payroll_anomaly.py     # Train the payroll-anomaly gate model
```

Trained models are saved to `services/models/*.joblib`. Datasets are regenerated from the rule engine's verified wage table, so retraining follows wage-order updates.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | API info |
| GET | `/health` | Health check |
| GET | `/api/contract/info` | PayChain contract details |
| POST | `/api/auth/register` | Create an employer or worker account |
| POST | `/api/auth/login` | Exchange email/password for a JWT |
| GET | `/api/auth/me` | Current user and linked profiles |
| GET | `/api/wallet` | Current account's public wallet association (or `null`) |
| PUT | `/api/wallet` | Associate/replace the current account's public wallet address |
| POST | `/api/employees/link` | Worker links an employer-created employee code |
| GET | `/api/employees` | Employer lists own employees (read-only roles see all) |
| POST | `/api/employees` | Employer creates an employee record |
| GET | `/api/employees/<id>` | Owner employer, linked worker, or read-only role |
| PATCH | `/api/employees/<id>` | Employer updates an employee record |
| POST | `/api/payroll-runs` | Run salary + R1–R8 + Naive Bayes and persist the result |
| GET | `/api/payroll-runs` | Role-filtered payroll history |
| GET | `/api/payroll-runs/<id>` | Role-filtered payroll snapshot |
| POST | `/api/ml/compute-salary` | Compute compliant salary with deductions |
| GET | `/api/ml/minimum-wage?region=NCR&area_class=cities&as_of=2026-11-26` | Get regional domestic-worker minimum wage |
| POST | `/api/ml/contributions` | Compute SSS, PhilHealth, Pag-IBIG, and tax |
| POST | `/api/ml/evaluate-rules` | Run R1–R8 without the ML gate |
| POST | `/api/ml/score-transaction` | Score transaction for fraud risk |
| POST | `/api/ml/employer-risk` | Get employer risk score |
| POST | `/api/ml/employee-risk` | Get employee risk score |
| POST | `/api/ml/contract-safety` | Analyze smart contract for vulnerabilities |
| POST | `/api/ml/validate-payout` | Validate payout (R1–R8 + Naive Bayes gate) |

`validate-payout` returns `approved: true` only when both classifiers pass. Rule violations and ML anomalies return `MANUAL_REVIEW`; a missing model returns `PENDING_ML`.

## Configuration

All config is in `config.py`, loaded from `.env`:
- `POLYGON_AMOY_RPC_URL` — Polygon Amoy RPC endpoint
- `PAYCHAIN_CONTRACT_ADDRESS` — Deployed PayChain contract address
- `JWT_SECRET_KEY` — JWT signing key (set a strong value outside development)
- `JWT_ACCESS_TOKEN_HOURS` — Access token lifetime in hours (default 12)
- `DATABASE_URL` — SQLAlchemy database URI (default `sqlite:///paychain.db`)
- `FLASK_DEBUG` — Set to `1` to enable Flask debug mode
- `CORS_ORIGINS` — Comma-separated allowed browser origins (defaults to local Expo web origins; add a LAN or deployed web origin when needed)
