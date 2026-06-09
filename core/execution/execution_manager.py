import asyncio
import logging
import time


class ExecutionManager:

    def __init__(
        self,
        state,
        exchange,
        risk_gate,
        lifecycle,
        datafeed,
    ):

        self.state = state
        self.exchange = exchange
        self.risk_gate = risk_gate
        self.lifecycle = lifecycle
        self.datafeed = datafeed

        self.running = True
        self.last_heartbeat = time.time()

    # =====================================================
    # MAIN LOOP
    # =====================================================

    async def run(self):

        while self.running:

            try:

                self.last_heartbeat = time.time()

                await self._manage_trade()

                await asyncio.sleep(1)

            except Exception as e:

                logging.exception(
                    f"[EXECUTION ERROR] {e}"
                )

                await asyncio.sleep(2)

    # =====================================================
    # TRADE MANAGEMENT
    # =====================================================

    async def _manage_trade(self):

        trade = self.lifecycle.get_active_trade()

        if not trade:
            return

        if trade.status not in [
            "ACTIVE",
            "BREAKEVEN",
            "TRAILING"
        ]:
            return

        current_price = self.datafeed.price

        if not current_price:
            return

        entry = (
            trade.filled_entry
            or trade.requested_entry
        )

        stop = trade.metadata.get(
            "stop_loss"
        )

        if not stop:
            return

        risk_distance = abs(
            entry - stop
        )

        if risk_distance <= 0:
            return

        # ============================================
        # CALCULATE R
        # ============================================

        if trade.side == "buy":

            profit_distance = (
                current_price - entry
            )

        else:

            profit_distance = (
                entry - current_price
            )

        r_multiple = (
            profit_distance
            / risk_distance
        )

        # ============================================
        # MOVE TO BREAKEVEN @ 1R
        # ============================================

        if (
            r_multiple >= 1.0
            and trade.status == "ACTIVE"
        ):

            await self.lifecycle.move_stop(
                trade.trade_id,
                entry,
                phase="BREAKEVEN"
            )

            logging.info(
                "[EXECUTION] Moved SL to BE"
            )

            return

        # ============================================
        # TRAIL AFTER 1.5R
        # ============================================

        if r_multiple >= 1.5:

            atr = await self.state.get(
                "atr",
                0
            )

            if atr > 0:

                atr_mult = 2.0

                if trade.side == "buy":

                    new_stop = (
                        current_price
                        - (atr * atr_mult)
                    )

                else:

                    new_stop = (
                        current_price
                        + (atr * atr_mult)
                    )

                moved = await self.lifecycle.move_stop(
                    trade.trade_id,
                    new_stop,
                    phase="TRAILING"
                )

                if moved:

                    logging.info(
                        "[EXECUTION] ATR trail updated"
                    )

        # ============================================
        # TREND EXHAUSTION EXIT
        # ============================================

        signal = await self.state.get(
            "last_signal",
            {}
        )

        regime = signal.get(
            "regime"
        )

        adx = signal.get(
            "adx",
            0
        )

        # exhaustion heuristic
        if (
            trade.status == "TRAILING"
            and adx < 18
        ):

            logging.info(
                "[EXECUTION] Trend exhaustion"
            )

            await self.lifecycle.force_close(
                trade.trade_id
            )

    # =====================================================
    # WATCHDOG
    # =====================================================

    async def watchdog(self):

        while True:

            try:

                delta = (
                    time.time()
                    - self.last_heartbeat
                )

                if delta > 15:

                    logging.critical(
                        "[EXECUTION] Heartbeat stale"
                    )

                await asyncio.sleep(5)

            except Exception as e:

                logging.exception(
                    f"[WATCHDOG ERROR] {e}"
                )

    # =====================================================
    # REGISTER TRADE
    # =====================================================

    async def register_trade(
        self,
        trade_id,
        side,
        entry,
        stop,
        contracts,
    ):

        await self.state.set(
            "execution",
            {
                "trade_id": trade_id,
                "side": side,
                "entry": entry,
                "stop": stop,
                "contracts": contracts,
                "timestamp": time.time(),
            }
        )