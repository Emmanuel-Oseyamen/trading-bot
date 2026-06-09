# =========================================================
# core/orchestration/supervisor.py
# GRANDE FINALE SYSTEM SUPERVISOR
# =========================================================

from __future__ import annotations

import time
import asyncio
import logging

from core.state.runtime_state import RuntimeState
from core.exchange.base_exchange import BaseExchange

from core.execution.lifecycle import (
    TradeLifecycleManager
)

from core.execution.execution_manager import (
    ExecutionManager
)

from core.orchestration.recovery import (
    recover_open_trade
)


class Supervisor:

    def __init__(
        self,
        state: RuntimeState,
        exchange: BaseExchange,
        lifecycle: TradeLifecycleManager,
        executor: ExecutionManager,
        datafeed
    ):

        self.state = state
        self.exchange = exchange
        self.lifecycle = lifecycle
        self.executor = executor
        self.datafeed = datafeed

        self.started = time.time()

        self.last_executor_restart = 0

        self.executor_restart_cooldown = 30

    # =========================================================
    # MAIN LOOP
    # =========================================================

    async def run(self):

        logging.info(
            "[SUPERVISOR] Started"
        )

        while True:

            try:

                await self._check_execution_health()

                await self._check_datafeed_health()

                await self._check_position_consistency()

                await asyncio.sleep(5)

            except Exception as e:

                logging.error(
                    f"[SUPERVISOR ERROR] {e}"
                )

                await asyncio.sleep(3)

    # =========================================================
    # EXECUTION HEALTH
    # =========================================================

    async def _check_execution_health(self):

        heartbeat = getattr(
            self.executor,
            "last_heartbeat",
            0
        )

        if not heartbeat:
            return

        if time.time() - heartbeat < 15:
            return

        if (
            time.time() -
            self.last_executor_restart
            <
            self.executor_restart_cooldown
        ):

            logging.warning(
                "[SUPERVISOR] Restart cooldown active"
            )

            return

        logging.critical(
            "[SUPERVISOR] Executor frozen"
        )

        self.last_executor_restart = time.time()

        asyncio.create_task(
            self.executor.run()
        )

    # =========================================================
    # DATA HEALTH
    # =========================================================

    async def _check_datafeed_health(self):

        last_tick = getattr(
            self.datafeed,
            "_last_price_ts",
            None
        )

        if not last_tick:
            return

        stale_for = time.time() - last_tick

        if stale_for < 60:
            return

        logging.critical(
            "[SUPERVISOR] Market feed stale"
        )

        await self.state.set(
            "trading_enabled",
            False
        )

    # =========================================================
    # POSITION CONSISTENCY
    # =========================================================

    async def _check_position_consistency(self):

        exchange_position = (
            await self.exchange.get_open_position()
        )

        local_trade = (
            await self.state.get_open_trade()
        )

        local_active = bool(
            local_trade
            and
            local_trade.get("active")
        )

        # =====================================================
        # EXCHANGE POSITION BUT LOCAL EMPTY
        # =====================================================

        if exchange_position and not local_active:

            logging.warning(
                "[SUPERVISOR] Orphan position detected"
            )

            await recover_open_trade(
                self.state,
                self.exchange,
                self.lifecycle,
                self.executor
            )

            return

        # =====================================================
        # LOCAL ACTIVE BUT EXCHANGE EMPTY
        # =====================================================

        if not exchange_position and local_active:

            logging.warning(
                "[SUPERVISOR] Ghost local trade"
            )

            await self.state.set(
                "open_trade",
                {"active": False}
            )

            return

        # =====================================================
        # BOTH ACTIVE
        # =====================================================

        if exchange_position and local_active:

            orders = (
                await self.exchange.get_open_orders()
            )

            stop_exists = any(
                o.get("planType")
                in ["normal_plan", "loss_plan"]
                for o in orders
            )

            if not stop_exists:

                logging.critical(
                    "[SUPERVISOR] Missing stop loss"
                )

                try:

                    await self.exchange.place_market_order(
                        side=(
                            "sell"
                            if exchange_position["side"] == "buy"
                            else "buy"
                        ),
                        size=exchange_position["size"]
                    )

                except Exception as e:

                    logging.error(
                        f"[SUPERVISOR] Emergency close failed: {e}"
                    )

                await self.state.set(
                    "open_trade",
                    {"active": False}
                )

                return

            details = (
                local_trade.get("details", {})
            )

            local_size = int(
                details.get("contracts", 0)
            )

            local_side = details.get("side")

            exchange_size = int(
                exchange_position["size"]
            )

            exchange_side = (
                exchange_position["side"]
            )

            mismatch = (
                local_size != exchange_size
                or
                local_side != exchange_side
            )

            if mismatch:

                logging.error(
                    "[SUPERVISOR] Position mismatch"
                )

                await self.state.set(
                    "open_trade",
                    {"active": False}
                )

                await recover_open_trade(
                    self.state,
                    self.exchange,
                    self.lifecycle,
                    self.executor
                )