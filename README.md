# PayChain

Salary disbursement platform for Filipino *kasambahay* (domestic workers), powered by blockchain. Built for the iACADEMY thesis.

## Overview

PayChain uses **Polygon Amoy testnet** to provide transparent, tamper-proof salary disbursement records for household workers and their employers.

## Project status (2026-11-26)

This is an **early prototype, not demo-ready**. The status summary below reflects checks performed on 2026-11-26.

- Backend `/` and `/health` work; salary computation endpoints return 500.
- ML models are not trained; ML endpoints return 503.
- Contract tests fail as committed (one-line import bug); the contract records salary but does not transfer funds.
- Frontend typecheck fails (`ethers` and `expo-secure-store` missing); Expo packages are a 54/57 hybrid.
- No database, authentication, deployment, or thesis documents exist in the repository.

## Architecture

```
paychain
├── backend/    Flask (Python) — REST API + blockchain service
├── contracts/  Hardhat 3 (Solidity) — PayChain ledger contract on Polygon Amoy
└── frontend/   Expo (React Native + web) — wallet connection + salary UI (shell)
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
npx hardhat test          # currently fails: fix PayChain.t.sol import first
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

### frontend/

```bash
cd frontend
npm install
npm install ethers expo-secure-store   # required; not yet in package.json
npx expo start --web
```

Before running, resolve the Expo SDK mismatch (packages are a mix of SDK 54 and 57). Run `npx expo install --check` for the current list.

## Members

- Moritz Chester Saribay
- John Matthew De Leon
- Dylan Vitangcul

## License

iACADEMY Thesis Project
