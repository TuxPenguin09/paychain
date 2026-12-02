"""Public wallet-address normalization.

PayChain never accepts private keys, recovery phrases, or encrypted keystores
on the backend. Only a public address may be associated with an account, and it
is normalized to the EIP-55 checksum form before it is stored.
"""

from __future__ import annotations

from web3 import Web3


def normalize_wallet_address(value: object) -> str | None:
    """Return a checksummed public address, or ``None`` for an empty value.

    Raises ``ValueError`` when the value is not a valid 20-byte EVM address.
    Mixed-case addresses with an invalid checksum are rejected by web3.py.
    """

    if value is None:
        return None

    text = str(value).strip()
    if not text:
        return None
    if text.lower().startswith("0x") is False:
        raise ValueError("wallet_address must be a 0x-prefixed address.")
    if not Web3.is_address(text):
        raise ValueError("wallet_address must be a valid Ethereum address.")
    return Web3.to_checksum_address(text)
