# =========================================================
# core/state/runtime_state.py
# INSTITUTIONAL RUNTIME STATE ENGINE v2
# =========================================================

from __future__ import annotations

import asyncio
import copy
import os
import time

from typing import Any, Dict, Optional


class RuntimeState:

    def __init__(
        self,
        base_dir: Optional[str] = None
    ):

        self.base_dir = base_dir

        self._lock = asyncio.Lock()

        self._version = 0

        # =====================================================
        # INSTITUTIONAL DOMAIN STATE
        # =====================================================

        self._state: Dict[str, Any] = {

            # =================================================
            # SYSTEM
            # =================================================

            "system": {

                "start_time":
                    time.time(),

                "pid":
                    os.getpid(),

                "last_heartbeat":
                    time.time(),

                "ws_connected":
                    False,

                "exchange_connected":
                    False,

                "latency":
                    0
            },

            # =================================================
            # MARKET
            # =================================================

            "market": {

                "symbol":
                    "BTCUSDT",

                "price":
                    0.0,

                "spread":
                    0.0,

                "volume":
                    0.0,

                "volatility":
                    0.0,

                "session":
                    "UNKNOWN",

                "candles":
                    [],

                "last_price_ts":
                    0
            },

            # =================================================
            # ACCOUNT
            # =================================================

            "account": {

                "balance":
                    0.0,

                "equity":
                    0.0,

                "initial_balance":
                    0.0,

                "available_margin":
                    0.0,

                "used_margin":
                    0.0,

                "unrealized_pnl":
                    0.0,

                "realized_pnl":
                    0.0
            },

            # =================================================
            # STRATEGY
            # =================================================

            "strategy": {

                "regime":
                    "UNKNOWN",

                "signal":
                    None,

                "signal_side":
                    None,

                "signal_tier":
                    None,

                "adx":
                    0.0,

                "volatility":
                    0.0,

                "sweep":
                    False,

                "displacement":
                    False,

                "chop":
                    False,

                "volatility_ok":
                    False
            },

            # =================================================
            # EXECUTION
            # =================================================

            "execution": {

                "r":
                    0.0,

                "contracts":
                    0,

                "pyramids":
                    0,

                "cooldown":
                    False,

                "break_even":
                    False,

                "trailing":
                    False
            },

            # =================================================
            # OPEN TRADE
            # =================================================

            "open_trade": {

                "active":
                    False,

                "trade_id":
                    None,

                "side":
                    None,

                "entry":
                    0.0,

                "sl":
                    0.0,

                "tp":
                    0.0,

                "unrealized":
                    0.0,

                "r_multiple":
                    0.0
            },

            # =================================================
            # RISK
            # =================================================

            "risk": {

                "drawdown":
                    0.0,

                "loss_streak":
                    0,

                "enabled":
                    True,

                "open_exposure":
                    0.0,

                "max_exposure":
                    1.0
            },

            # =================================================
            # PERFORMANCE
            # =================================================

            "performance": {

                "winrate":
                    0.0,

                "profit_factor":
                    0.0,

                "expectancy":
                    0.0,

                "daily_pnl":
                    0.0,

                "weekly_pnl":
                    0.0,

                "monthly_pnl":
                    0.0
            },

            # =================================================
            # TELEMETRY
            # =================================================

            "telemetry": {

                "logs":
                    [],

                "decisions":
                    [],

                "commentary":
                    [],

                "warnings":
                    []
            },

            # =================================================
            # CHART DATA
            # =================================================

            "equity_curve":
                []
        }

    # =========================================================
    # INTERNAL
    # =========================================================

    def _touch(self):

        self._version += 1

    # =========================================================
    # DOT PATH UTILITIES
    # =========================================================

    def _resolve_path(
        self,
        path: str,
        create_missing=False
    ):

        keys = path.split(".")

        current = self._state

        for key in keys[:-1]:

            if key not in current:

                if create_missing:

                    current[key] = {}

                else:

                    return None, None

            current = current[key]

        return current, keys[-1]

    # =========================================================
    # PATH SET
    # =========================================================

    async def set_path(
        self,
        path: str,
        value: Any
    ):

        async with self._lock:

            parent, key = self._resolve_path(
                path,
                create_missing=True
            )

            parent[key] = value

            self._touch()

    # =========================================================
    # PATH GET
    # =========================================================

    async def get_path(
        self,
        path: str,
        default=None
    ):

        async with self._lock:

            keys = path.split(".")

            current = self._state

            for key in keys:

                if not isinstance(current, dict):

                    return default

                if key not in current:

                    return default

                current = current[key]

            return copy.deepcopy(current)

    # =========================================================
    # SYNC COMPATIBILITY
    # =========================================================

    def set_sync(
        self,
        key,
        value
    ):

        parent, k = self._resolve_path(
            key,
            create_missing=True
        )

        parent[k] = value

        self._touch()


    def get_sync(
        self,
        key,
        default=None
    ):

        keys = key.split(".")

        current = self._state

        for k in keys:

            if not isinstance(current, dict):
                return default

            if k not in current:
                return default

            current = current[k]

        return copy.deepcopy(current)

    # =========================================================
    # LEGACY COMPATIBILITY
    # =========================================================

    async def get(
        self,
        key,
        default=None
    ):

        return await self.get_path(
            key,
            default
        )

    async def set(
        self,
        key,
        value
    ):

        await self.set_path(
            key,
            value
        )

    def _deep_update(
        self,
        target,
        updates
    ):

        for k, v in updates.items():

            if (
                isinstance(v, dict)
                and isinstance(
                    target.get(k),
                    dict
                )
            ):

                self._deep_update(
                    target[k],
                    v
                )

            else:

                target[k] = v

    async def update(
        self,
        data: Dict[str, Any]
    ):

        async with self._lock:

            self._deep_update(
                self._state,
                data
            )

            self._touch()

    # =========================================================
    # SNAPSHOT
    # =========================================================

    async def snapshot(self):

        async with self._lock:

            snapshot = copy.deepcopy(
                self._state
            )

            snapshot["_version"] = (
                self._version
            )

            return snapshot

    # =========================================================
    # MARKET HELPERS
    # =========================================================

    async def set_price(
        self,
        price: float
    ):

        async with self._lock:

            self._state["market"]["price"] = (
                float(price)
            )

            self._state["market"][
                "last_price_ts"
            ] = time.time()

            self._touch()

    async def get_price(self):

        async with self._lock:

            return float(

                self._state["market"].get(
                    "price",
                    0.0
                )
            )

    async def set_candles(
        self,
        candles
    ):

        async with self._lock:

            self._state["market"][
                "candles"
            ] = candles

            self._touch()

    # =========================================================
    # ACCOUNT HELPERS
    # =========================================================

    async def set_balance(
        self,
        value: float
    ):

        async with self._lock:

            self._state["account"][
                "balance"
            ] = float(value)

            self._touch()

    async def get_balance(self):

        async with self._lock:

            return float(

                self._state["account"].get(
                    "balance",
                    0.0
                )
            )

    async def set_equity(
        self,
        value: float
    ):

        async with self._lock:

            self._state["account"][
                "equity"
            ] = float(value)

            self._touch()

    async def get_equity(self):

        async with self._lock:

            return float(

                self._state["account"].get(
                    "equity",
                    0.0
                )
            )

    # =========================================================
    # OPEN TRADE
    # =========================================================

    async def get_open_trade(self):

        async with self._lock:

            return copy.deepcopy(

                self._state["open_trade"]
            )

    async def set_open_trade(
        self,
        trade
    ):

        async with self._lock:

            self._state[
                "open_trade"
            ] = trade

            self._touch()

    async def clear_open_trade(self):

        async with self._lock:

            self._state["open_trade"] = {

                "active": False,
                "trade_id": None,
                "side": None,
                "entry": 0.0,
                "sl": 0.0,
                "tp": 0.0,
                "unrealized": 0.0,
                "r_multiple": 0.0
            }
            self._touch()

    # =========================================================
    # LOGGING
    # =========================================================

    async def add_log(
        self,
        log
    ):

        async with self._lock:

            logs = self._state[
                "telemetry"
            ].setdefault(
                "logs",
                []
            )

            logs.append(log)

            if len(logs) > 500:

                self._state["telemetry"][
                    "logs"
                ] = logs[-300:]

            self._touch()

    async def add_decision(
        self,
        decision
    ):

        async with self._lock:

            decisions = self._state[
                "telemetry"
            ].setdefault(
                "decisions",
                []
            )

            decisions.append(decision)

            if len(decisions) > 500:

                self._state["telemetry"][
                    "decisions"
                ] = decisions[-300:]

            self._touch()

    # =========================================================
    # EQUITY CURVE
    # =========================================================

    async def append_equity(
        self,
        equity
    ):

        async with self._lock:

            curve = self._state.setdefault(
                "equity_curve",
                []
            )

            curve.append({

                "t":
                    time.time(),

                "equity":
                    float(equity)
            })

            if len(curve) > 2000:

                self._state[
                    "equity_curve"
                ] = curve[-1500:]

            self._touch()

    async def get_equity_curve(self):

        async with self._lock:

            return copy.deepcopy(

                self._state.get(
                    "equity_curve",
                    []
                )
            )

    # =========================================================
    # HEARTBEAT
    # =========================================================

    async def heartbeat(self):

        async with self._lock:

            self._state["system"][
                "last_heartbeat"
            ] = time.time()

            self._touch()

    # =========================================================
    # RESET
    # =========================================================

    async def reset_runtime(self):

        async with self._lock:

            base_dir = self.base_dir

        self.__init__(base_dir)