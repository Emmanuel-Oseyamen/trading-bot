import asyncio
import logging
import time


class ReconciliationEngine:

    def __init__(
        self,
        state,
        exchange,
        lifecycle,
        executor,
    ):

        self.state = state
        self.exchange = exchange
        self.lifecycle = lifecycle
        self.executor = executor

    async def run(self):

        while True:

            try:

                await self.reconcile()

            except Exception as e:

                logging.exception(
                    f"[RECON ERROR] {e}"
                )

            await asyncio.sleep(15)

    async def reconcile(self):

        exchange_position = (
            await self.exchange.get_open_position()
        )

        local_trade = self.lifecycle.get_active_trade()

        # =====================================================
        # CASE 1:
        # EXCHANGE EMPTY, LOCAL EXISTS
        # =====================================================

        if (
            not exchange_position
            and local_trade
        ):

            logging.warning(
                "[RECON] Ghost local trade"
            )

            local_trade.status = "CLOSED"

            await self.state.set(
                "open_trade",
                {"active": False},
            )

            return

        # =====================================================
        # CASE 2:
        # EXCHANGE POSITION, LOCAL MISSING
        # =====================================================

        if (
            exchange_position
            and not local_trade
        ):

            logging.warning(
                "[RECON] Recovering orphan trade"
            )

            await self._recover_position(
                exchange_position
            )

            return

        # =====================================================
        # CASE 3:
        # VALIDATE CONSISTENCY
        # =====================================================

        if (
            exchange_position
            and local_trade
        ):

            await self._validate_consistency(
                exchange_position,
                local_trade,
            )

    async def _recover_position(
        self,
        pos,
    ):

        trade = await self.lifecycle.create_trade(
            symbol=pos["symbol"],
            side=pos["side"],
            entry_price=pos["entry_price"],
            stop_loss=pos["stop_loss"],
            contracts=pos["size"],
            tier="RECOVERED",
            metadata={
                "recovered": True,
            },
        )

        trade.status = "RECOVERED"

        trade.filled_entry = pos["entry_price"]

        trade.filled_ts = time.time()

        await self.executor.register_trade(
            trade.trade_id,
            pos["side"],
            pos["entry_price"],
            pos["stop_loss"],
            pos["size"],
        )

        logging.info(
            "[RECON] Position recovered"
        )

    async def _validate_consistency(
        self,
        exchange_pos,
        local_trade,
    ):

        size_mismatch = (
            float(exchange_pos["size"])
            != float(local_trade.contracts)
        )

        side_mismatch = (
            exchange_pos["side"]
            != local_trade.side
        )

        if (
            size_mismatch
            or side_mismatch
        ):

            logging.error(
                "[RECON] Position mismatch"
            )

            local_trade.status = "FAILED"

            await self.state.set(
                "open_trade",
                {"active": False},
            )

            await self._recover_position(
                exchange_pos
            )

            return

        orders = await self.exchange.get_open_orders()

        stop_exists = any(
            o.get("is_stop")
            for o in orders
        )

        if not stop_exists:

            logging.critical(
                "[RECON] Missing stop"
            )

            close_side = (
                "sell"
                if exchange_pos["side"] == "buy"
                else "buy"
            )

            await self.exchange.place_market_order(
                symbol=exchange_pos["symbol"],
                side=close_side,
                size=exchange_pos["size"],
                reduce_only=True,
            )

            local_trade.status = "FORCED_CLOSE"

            await self.state.set(
                "open_trade",
                {"active": False},
            )