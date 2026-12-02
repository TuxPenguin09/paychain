from flask import Flask, jsonify
from flask_cors import CORS

from config import (
    CORS_ORIGINS,
    DATABASE_URL,
    FLASK_DEBUG,
    JWT_ACCESS_TOKEN_EXPIRES,
    JWT_SECRET_KEY,
    PAYCHAIN_CONTRACT_ADDRESS,
    POLYGON_AMOY_RPC_URL,
)
from extensions import db, jwt
from routes.auth import auth_bp
from routes.ml import ml_bp
from routes.payroll import payroll_bp
from routes.wallet import wallet_bp
from services.web3_service import web3_service


def create_app(config_overrides: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.config.update(
        JWT_SECRET_KEY=JWT_SECRET_KEY,
        JWT_ACCESS_TOKEN_EXPIRES=JWT_ACCESS_TOKEN_EXPIRES,
        SQLALCHEMY_DATABASE_URI=DATABASE_URL,
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
    )
    if config_overrides:
        app.config.update(config_overrides)

    CORS(app, origins=CORS_ORIGINS)
    db.init_app(app)
    jwt.init_app(app)

    app.register_blueprint(ml_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(payroll_bp)
    app.register_blueprint(wallet_bp)

    with app.app_context():
        import models.tables  # noqa: F401  (register metadata before create_all)

        db.create_all()

    @jwt.unauthorized_loader
    def missing_token(reason: str):
        return jsonify({"error": reason}), 401

    @jwt.invalid_token_loader
    def invalid_token(reason: str):
        return jsonify({"error": reason}), 422

    @jwt.expired_token_loader
    def expired_token(_header, _payload):
        return jsonify({"error": "Token has expired."}), 401

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        return response

    @app.route("/")
    def index():
        return jsonify(
            {
                "name": "PayChain API",
                "version": "1.1.0",
                "network": "Polygon Amoy",
                "rpc_url": POLYGON_AMOY_RPC_URL,
                "contract_address": PAYCHAIN_CONTRACT_ADDRESS,
                "blockchain_connected": web3_service.connected,
            }
        )

    @app.route("/health")
    def health():
        return jsonify(
            {
                "status": "ok",
                "blockchain_connected": web3_service.connected,
                "block_number": web3_service.get_block_number()
                if web3_service.connected
                else None,
            }
        )

    @app.route("/api/contract/info")
    def contract_info():
        return jsonify(
            {
                "contract_address": PAYCHAIN_CONTRACT_ADDRESS,
                "owner": web3_service.get_contract_owner(),
                "total_deposited": web3_service.get_total_deposited(),
            }
        )

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=FLASK_DEBUG)
