import os
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()

POLYGON_AMOY_RPC_URL = os.getenv(
    "POLYGON_AMOY_RPC_URL",
    "https://polygon-amoy-bor-rpc.publicnode.com",
)
POLYGON_AMOY_CHAIN_ID = 80002
PAYCHAIN_CONTRACT_ADDRESS = os.getenv("PAYCHAIN_CONTRACT_ADDRESS", "")
JWT_SECRET_KEY = os.getenv(
    "JWT_SECRET_KEY",
    # Development-only fallback. Set JWT_SECRET_KEY in .env before deploying.
    "paychain-dev-only-secret-0123456789abcdef0123456789abcdef",
)
JWT_ACCESS_TOKEN_EXPIRES = timedelta(
    hours=int(os.getenv("JWT_ACCESS_TOKEN_HOURS", "12"))
)
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///paychain.db")
FLASK_DEBUG = os.getenv("FLASK_DEBUG", "0") == "1"
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:8081,http://localhost:19006,http://127.0.0.1:8081",
    ).split(",")
    if origin.strip()
]
