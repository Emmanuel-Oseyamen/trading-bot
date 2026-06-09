# =========================================================
# core/telemetry/snapshot_builder.py
# INSTITUTIONAL SNAPSHOT BUILDER v2
# THIN-MAPPER ARCHITECTURE
# =========================================================

from __future__ import annotations

import copy
import os
import time

from typing import Dict, Any

from core.telemetry.schema import DashboardSnapshot


class SnapshotBuilder:

    def __init__(self, state):

        self.state = state

    # =========================================================
    # BUILD SNAPSHOT
    # =========================================================

    async def build(

        self,
        price=None,
        indicators=None,
        signal=None

    ):

        # =====================================================
        # FULL STATE SNAPSHOT
        # =====================================================

        runtime = await self.state.snapshot()

        snapshot = DashboardSnapshot()

        # =====================================================
        # SYSTEM
        # =====================================================

        system = runtime.get(
            "system",
            {}
        )

        snapshot.system.pid = system.get(
            "pid",
            os.getpid()
        )

        snapshot.system.uptime = int(

            time.time()

            -

            system.get(
                "start_time",
                time.time()
            )
        )

        snapshot.system.heartbeat_age = (

            time.time()

            -

            system.get(
                "last_heartbeat",
                time.time()
            )
        )

        # =====================================================
        # MARKET
        # =====================================================

        market = runtime.get(
            "market",
            {}
        )

        # live override support
        if price is not None:

            market["price"] = price

        snapshot.price.price = float(

            market.get(
                "price",
                0.0
            )
        )

        snapshot.price.symbol = market.get(
            "symbol",
            "BTCUSDT"
        )

        snapshot.candles = market.get(
            "candles",
            []
        )

        # =====================================================
        # STRATEGY
        # =====================================================

        strategy = runtime.get(
            "strategy",
            {}
        )

        # optional live overrides
        if indicators:

            strategy.update({

                "regime":
                    indicators.get(
                        "bias",
                        strategy.get(
                            "regime"
                        )
                    ),

                "adx":
                    indicators.get(
                        "adx",
                        strategy.get(
                            "adx"
                        )
                    ),

                "volatility":
                    indicators.get(
                        "volatility",
                        strategy.get(
                            "volatility"
                        )
                    ),

                "sweep":
                    indicators.get(
                        "sweep",
                        strategy.get(
                            "sweep"
                        )
                    ),

                "displacement":
                    indicators.get(
                        "displacement",
                        strategy.get(
                            "displacement"
                        )
                    ),

                "chop":
                    indicators.get(
                        "chop",
                        strategy.get(
                            "chop"
                        )
                    ),

                "volatility_ok":
                    indicators.get(
                        "volatility_ok",
                        strategy.get(
                            "volatility_ok"
                        )
                    )
            })

        # live signal override
        if signal:

            strategy["signal_side"] = (
                signal.side
            )

            strategy["signal_tier"] = (
                signal.tier
            )

        snapshot.strategy.regime = (
            strategy.get(
                "regime",
                "UNKNOWN"
            )
        )

        snapshot.strategy.adx = float(
            strategy.get(
                "adx",
                0.0
            )
        )

        snapshot.strategy.volatility = float(
            strategy.get(
                "volatility",
                0.0
            )
        )

        snapshot.strategy.sweep = bool(
            strategy.get(
                "sweep",
                False
            )
        )

        snapshot.strategy.displacement = bool(
            strategy.get(
                "displacement",
                False
            )
        )

        snapshot.strategy.chop = bool(
            strategy.get(
                "chop",
                False
            )
        )

        snapshot.strategy.volatility_ok = bool(
            strategy.get(
                "volatility_ok",
                False
            )
        )

        snapshot.strategy.signal_side = (
            strategy.get(
                "signal_side"
            )
        )

        snapshot.strategy.signal_tier = (
            strategy.get(
                "signal_tier"
            )
        )

        # =====================================================
        # ACCOUNT
        # =====================================================

        account = runtime.get(
            "account",
            {}
        )

        snapshot.balance = float(
            account.get(
                "balance",
                0.0
            )
        )

        snapshot.equity = float(
            account.get(
                "equity",
                0.0
            )
        )

        snapshot.initial_balance = float(
            account.get(
                "initial_balance",
                0.0
            )
        )

        # =====================================================
        # RISK
        # =====================================================

        risk = runtime.get(
            "risk",
            {}
        )

        snapshot.risk.drawdown = float(
            risk.get(
                "drawdown",
                0.0
            )
        )

        snapshot.risk.loss_streak = int(
            risk.get(
                "loss_streak",
                0
            )
        )

        snapshot.risk.enabled = bool(
            risk.get(
                "enabled",
                True
            )
        )

        snapshot.risk.open_exposure = float(
            risk.get(
                "open_exposure",
                0.0
            )
        )

        snapshot.risk.max_exposure = float(
            risk.get(
                "max_exposure",
                1.0
            )
        )

        # =====================================================
        # OPEN TRADE
        # =====================================================

        trade = runtime.get(
            "open_trade",
            {}
        )

        snapshot.open_trade.active = bool(
            trade.get(
                "active",
                False
            )
        )

        snapshot.open_trade.trade_id = (
            trade.get(
                "trade_id"
            )
        )

        snapshot.open_trade.side = (
            trade.get(
                "side"
            )
        )

        snapshot.open_trade.entry = float(
            trade.get(
                "entry",
                0.0
            )
        )

        snapshot.open_trade.sl = float(
            trade.get(
                "sl",
                0.0
            )
        )

        snapshot.open_trade.tp = float(
            trade.get(
                "tp",
                0.0
            )
        )

        snapshot.open_trade.unrealized = float(
            trade.get(
                "unrealized",
                0.0
            )
        )

        snapshot.open_trade.r_multiple = float(
            trade.get(
                "r_multiple",
                0.0
            )
        )

        # =====================================================
        # EXECUTION
        # =====================================================

        execution = runtime.get(
            "execution",
            {}
        )

        snapshot.execution.r = float(
            execution.get(
                "r",
                0.0
            )
        )

        snapshot.execution.pyramids = int(
            execution.get(
                "pyramids",
                0
            )
        )

        snapshot.execution.contracts = int(
            execution.get(
                "contracts",
                0
            )
        )

        # =====================================================
        # PERFORMANCE
        # =====================================================

        snapshot.performance = copy.deepcopy(

            runtime.get(
                "performance",
                {}
            )
        )

        # =====================================================
        # TELEMETRY
        # =====================================================

        telemetry = runtime.get(
            "telemetry",
            {}
        )

        snapshot.commentary = (

            telemetry.get(
                "commentary",
                []
            )

        )[-20:]

        snapshot.decisions = (

            telemetry.get(
                "decisions",
                []
            )

        )[-50:]

        snapshot.logs = (

            telemetry.get(
                "logs",
                []
            )

        )[-100:]

        # =====================================================
        # EQUITY CURVE
        # =====================================================

        snapshot.equity_curve = (

            runtime.get(
                "equity_curve",
                []
            )

        )[-500:]

        # =====================================================
        # RAW TELEMETRY
        # =====================================================

        snapshot.ws_connected = bool(

            system.get(
                "ws_connected",
                False
            )
        )

        snapshot.exchange_connected = bool(

            system.get(
                "exchange_connected",
                False
            )
        )

        snapshot.latency = float(

            system.get(
                "latency",
                0
            )
        )

        # =====================================================
        # VERSIONING
        # =====================================================

        snapshot.version = runtime.get(
            "_version",
            0
        )

        # =====================================================
        # FINAL SERIALIZATION
        # =====================================================

        return snapshot.to_dict()