# PayChain

Salary disbursement platform for Filipino *kasambahay* (domestic workers), powered by blockchain. Built for the iACADEMY thesis.

## Overview

PayChain uses **Polygon Amoy testnet** to provide transparent, tamper-proof salary disbursement records for household workers and their employers.

## Project status (2026-11-26)

This is an **early prototype, not demo-ready**. The status summary below reflects checks performed on 2026-11-26.

- Backend boots; salary, contribution, rule-evaluation, and payout-validation endpoints return 200. All five Naive Bayes models are trained, so scoring endpoints return live predictions. Off-chain accounts, employee records, and payroll-run history use SQLite. 62 backend tests pass.
- The rule engine uses verified NWPC domestic-worker wage orders for all 17 regions and implements the R1–R8 gate. It still needs adviser legal review; model metrics come from synthetic data only.
- Contract tests pass (29 tests), but the contract **records** salary entries and does **not** transfer funds.
- Frontend runs on Expo SDK 58; typecheck, lint, and a web export pass. Native wallet connection is not implemented.
- No on-chain escrow/RBAC, deployment, or thesis documents exist in the repository.

## Architecture

```
paychain
├── backend/    Flask (Python) — REST API + blockchain service + compliance engine
├── contracts/  Hardhat 3 (Solidity) — PayChain ledger contract on Polygon Amoy
└── frontend/   Expo SDK 58 (React Native + web) — wallet connection + salary UI (shell)
```

### Network

- **Polygon Amoy Testnet** — Chain ID 80002
- RPC: `https://polygon-amoy-bor-rpc.publicnode.com`
- Explorer: `https://amoy.polygonscan.com`

## Setup

### contracts/

```bash
cd contracts
npm install
npx hardhat test
npx hardhat ignition deploy ignition/modules/PayChain.ts
```

### backend/ (Windows)

```powershell
cd backend
py -3.13 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Run tests with:

```powershell
.\venv\Scripts\python.exe -m unittest discover -s tests -v
```

The backend creates `backend/instance/paychain.db` on first start. Set `DATABASE_URL` to use a different database, and set a strong `JWT_SECRET_KEY` outside development. Payroll runs persist their salary, rule, and ML snapshots; a PASS is marked `APPROVED_PENDING_RELEASE` and does not move funds.

### frontend/

```bash
cd frontend
npm install
npx expo install --check
npx expo start --web
```

The payroll screen calls the Flask API. Copy `frontend/.env.example` to `.env.local` if the backend is not on `localhost:5000`; physical devices need the development machine's LAN address. The screen validates payouts but does not call the contract or move funds.

Typecheck and lint:

```bash
npx tsc --noEmit
npm run lint
```

## Members

- Moritz Chester Saribay
- John Matthew De Leon
- Dylan Vitangcul

## License

iACADEMY Thesis Project
