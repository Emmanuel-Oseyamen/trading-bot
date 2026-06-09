from __future__ import annotations

from typing import Dict


# =========================================================
# EXPOSURE ENGINE
# =========================================================

class ExposureManager:

    def __init__(self):

        self.max_total_exposure_pct = 0.50

        self.max_single_symbol_pct = 0.25

    # =========================================================
    # TOTAL EXPOSURE
    # =========================================================

    def calculate_total_exposure(
        self,
        positions,
    ) -> float:

        total = 0.0

        for pos in positions:

            total += abs(
                pos["size"]
                * pos["price"]
            )

        return total

    # =========================================================
    # SYMBOL EXPOSURE
    # =========================================================

    def symbol_exposure(
        self,
        positions,
        symbol,
    ) -> float:

        total = 0.0

        for pos in positions:

            if pos["symbol"] == symbol:

                total += abs(
                    pos["size"]
                    * pos["price"]
                )

        return total

    # =========================================================
    # VALIDATE NEW POSITION
    # =========================================================

    def validate(
        self,
        balance: float,
        positions,
        new_symbol: str,
        new_position_value: float,
    ):

        total_exposure = (
            self.calculate_total_exposure(
                positions
            )
        )

        future_total = (
            total_exposure
            + new_position_value
        )

        total_pct = (
            future_total / balance
            if balance > 0
            else 999
        )

        if (
            total_pct
            > self.max_total_exposure_pct
        ):

            return (
                False,
                "total_exposure_exceeded",
            )

        symbol_exposure = (
            self.symbol_exposure(
                positions,
                new_symbol,
            )
        )

        future_symbol = (
            symbol_exposure
            + new_position_value
        )

        symbol_pct = (
            future_symbol / balance
            if balance > 0
            else 999
        )

        if (
            symbol_pct
            > self.max_single_symbol_pct
        ):

            return (
                False,
                "symbol_exposure_exceeded",
            )

        return True, "ok"