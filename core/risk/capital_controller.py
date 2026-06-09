from __future__ import annotations

import logging


# =========================================================
# CAPITAL CONTROLLER
# =========================================================

class CapitalController:

    def __init__(self):

        self.soft_dd = 0.02
        self.medium_dd = 0.05
        self.hard_dd = 0.10

    # =========================================================
    # CAPITAL MULTIPLIER
    # =========================================================

    def multiplier(
        self,
        equity: float,
        peak_equity: float,
    ) -> float:

        if peak_equity <= 0:
            return 0.0

        drawdown = (
            (peak_equity - equity)
            / peak_equity
        )

        # =====================================================
        # NORMAL
        # =====================================================

        if drawdown < self.soft_dd:

            return 1.0

        # =====================================================
        # REDUCED
        # =====================================================

        if drawdown < self.medium_dd:

            return 0.60

        # =====================================================
        # DEFENSIVE
        # =====================================================

        if drawdown < self.hard_dd:

            return 0.30

        # =====================================================
        # KILL SWITCH
        # =====================================================

        return 0.0

    # =========================================================
    # ADJUST CONTRACTS
    # =========================================================

    def adjust_size(
        self,
        base_contracts: float,
        equity: float,
        peak_equity: float,
    ) -> float:

        multiplier = self.multiplier(
            equity,
            peak_equity,
        )

        adjusted = (
            base_contracts
            * multiplier
        )

        logging.info(
            f"[CAPITAL] Multiplier={multiplier}"
        )

        return max(0.0, adjusted)