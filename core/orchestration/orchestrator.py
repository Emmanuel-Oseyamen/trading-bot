# =========================================================
# core/orchestration/orchestrator.py
# GRANDE FINALE TRADING ORCHESTRATOR
# =========================================================

from __future__ import annotations

import time
import asyncio
import logging
import uuid


from core.market.indicators import (
    IndicatorPipeline
)

from core.telemetry.snapshot_builder import (
    SnapshotBuilder
)

from core.market.sessions import MarketSession


class TradingOrchestrator:

    def __init__(
        self,
        state,
        datafeed,
        strategy,
        risk,
        lifecycle,
        executor,
        risk_gate,
        contract_size,
        sio
    ):

        self.state = state
        self.datafeed = datafeed
        self.strategy = strategy
        self.risk = risk
        self.lifecycle = lifecycle
        self.executor = executor
        self.risk_gate = risk_gate
        self.contract_size = contract_size
        self.sio = sio
        self.trade_lock = asyncio.Lock()
        self.indicators = IndicatorPipeline()
        self.snapshot_builder = (
            SnapshotBuilder(state)
        )
        self.session = MarketSession()

    # =========================================================
    # MAIN LOOP
    # =========================================================

    async def run(self):

        logging.info(
            "[ORCHESTRATOR] Started"
        )

        while True:

            try:

                await self._tick()

            except Exception as e:

                logging.error(
                    f"[ORCHESTRATOR ERROR] {e}"
                )

                await asyncio.sleep(2)

    # =========================================================
    # SINGLE LOOP TICK
    # =========================================================

    async def _tick(self):

        await self.state.set(
            "last_heartbeat",
            time.time()
        )

        market = (
            await self.datafeed.get_snapshot()
        )

        if not market:

            await asyncio.sleep(1)
            return

        market_timestamp = market.get(
            "timestamp"
        )

        if market_timestamp:

            age = (
                time.time()
                - market_timestamp
            )

            if age > 10:

                logging.warning(
                    "[STALE MARKET DATA] "
                    f"{age:.2f}s old"
                )

                await asyncio.sleep(1)
                return

        if not market:

            await asyncio.sleep(1)

            return

        price = market.get("price")
        candles = market.get("candles")

        if not price or not candles:
            await asyncio.sleep(1)
            return

        await self.state.set_price(price)

        allowed = await self._can_trade()

        if not allowed:

            await asyncio.sleep(1)

            return

        indicators = self._build_indicators(
            candles,
            price
        )

        if not indicators:

            await asyncio.sleep(1)

            return

        signal = self._build_signal(
            price,
            indicators
        )

        await self._update_runtime_state(
            indicators,
            signal
        )

        await self._push_snapshot(
            price,
            indicators,
            signal
        )

        if not signal:

            await asyncio.sleep(1)

            return

        contracts = (
            await self._calculate_position_size(
                signal
            )
        )

        if contracts <= 0:

            await asyncio.sleep(1)

            return

        if self.trade_lock.locked():

            logging.info(
                "[TRADE LOCK ACTIVE]"
            )

            return

        async with self.trade_lock:

            await self._execute_trade(
                signal,
                price,
                contracts
            )

        await asyncio.sleep(2)

    # =========================================================
    # INDICATOR ENGINE
    # =========================================================

    def _build_indicators(
        self,
        candles,
        price
    ):

        try:

            tf5 = self.indicators.build(
                candles["5m"]
            )

            tf30 = self.indicators.build(
                candles["30m"]
            )

            tf1h = self.indicators.build(
                candles["1H"]
            )

            if not all([
                tf5 is not None,
                tf30 is not None,
                tf1h is not None
            ]):
                return None

            ema_fast = self.indicators.last(
                tf1h,
                "ema_fast"
            )

            ema_slow = self.indicators.last(
                tf1h,
                "ema_slow"
            )

            atr = self.indicators.last(
                tf30,
                "atr"
            )

            adx = self.indicators.last(
                tf30,
                "adx"
            )

            return {

                "5m": tf5,
                "30m": tf30,
                "1H": tf1h,

                "bias": (
                    "bullish"
                    if ema_fast > ema_slow
                    else "bearish"
                ),

                "adx": adx,

                "volatility": (
                    (atr / price) * 100
                    if price > 0
                    else 0
                ),

                "atr": atr
            }

        except Exception as e:

            logging.error(
                f"[INDICATOR BUILD ERROR] {e}"
            )

            return None

    # =========================================================
    # STRATEGY SIGNAL
    # =========================================================

    def _build_signal(
        self,
        price,
        indicators
    ):

        try:

            return self.strategy.evaluate(
                indicators["5m"],
                indicators["30m"],
                indicators["1H"],
                price,
                indicators["bias"]
            )

        except Exception as e:

            logging.error(
                f"[STRATEGY ERROR] {e}"
            )

            return None

    # =========================================================
    # POSITION SIZE
    # =========================================================

    async def _calculate_position_size(
        self,
        signal
    ):

        try:

            balance = (
                await self.state.get_equity()
            )

            entry = (
                sum(signal.entry_zone) / 2
            )

            contracts, _ = (
                self.risk.size_position(
                    balance=balance,
                    entry_price=entry,
                    stop_loss=signal.sl,
                    tier=signal.tier,
                    contract_size=self.contract_size,
                    max_contracts_fn=lambda _: 10
                )
            )

            if contracts <= 0:
                return 0

            valid, _, _ = (
                self.risk.validate_risk(
                contracts=contracts,
                entry_price=entry,
                stop_loss=signal.sl,
                balance=balance,
                tier=signal.tier,
                contract_size=self.contract_size
            )
        )

            if not valid:
                return 0

            return contracts

        except Exception as e:

            logging.error(
                f"[POSITION SIZE ERROR] {e}"
            )

            return 0

    # =========================================================
    # TRADE GATE
    # =========================================================

    async def _can_trade(self):

        try:

            enabled = await self.state.get(
                "trading_enabled",
                True
            )

            if not enabled:
                return False

            open_trade = (
                await self.state.get_open_trade()
            )

            if open_trade and open_trade.get("active"):
                return False

            if await self.state.in_cooldown():
                return False

            equity = (
                await self.state.get_equity()
            )

            current_hour = int(time.time() // 3600 % 24)

            if not self.session.allow_trading(current_hour):
                logging.info("[SESSION FILTER] Low liquidity period - trade blocked")
                return False

            await self.risk_gate.update_equity(
                equity
            )

            if not self.risk_gate.allow_trade():
                return False

            return True

        except Exception as e:

            logging.error(
                f"[TRADE GATE ERROR] {e}"
            )

            return False

    # =========================================================
    # EXECUTION
    # =========================================================

    async def _execute_trade(
        self,
        signal,
        price,
        contracts
    ):

        try:

            trade_id = str(
                uuid.uuid4()
            )

            trade = await self.lifecycle.create_trade(
                symbol="BTCUSDT",
                side=signal.side,
                entry_price=price,
                stop_loss=signal.sl,
                contracts=contracts,
                tier=signal.tier,
                metadata={
                    "signal": signal.__dict__
                }
            )
            if not trade:
                return

            if hasattr(signal, "meta"):

                trade.metadata["signal_meta"] = (
                    signal.meta
                )

            entry_price = (
                sum(signal.entry_zone) / 2
            )

            market_fill = (
                self._should_market_fill(
                    signal,
                    price,
                    entry_price
                )
            )

            order_type = (
                "market"
                if market_fill
                else "limit"
            )

            order = (
                await self.lifecycle.execute_entry(
                    trade_id=trade.trade_id,
                    order_type=order_type,
                    limit_price=entry_price
                )
            )

            if not order:
                return

            await self.executor.register_trade(
                trade_id=trade.trade_id,
                side=trade.side,
                entry=price,
                stop=signal.sl,
                contracts=contracts
            )

            logging.info(
                f"[TRADE OPENED] "
                f"{signal.side.upper()} "
                f"{contracts}"
            )

        except Exception as e:

            logging.error(
                f"[EXECUTION ERROR] {e}"
            )

    # =========================================================
    # MARKET FILL DECISION
    # =========================================================

    def _should_market_fill(
        self,
        signal,
        current_price,
        entry_price
    ):

        try:

            distance_pct = abs(
                current_price -
                entry_price
            ) / entry_price

            max_distance = 0.002

            if distance_pct > max_distance:

                logging.info(
                    "[ENTRY TOO FAR] "
                    f"Current={current_price} "
                    f"Entry={entry_price}"
                )

                return False

            if signal.side == "buy":

                return (
                    current_price
                    <= entry_price
                )

            return (
                current_price
                >= entry_price
            )

        except Exception as e:

            logging.error(
                f"[MARKET FILL ERROR] {e}"
            )

            return False
    # =========================================================
    # SNAPSHOT STREAM
    # =========================================================

    async def _push_snapshot(
        self,
        price,
        indicators,
        signal
    ):

        try:

            snapshot = (
                await self.snapshot_builder.build(
                    price,
                    indicators,
                    signal
                )
            )

            await self.sio.emit(
                "update_state",
                snapshot
            )

        except Exception as e:

            logging.error(
                f"[SNAPSHOT ERROR] {e}"
            )

    # =========================================================
    # STATE STREAMS
    # =========================================================

    async def _update_runtime_state(
        self,
        indicators,
        signal
    ):

        try:

            regime = self.strategy.smc.detect_regime(
                indicators
            )

            await self.state.set(
                "regime",
                regime
            )

            await self.state.set(
                "atr",
                indicators["atr"]
            )

            await self.state.set(
                "last_signal",
                {
                    "side": (
                        signal.side
                        if signal
                        else None
                    ),

                    "tier": (
                        signal.tier
                        if signal
                        else None
                    ),

                    "adx": indicators["adx"],

                    "volatility": indicators[
                        "volatility"
                    ],

                    "regime": indicators[
                        "bias"
                    ]
                }
            )

        except Exception as e:

            logging.error(
                f"[STATE STREAM ERROR] {e}"
            )