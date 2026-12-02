# PayChain Backend

Flask backend for the PayChain salary disbursement platform, targeting Filipino *kasambahay* on **Polygon Amoy testnet**.

## Structure

```
backend/
├── app.py                  Flask app factory + entry point
├── config.py               Environment variables and configuration
├── extensions.py           SQLAlchemy + JWT extensions
├── requirements.txt        Python dependencies
├── models/
│   ├── tables.py           SQLAlchemy users, profiles, payroll runs, wallet associations, audit logs
│   ├── employee.py         Pydantic employee schemas
│   ├── employer.py         Pydantic employer schemas
│   └── transaction.py      Pydantic transaction schemas
├── routes/
│   ├── auth.py             Registration, login, /me, employee linking
│   ├── payroll.py          Employee records + persisted payroll runs
│   ├── wallet.py           Authenticated public wallet association
│   └── ml.py               Salary/contribution/rule/ML endpoints
├── services/
│   ├── web3_service.py     Web3/Polygon blockchain interaction
│   ├── rule_engine.py      Verified NWPC wage orders, contributions, R1–R8
│   ├── ml_service.py       Naive Bayes classifiers
│   ├── wallet.py           EVM address validation/checksum normalization
│   └── serialization.py    NumPy-safe JSON conversion
├── training/               ML training pipeline
│   ├── generate_data.py    Synthetic data generation
│   ├── train_fraud_detector.py
│   ├── train_risk_scorer.py
│   ├── train_contract_classifier.py
│   ├── train_payroll_anomaly.py
│   └── data/               Generated CSV datasets (gitignored)
├── tests/                  unittest suites (71 tests)
└── venv/                   Virtual environment (Windows-built, gitignored)
```

## Setup

```powershell
py -3.13 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Train Models

```powershell
.\venv\Scripts\python.exe training\generate_data.py
.\venv\Scripts\python.exe training\train_fraud_detector.py
.\venv\Scripts\python.exe training\train_risk_scorer.py
.\venv\Scripts\python.exe training\train_contract_classifier.py
.\venv\Scripts\python.exe training\train_payroll_anomaly.py
```

Models are written to `services/models/*.joblib` (gitignored). Metrics are from synthetic data only; they are not thesis evaluation results.

## Run Tests

```powershell
.\venv\Scripts\python.exe -m unittest discover -s tests -v
```

## Configuration

Create `.env`:
```
POLYGON_AMOY_RPC_URL=https://polygon-amoy-bor-rpc.publicnode.com
PAYCHAIN_CONTRACT_ADDRESS=deployed-contract-address
JWT_SECRET_KEY=use-a-strong-secret
JWT_ACCESS_TOKEN_HOURS=12
DATABASE_URL=sqlite:///paychain.db
FLASK_DEBUG=0
CORS_ORIGINS=http://localhost:8081,http://localhost:19006,http://127.0.0.1:8081
```

The backend is read-only on-chain; it does not need a private key. Do not add one until transaction signing is implemented.

## Run

```powershell
.\venv\Scripts\python.exe app.py
```

The first start creates `backend/instance/paychain.db` and the account/payroll tables. There are no migrations yet; delete the SQLite file to reset development data.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | API info and blockchain status |
| GET | `/health` | Health check with block number |
| GET | `/api/contract/info` | PayChain contract details |
| POST | `/api/auth/register` | Create an employer or worker account |
| POST | `/api/auth/login` | Get a JWT |
| GET | `/api/auth/me` | Current user and linked profiles |
| GET | `/api/wallet` | Current account's public wallet association (or `null`) |
| PUT | `/api/wallet` | Associate/replace the current account's public wallet address |
| POST | `/api/employees/link` | Worker links an employee code |
| GET/POST | `/api/employees` | List/create employer employees |
| GET/PATCH | `/api/employees/<id>` | Read/update an employee |
| POST | `/api/payroll-runs` | Compute, gate, and persist a payroll run |
| GET | `/api/payroll-runs` | Role-filtered payroll history |
| GET | `/api/payroll-runs/<id>` | Role-filtered payroll snapshot |
| POST | `/api/ml/compute-salary` | Compute compliant salary (rule engine) |
| GET | `/api/ml/minimum-wage?region=NCR` | Get regional domestic-worker minimum wage |
| POST | `/api/ml/contributions` | SSS, PhilHealth, Pag-IBIG, and tax |
| POST | `/api/ml/evaluate-rules` | R1–R8 without the ML gate |
| POST | `/api/ml/score-transaction` | Fraud detection (Naive Bayes) |
| POST | `/api/ml/employer-risk` | Employer risk scoring |
| POST | `/api/ml/employee-risk` | Employee risk scoring |
| POST | `/api/ml/contract-safety` | Smart contract vulnerability analysis |
| POST | `/api/ml/validate-payout` | Combined rules + ML payout validation |

A payroll run that passes both classifiers is stored as `APPROVED_PENDING_RELEASE`. **No funds move**: escrow and on-chain RBAC are still pending the adviser's network and custody decisions.

The wallet API stores only a checksummed public address. It never accepts or returns private keys, recovery phrases, passwords, or encrypted keystores. Addresses are unique per account and per wallet; conflict responses use HTTP 409.

Run `pip-audit -r requirements.txt` to repeat the dependency audit.
