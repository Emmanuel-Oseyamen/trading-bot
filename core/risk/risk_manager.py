from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Dict, Tuple


# =========================================================
# RISK CONFIG
# =========================================================

@dataclass
class TierRiskProfile:
    risk_pct: float
    max_leverage: float
    max_position_pct: float


# =========================================================
# RISK MANAGER
# =========================================================

class RiskManager:

    def __init__(self):

        self.tiers: Dict[str, TierRiskProfile] = {

            "A": TierRiskProfile(
                risk_pct=0.01,
                max_leverage=5,
                max_position_pct=0.20,
            ),

            "B": TierRiskProfile(
                risk_pct=0.0075,
                max_leverage=4,
                max_position_pct=0.15,
            ),

            "C": TierRiskProfile(
                risk_pct=0.005,
                max_leverage=3,
                max_position_pct=0.10,
            ),

            "RECOVERED": TierRiskProfile(
                risk_pct=0.0025,
                max_leverage=2,
                max_position_pct=0.05,
            ),
        }

    # =========================================================
    # POSITION SIZING
    # =========================================================

    def size_position(
        self,
        balance: float,
        entry_price: float,
        stop_loss: float,
        tier: str,
        contract_size: float,
        max_contracts_fn=None,
    ) -> Tuple[float, float]:

        profile = self.tiers.get(
            tier,
            self.tiers["C"],
        )

        stop_distance = abs(
            entry_price - stop_loss
        )

        if stop_distance <= 0:
            return 0.0, 0.0

        risk_amount = (
            balance * profile.risk_pct
        )

        raw_contracts = (
            risk_amount
            / (stop_distance * contract_size)
        )

        max_position_value = (
            balance
            * profile.max_leverage
        )

        max_contracts_by_exposure = (
            max_position_value
            / max(entry_price, 1)
        )

        contracts = min(
            raw_contracts,
            max_contracts_by_exposure,
        )

        if max_contracts_fn:

            exchange_max = max_contracts_fn(
                balance
            )

            contracts = min(
                contracts,
                exchange_max,
            )

        contracts = max(0.0, contracts)

        estimated_loss = (
            stop_distance
            * contracts
            * contract_size
        )

        logging.info(
            f"[RISK] Sized contracts={contracts:.4f}"
        )

        return contracts, estimated_loss

    # =========================================================
    # RISK VALIDATION
    # =========================================================

    def validate_risk(
        self,
        contracts: float,
        entry_price: float,
        stop_loss: float,
        balance: float,
        tier: str,
        contract_size: float,
    ):

        profile = self.tiers.get(
            tier,
            self.tiers["C"],
        )

        if contracts <= 0:
            return False, "contracts<=0", 0.0

        stop_distance = abs(
            entry_price - stop_loss
        )

        if stop_distance <= 0:
            return False, "invalid_stop", 0.0

        position_value = (
            contracts * entry_price
        )

        leverage = (
            position_value / balance
            if balance > 0
            else 999
        )

        if leverage > profile.max_leverage:

            return (
                False,
                "leverage_exceeded",
                leverage,
            )

        max_position_value = (
            balance
            * profile.max_position_pct
        )

        if position_value > max_position_value:

            return (
                False,
                "position_too_large",
                leverage,
            )

        risk_amount = (
            stop_distance
            * contracts
            * contract_size
        )

        risk_pct = (
            risk_amount / balance
            if balance > 0
            else 1
        )

        if risk_pct > profile.risk_pct * 1.10:

            return (
                False,
                "risk_exceeded",
                leverage,
            )

        return True, "ok", leverage

    # =========================================================
    # LIQUIDATION BUFFER CHECK
    # =========================================================

    def liquidation_safe(
        self,
        entry_price: float,
        stop_loss: float,
        leverage: float,
        side: str,
    ) -> bool:

        if leverage <= 0:
            return False

        liquidation_distance = (
            entry_price
            * (0.85 / leverage)
        )

        if side == "buy":

            estimated_liq = (
                entry_price
                - liquidation_distance
            )

            return (
                stop_loss >
                estimated_liq
            )

        estimated_liq = (
            entry_price
            + liquidation_distance
        )

        return (
            stop_loss <
            estimated_liq
        )