from __future__ import annotations

import asyncio
import logging
import time
import uuid

from dataclasses import dataclass, field
from typing import Dict, Optional, Any

from core.state.runtime_state import RuntimeState
from core.exchange.base_exchange import BaseExchange


# =========================================================
# TRADE MODEL
# =========================================================

@dataclass
class TradeState:
    trade_id: str
    symbol: str
    side: str

    status: str = "PENDING"

    entry_order_id: Optional[str] = None
    stop_order_id: Optional[str] = None
    tp_order_id: Optional[str] = None

    requested_entry: float = 0.0
    filled_entry: Optional[float] = None
    filled_exit: Optional[float] = None

    contracts: float = 0.0

    created_ts: float = field(default_factory=time.time)
    filled_ts: Optional[float] = None
    closed_ts: Optional[float] = None

    tier: str = "A"

    metadata: Dict[str, Any] = field(default_factory=dict)

    realized_pnl: float = 0.0


# =========================================================
# TRADE LIFECYCLE MANAGER
# =========================================================

class TradeLifecycleManager:

    ACTIVE_STATES = {
        "ENTRY_PENDING",
        "ENTRY_WORKING",
        "ACTIVE",
        "BREAKEVEN",
        "TRAILING",
        "PYRAMIDING",
        "RECOVERED",
    }

    CLOSED_STATES = {
        "CLOSED",
        "STOPPED",
        "TAKE_PROFIT",
        "CANCELLED",
        "FORCED_CLOSE",
        "FAILED",
    }

    def __init__(
        self,
        state: RuntimeState,
        exchange: BaseExchange,
        smc_memory=None,
    ):

        self.state = state
        self.exchange = exchange
        self.smc_memory = smc_memory

        self.trades: Dict[str, TradeState] = {}

        self.lock = asyncio.Lock()

    # =========================================================
    # PUBLIC API
    # =========================================================

    def get_trade(
        self,
        trade_id: str
    ) -> Optional[TradeState]:

        return self.trades.get(trade_id)

    def get_active_trade(self) -> Optional[TradeState]:

        for trade in self.trades.values():

            if trade.status in self.ACTIVE_STATES:
                return trade

        return None

    def all_trades(self):

        return self.trades

    # =========================================================
    # CREATE TRADE
    # =========================================================

    async def create_trade(
        self,
        symbol: str,
        side: str,
        entry_price: float,
        stop_loss: float,
        contracts: float,
        tier: str = "A",
        metadata: Optional[dict] = None,
    ) -> TradeState:

        async with self.lock:

            existing = self.get_active_trade()

            if existing:

                logging.warning(
                    "[LIFECYCLE] Active trade exists"
                )

                return existing

            trade_id = str(uuid.uuid4())

            trade = TradeState(
                trade_id=trade_id,
                symbol=symbol,
                side=side,
                requested_entry=entry_price,
                contracts=contracts,
                tier=tier,
                status="ENTRY_PENDING",
                metadata=metadata or {},
            )

            trade.metadata["stop_loss"] = stop_loss

            self.trades[trade_id] = trade

            await self._sync_trade_state(trade)

            logging.info(
                f"[LIFECYCLE] Created trade {trade_id}"
            )

            return trade

    # =========================================================
    # EXECUTE ENTRY
    # =========================================================

    async def execute_entry(
        self,
        trade_id: str,
        order_type: str = "market",
        limit_price: Optional[float] = None,
    ) -> Optional[dict]:

        trade = self.get_trade(trade_id)

        if not trade:
            return None

        try:

            if order_type == "market":

                order = await self.exchange.place_market_order(
                    symbol=trade.symbol,
                    side=trade.side,
                    size=trade.contracts,
                )

            else:

                order = await self.exchange.place_limit_order(
                    symbol=trade.symbol,
                    side=trade.side,
                    size=trade.contracts,
                    price=limit_price,
                )

            trade.entry_order_id = order["order_id"]

            trade.status = "ENTRY_WORKING"

            await self._sync_trade_state(trade)

            logging.info(
                f"[LIFECYCLE] Entry sent {trade.trade_id}"
            )

            return order

        except Exception as e:

            trade.status = "FAILED"

            await self._sync_trade_state(trade)

            logging.exception(
                f"[LIFECYCLE] Entry failed: {e}"
            )

            return None

    # =========================================================
    # CONFIRM FILL
    # =========================================================

    async def confirm_fill(
        self,
        trade_id: str,
        fill_price: float,
    ):

        trade = self.get_trade(trade_id)

        if not trade:
            return

        trade.filled_entry = fill_price
        trade.filled_ts = time.time()

        trade.status = "ACTIVE"

        await self._sync_trade_state(trade)

        logging.info(
            f"[LIFECYCLE] Filled {trade.trade_id}"
        )

    # =========================================================
    # ATTACH STOP
    # =========================================================

    async def attach_stop(
        self,
        trade_id: str,
        stop_price: float,
    ) -> bool:

        trade = self.get_trade(trade_id)

        if not trade:
            return False

        try:

            stop_side = (
                "sell"
                if trade.side == "buy"
                else "buy"
            )

            order = await self.exchange.place_stop_order(
                symbol=trade.symbol,
                side=stop_side,
                size=trade.contracts,
                stop_price=stop_price,
            )

            trade.stop_order_id = order["order_id"]

            trade.metadata["stop_loss"] = stop_price

            await self._sync_trade_state(trade)

            logging.info(
                f"[LIFECYCLE] Stop attached"
            )

            return True

        except Exception as e:

            logging.exception(
                f"[LIFECYCLE] Stop attach failed: {e}"
            )

            await self.force_close(trade_id)

            return False

    # =========================================================
    # MOVE STOP
    # =========================================================

    async def move_stop(
        self,
        trade_id: str,
        new_stop: float,
        phase: Optional[str] = None,
    ) -> bool:

        trade = self.get_trade(trade_id)

        if not trade:
            return False

        current_stop = trade.metadata.get("stop_loss")

        if current_stop is not None:

            if trade.side == "buy":

                if new_stop <= current_stop:
                    return False

            else:

                if new_stop >= current_stop:
                    return False

        try:

            await self.exchange.modify_stop_order(
                order_id=trade.stop_order_id,
                new_stop_price=new_stop,
            )

            trade.metadata["stop_loss"] = new_stop

            if phase:
                trade.status = phase

            await self._sync_trade_state(trade)

            logging.info(
                f"[LIFECYCLE] Stop moved"
            )

            return True

        except Exception as e:

            logging.exception(
                f"[LIFECYCLE] Stop move failed: {e}"
            )

            return False

    # =========================================================
    # ADD POSITION
    # =========================================================

    async def add_position(
        self,
        trade_id: str,
        additional_size: float,
    ) -> bool:

        trade = self.get_trade(trade_id)

        if not trade:
            return False

        if additional_size <= 0:
            return False

        try:

            await self.exchange.place_market_order(
                symbol=trade.symbol,
                side=trade.side,
                size=additional_size,
            )

            trade.contracts += additional_size

            pyramids = trade.metadata.get(
                "pyramids",
                0
            )

            trade.metadata["pyramids"] = pyramids + 1

            trade.status = "PYRAMIDING"

            await self._sync_trade_state(trade)

            logging.info(
                f"[LIFECYCLE] Position scaled"
            )

            return True

        except Exception as e:

            logging.exception(
                f"[LIFECYCLE] Add position failed: {e}"
            )

            return False

    # =========================================================
    # CLOSE TRADE
    # =========================================================

    async def close_trade(
        self,
        trade_id: str,
        exit_price: float,
        reason: str = "CLOSED",
    ):

        trade = self.get_trade(trade_id)

        if not trade:
            return

        trade.closed_ts = time.time()

        trade.filled_exit = exit_price

        trade.status = reason

        entry = trade.filled_entry or trade.requested_entry

        direction = (
            1
            if trade.side == "buy"
            else -1
        )

        pnl = (
            direction *
            (exit_price - entry) *
            trade.contracts
        )

        trade.realized_pnl = pnl

        # update SMC memory
        try:
            signal_meta = trade.metadata.get("signal_meta", {})
            self.state.smc_memory.record(signal_meta, pnl)
        except Exception:
            pass

        await self._update_performance(
            trade,
            pnl,
        )

        await self._sync_trade_state(trade)

        logging.info(
            f"[LIFECYCLE] Trade closed pnl={pnl:.2f}"
        )

        if len(self.trades) > 500:

            closed = [

                k for k, t
                in self.trades.items()

                if t.status
                in self.CLOSED_STATES
            ]

            for k in closed[:200]:

                self.trades.pop(k, None)

    # =========================================================
    # FORCE CLOSE
    # =========================================================

    async def force_close(
        self,
        trade_id: str,
    ):

        trade = self.get_trade(trade_id)

        if not trade:
            return

        try:

            close_side = (
                "sell"
                if trade.side == "buy"
                else "buy"
            )

            await self.exchange.place_market_order(
                symbol=trade.symbol,
                side=close_side,
                size=trade.contracts,
                reduce_only=True,
            )

            trade.status = "FORCED_CLOSE"

            await self._sync_trade_state(trade)

            logging.critical(
                f"[LIFECYCLE] Force closed"
            )

        except Exception as e:

            logging.exception(
                f"[LIFECYCLE] Emergency close failed: {e}"
            )

    # =========================================================
    # CANCEL TRADE
    # =========================================================

    async def cancel_trade(
        self,
        trade_id: str,
    ):

        trade = self.get_trade(trade_id)

        if not trade:
            return

        try:

            if trade.entry_order_id:

                await self.exchange.cancel_order(
                    trade.entry_order_id
                )

            if trade.stop_order_id:

                await self.exchange.cancel_order(
                    trade.stop_order_id
                )

            trade.status = "CANCELLED"

            await self._sync_trade_state(trade)

        except Exception as e:

            logging.exception(
                f"[LIFECYCLE] Cancel failed: {e}"
            )

    # =========================================================
    # EXCHANGE SYNC
    # =========================================================

    async def sync_loop(self):

        while True:

            try:

                for trade in list(self.trades.values()):

                    if trade.status in self.CLOSED_STATES:
                        continue

                    if not trade.entry_order_id:
                        continue

                    order = await self.exchange.get_order_status(
                        trade.entry_order_id
                    )

                    state = order.get("state")

                    # =====================================
                    # FILLED
                    # =====================================

                    if (
                        state == "filled"
                        and trade.status == "ENTRY_WORKING"
                    ):

                        fill_price = float(
                            order.get(
                                "avg_price",
                                trade.requested_entry,
                            )
                        )

                        await self.confirm_fill(
                            trade.trade_id,
                            fill_price,
                        )

                        await self.attach_stop(
                            trade.trade_id,
                            trade.metadata["stop_loss"],
                        )

                    # =====================================
                    # STOP CHECK
                    # =====================================

                    if trade.stop_order_id:

                        sl = await self.exchange.get_order_status(
                            trade.stop_order_id
                        )

                        sl_state = sl.get("state")

                        if sl_state == "filled":

                            exit_price = float(
                                sl.get(
                                    "avg_price",
                                    trade.filled_entry,
                                )
                            )

                            await self.close_trade(
                                trade.trade_id,
                                exit_price,
                                reason="STOPPED",
                            )

                await asyncio.sleep(1)

            except Exception as e:

                logging.exception(
                    f"[LIFECYCLE LOOP ERROR] {e}"
                )

                await asyncio.sleep(2)

    # =========================================================
    # PERFORMANCE
    # =========================================================

    async def _update_performance(
        self,
        trade: TradeState,
        pnl: float,
    ):

        perf = await self.state.get(
            "performance",
            {},
        )

        tier = trade.tier

        if tier not in perf:

            perf[tier] = {
                "trades": 0,
                "wins": 0,
                "losses": 0,
                "pnl": 0.0,
            }

        perf[tier]["trades"] += 1

        if pnl >= 0:
            perf[tier]["wins"] += 1
        else:
            perf[tier]["losses"] += 1

        perf[tier]["pnl"] += pnl

        await self.state.set(
            "performance",
            perf,
        )

    # =========================================================
    # COMPATIBILITY ALIAS
    # =========================================================

    async def sync_with_exchange(self):
        await self.sync_loop()

    # =========================================================
    # STATE SYNC
    # =========================================================

    async def _sync_trade_state(
        self,
        trade: TradeState,
    ):

        if trade.status in self.CLOSED_STATES:

            await self.state.set(
                "open_trade",
                {"active": False},
            )

            return

        await self.state.set(
            "open_trade",
            {
                "active": True,
                "trade_id": trade.trade_id,
                "side": trade.side,
                "entry": (
                    trade.filled_entry
                    or trade.requested_entry
                ),
                "sl": trade.metadata.get(
                    "stop_loss",
                    0.0
                ),
                "tp": 0.0,
                "unrealized": 0.0,
                "r_multiple": 0.0,
                "details": self._serialize_trade(
                    trade
                ),
            },
        )

    def _serialize_trade(
        self,
        trade: TradeState,
    ) -> dict:

        return {
            "trade_id": trade.trade_id,
            "symbol": trade.symbol,
            "side": trade.side,
            "status": trade.status,
            "contracts": trade.contracts,
            "requested_entry": trade.requested_entry,
            "filled_entry": trade.filled_entry,
            "stop_loss": trade.metadata.get(
                "stop_loss"
            ),
            "tier": trade.tier,
            "created_ts": trade.created_ts,
            "filled_ts": trade.filled_ts,
            "pyramids": trade.metadata.get(
                "pyramids",
                0,
            ),
        }