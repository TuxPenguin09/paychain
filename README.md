# PayChain

Salary disbursement platform for Filipino *kasambahay* (domestic workers), powered by blockchain. Built for the iACADEMY thesis.

## Overview

PayChain uses **Polygon Amoy testnet** to provide transparent, tamper-proof salary disbursement records for household workers and their employers.

## Project status (2026-12-02)

This is an **early prototype, not demo-ready**. The status summary below reflects checks performed on 2026-12-02.

- Backend boots; salary, contribution, rule-evaluation, and payout-validation endpoints return 200. All five Naive Bayes models are trained, so scoring endpoints return live predictions. Off-chain accounts, employee records, payroll-run history, and public wallet associations use SQLite. **71 backend tests pass**; `pip-audit -r requirements.txt` reports no known vulnerabilities.
- The rule engine uses verified NWPC domestic-worker wage orders for all 17 regions and implements the R1–R8 gate. It still needs adviser legal review; model metrics come from synthetic data only.
- Contract tests pass (**29 tests**: 14 Solidity, 15 Mocha), but the contract **records** salary entries and does **not** transfer funds. Hardhat tooling is on 3.24 with scoped dependency overrides; `npm audit` reports **0 known vulnerabilities**.
- Frontend runs on Expo SDK 58 with a self-custodial **internal wallet** on web, iOS, and Android. Typecheck, lint, **31 Node tests**, and web/Android exports pass. Frontend `npm audit` reports **0 known vulnerabilities**.
- The starter **Explore** tab and its unused sample components were removed. The tab bar is Home, Payroll, Account, and Wallet.
- No on-chain escrow/RBAC, deployment, or thesis documents exist in the repository.

## Architecture

```
paychain
├── backend/    Flask (Python) — REST API + blockchain service + compliance engine
├── contracts/  Hardhat 3 (Solidity) — PayChain ledger contract on Polygon Amoy
└── frontend/   Expo SDK 58 (React Native + web) — internal wallet + payroll UI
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

The payroll screen calls the Flask API. Copy `frontend/.env.example` to `.env.local` if the backend is not on `localhost:5000`; physical devices need the development machine's LAN address and the backend's `CORS_ORIGINS` must include the web origin when the browser build is served from a non-default port. The screen validates payouts but does not call the contract or move funds.

Create or restore a wallet from the **Wallet** tab. The wallet is generated and encrypted on the device; only its public address is sent to the backend. The recovery phrase is shown once at creation and is never stored. Use the encrypted backup action to export a standard keystore JSON file.

Typecheck, lint, and tests:

```bash
npx tsc --noEmit
npm run lint
npm test
```

## Security notes

- The internal wallet uses an ethers v6 encrypted JSON keystore (scrypt + AES-128-CTR). Passwords, recovery phrases, private keys, and keystores are never sent to the backend or written to logs.
- Native devices store the encrypted keystore in Expo SecureStore with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`; web stores only the encrypted keystore in `localStorage`, so the wallet password is the protection boundary on the web.
- Wallet storage is namespaced by authenticated user ID, and signing objects exist only in memory while unlocked. Signing in does not unlock the wallet.
- The backend stores only the checksummed public address and never accepts key material. Wallet association endpoints require a JWT, and one address cannot be linked to two accounts.
- The contract's `recordSalary()` function records an entry; it does not transfer MATIC. Balance display is an RPC read, not a payment feature.
- Accessible dependency audits are clean. GitHub Dependabot/code-scanning/secret-scanning alerts could not be read from this environment (no `gh` executable, no token, unauthenticated API returns 401), so those alert categories are not claimed as verified.

## Members

- Moritz Chester Saribay
- John Matthew De Leon
- Dylan Vitangcul

## License

iACADEMY Thesis Project
