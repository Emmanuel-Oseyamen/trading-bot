from __future__ import annotations

import logging
import time


# =========================================================
# GLOBAL RISK GATE
# =========================================================

class RiskGate:

    def __init__(
        self,
        state,
        max_drawdown=0.08,
        max_loss_streak=5,
    ):

        self.state = state

        self.enabled = True

        self.max_drawdown = max_drawdown
        self.max_loss_streak = max_loss_streak

        self.loss_streak = 0

        self.peak_equity = 0.0
        self.current_drawdown = 0.0

        self.last_disable_reason = None

    # =========================================================
    # INITIALIZE
    # =========================================================

    async def initialize(self):

        equity = await self.state.get_equity()

        risk = await self.state.get(
            "risk",
            {}
        )

        self.loss_streak = risk.get(
            "loss_streak",
            0
        )

        self.peak_equity = max(
            risk.get(
                "peak_equity",
                equity
            ),
            equity,
            1.0,
        )

        self.enabled = risk.get(
            "enabled",
            True
        )

    # =========================================================
    # UPDATE EQUITY
    # =========================================================

    async def update_equity(
        self,
        equity: float,
    ):

        if equity <= 0:
            return

        if equity > self.peak_equity:

            self.peak_equity = equity

        self.current_drawdown = (
            (self.peak_equity - equity)
            / self.peak_equity
        )

        await self._sync_state()

        if (
            self.current_drawdown
            >= self.max_drawdown
        ):

            self.enabled = False

            self.last_disable_reason = (
                "MAX_DRAWDOWN"
            )

            logging.critical(
                "[RISK GATE] Max drawdown exceeded"
            )

    # =========================================================
    # RECORD TRADE
    # =========================================================

    async def record_trade(
        self,
        pnl: float,
    ):

        if pnl < 0:

            self.loss_streak += 1

        else:

            self.loss_streak = 0

        if (
            self.loss_streak
            >= self.max_loss_streak
        ):

            self.enabled = False

            self.last_disable_reason = (
                "LOSS_STREAK"
            )

            logging.critical(
                "[RISK GATE] Loss streak exceeded"
            )

        await self._sync_state()

    # =========================================================
    # MANUAL CONTROL
    # =========================================================

    async def disable(
        self,
        reason="MANUAL",
    ):

        self.enabled = False

        self.last_disable_reason = reason

        await self._sync_state()

    async def enable(self):

        self.enabled = True

        self.last_disable_reason = None

        await self._sync_state()

    # =========================================================
    # ALLOW CHECK
    # =========================================================

    def allow_trade(self) -> bool:

        return bool(self.enabled)

    # =========================================================
    # STATE SYNC
    # =========================================================

    async def _sync_state(self):

        await self.state.update({
            "risk": {
                "enabled": self.enabled,
                "drawdown": self.current_drawdown,
                "peak_equity": self.peak_equity,
                "loss_streak": self.loss_streak,
                "last_disable_reason":
                    self.last_disable_reason,
                "timestamp": time.time(),
            }
        })