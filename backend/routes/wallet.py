"""Authenticated public wallet-address association.

The wallet itself is created and encrypted in the PayChain client. This route
stores only the public address so an account can be recognized by the backend.
It never accepts or returns private keys, recovery phrases, or keystores.
"""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy.exc import IntegrityError

from extensions import db
from models.tables import AuditLog, WalletAssociation, utcnow
from routes.auth import get_current_user
from services.wallet import normalize_wallet_address

wallet_bp = Blueprint("wallet", __name__)


def _audit(actor_id: int, action: str, entity_id: int, detail: dict) -> None:
    db.session.add(
        AuditLog(
            actor_id=actor_id,
            action=action,
            entity_type="wallet_association",
            entity_id=entity_id,
            detail=detail,
        )
    )


@wallet_bp.route("/api/wallet", methods=["GET"])
@jwt_required()
def get_wallet():
    user = get_current_user()
    if user is None:
        return jsonify({"error": "Unknown account"}), 401

    wallet = WalletAssociation.query.filter_by(user_id=user.id).first()
    return jsonify({"wallet": wallet.to_dict() if wallet is not None else None})


@wallet_bp.route("/api/wallet", methods=["PUT"])
@jwt_required()
def upsert_wallet():
    user = get_current_user()
    if user is None:
        return jsonify({"error": "Unknown account"}), 401

    data = request.get_json(silent=True) or {}
    try:
        address = normalize_wallet_address(data.get("address"))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    if address is None:
        return jsonify({"error": "address is required."}), 400

    conflict = WalletAssociation.query.filter(
        WalletAssociation.address == address,
        WalletAssociation.user_id != user.id,
    ).first()
    if conflict is not None:
        return jsonify(
            {"error": "That wallet address is already linked to another account."}
        ), 409

    wallet = WalletAssociation.query.filter_by(user_id=user.id).first()
    created = wallet is None
    if created:
        wallet = WalletAssociation(user_id=user.id, address=address)
        db.session.add(wallet)
    else:
        wallet.address = address
        wallet.updated_at = utcnow()

    try:
        db.session.flush()
        _audit(
            user.id,
            "wallet.associate",
            wallet.id,
            {"address": address, "created": created},
        )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify(
            {"error": "That wallet address is already linked to another account."}
        ), 409

    return jsonify({"wallet": wallet.to_dict()}), 201 if created else 200
