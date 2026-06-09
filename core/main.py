# =========================================================
# main.py
# GRANDE FINALE ENTRY POINT
# =========================================================

from __future__ import annotations

import os
import asyncio
import logging
import signal
import time

# =========================================================
# CORE IMPORTS
# =========================================================

from core.state.runtime_state import RuntimeState
from core.state.persistence import PersistenceManager

from core.exchange.bitget import BitgetExchange

from core.market.datafeed import DataFeed
from core.market.indicators import IndicatorPipeline

from core.strategy.engine import StrategyEngine

from core.risk.risk_manager import RiskManager
from core.risk.risk_gate import RiskGate

from core.execution.lifecycle import TradeLifecycleManager
from core.execution.execution_manager import ExecutionManager

from core.orchestration.orchestrator import TradingOrchestrator
from core.orchestration.supervisor import Supervisor
from core.orchestration.task_registry import TaskRegistry
from core.orchestration.recovery import recover_open_trade

from core.telemetry.logging import configure_logging
from core.telemetry.websocket_stream import WebsocketStream
from core.telemetry.snapshot_builder import SnapshotBuilder


# =========================================================
# SOCKET SERVER (OPTIONAL EXTERNAL)
# =========================================================

from ws_server import sio


# =========================================================
# EXCHANGE FACTORY
# =========================================================

def build_exchange():

    api_key = os.getenv("BITGET_API_KEY")
    secret = os.getenv("BITGET_SECRET")
    passphrase = os.getenv("BITGET_PASSPHRASE")

    if not all([api_key, secret, passphrase]):

        raise RuntimeError(
            "Missing exchange credentials"
        )

    return BitgetExchange(
        api_key,
        secret,
        passphrase
    )


# =========================================================
# CONTEXT BUILDER
# =========================================================

class BotContext:

    def __init__(self, **kwargs):

        self.__dict__.update(kwargs)


def build_context(BASE_DIR):

    os.makedirs(BASE_DIR, exist_ok=True)

    # =====================================================
    # STATE
    # =====================================================

    state = RuntimeState(BASE_DIR)

    persistence = PersistenceManager(state)

    state.set_sync(
        "system.pid",
        os.getpid()
    )

    state.set_sync(
        "system.start_time",
        time.time()
    )

    # =====================================================
    # EXCHANGE
    # =====================================================

    exchange = build_exchange()

    # =====================================================
    # MARKET LAYER
    # =====================================================

    datafeed = DataFeed(
        state,
        symbol="BTCUSDT",
        tf_list=["5m", "30m", "1H"],
        rest_url="https://api.bitget.com",
        ws_url="wss://ws.bitget.com/v2/ws/public"
    )

    strategy = StrategyEngine(state)

    # =====================================================
    # RISK LAYER
    # =====================================================

    risk = RiskManager()

    risk_gate = RiskGate(state)

    # =====================================================
    # EXECUTION LAYER
    # =====================================================

    lifecycle = TradeLifecycleManager(
        state,
        exchange
    )

    executor = ExecutionManager(
        state,
        exchange,
        risk_gate,
        lifecycle,
        datafeed
    )

    # =====================================================
    # TELEMETRY
    # =====================================================

    ws_stream = WebsocketStream(sio, state)

    snapshot_builder = SnapshotBuilder(state)

    # =====================================================
    # ORCHESTRATION
    # =====================================================

    orchestrator = TradingOrchestrator(
        state,
        datafeed,
        strategy,
        risk,
        lifecycle,
        executor,
        risk_gate,
        contract_size=0.00001,
        sio=sio
    )

    supervisor = Supervisor(
        state,
        exchange,
        lifecycle,
        executor,
        datafeed
    )

    tasks = TaskRegistry()

    return BotContext(
        state=state,
        persistence=persistence,
        exchange=exchange,
        datafeed=datafeed,
        strategy=strategy,
        risk=risk,
        risk_gate=risk_gate,
        lifecycle=lifecycle,
        executor=executor,
        ws_stream=ws_stream,
        snapshot_builder=snapshot_builder,
        orchestrator=orchestrator,
        supervisor=supervisor,
        tasks=tasks
    )


# =========================================================
# BACKGROUND TASKS
# =========================================================

async def start_background(ctx: BotContext):

    ctx.tasks.create(
        "balance_sync",
        balance_sync_loop(ctx)
    )

    ctx.tasks.create(
        "reconciliation",
        reconciliation_loop(ctx)
    )

    ctx.tasks.create(
        "state_persist",
        state_save_loop(ctx)
    )

    ctx.tasks.create(
        "heartbeat",
        ctx.ws_stream.heartbeat_loop()
    )

    ctx.tasks.create(
        "telemetry",
        telemetry_loop(ctx)
    )


# =========================================================
# BALANCE SYNC
# =========================================================

async def balance_sync_loop(ctx):

    while True:

        try:

            balance = await ctx.exchange.get_balance()

            if balance:

                real_equity = float(balance.equity)

                local_equity = await ctx.state.get_equity()

                if abs(local_equity - real_equity) > 0.01:

                    await ctx.state.set_balance(
                        real_equity
                    )

                    await ctx.state.set_equity(
                        real_equity
                    )

                    logging.info(
                        f"[BALANCE] Synced {real_equity}"
                    )

        except Exception as e:

            logging.error(
                f"[BALANCE ERROR] {e}"
            )

        await asyncio.sleep(30)


# =========================================================
# STATE SAVE LOOP
# =========================================================

async def state_save_loop(ctx):

    while True:

        try:

            await ctx.persistence.save()

        except Exception as e:

            logging.error(
                f"[STATE SAVE ERROR] {e}"
            )

        await asyncio.sleep(5)


# =========================================================
# RECONCILIATION LOOP
# =========================================================

async def reconciliation_loop(ctx):

    while True:

        try:

            await recover_open_trade(
                ctx.state,
                ctx.exchange,
                ctx.lifecycle,
                ctx.executor
            )

        except Exception as e:

            logging.error(
                f"[RECON ERROR] {e}"
            )

        await asyncio.sleep(30)

# =========================================================
# TELEMETRY LOOP
# =========================================================

async def telemetry_loop(ctx):

    while True:

        try:

            price = ctx.datafeed.price

            indicators = await ctx.state.get(
                "indicators",
                {}
            )

            signal = await ctx.state.get(
                "last_signal",
                None
            )

            snapshot = await ctx.snapshot_builder.build(
                price,
                indicators,
                signal
            )

            await ctx.ws_stream.broadcast(
                snapshot
            )

        except Exception as e:

            logging.error(
                f"[TELEMETRY ERROR] {e}"
            )

        await asyncio.sleep(1)

# =========================================================
# SHUTDOWN HANDLER
# =========================================================

def register_shutdown():

    stop_event = asyncio.Event()

    def stop():

        logging.warning(
            "Shutdown signal received"
        )

        stop_event.set()

    # =====================================================
    # WINDOWS SAFE
    # =====================================================

    try:

        loop = asyncio.get_running_loop()

        if hasattr(signal, "SIGINT"):

            loop.add_signal_handler(
                signal.SIGINT,
                stop
            )

        if hasattr(signal, "SIGTERM"):

            loop.add_signal_handler(
                signal.SIGTERM,
                stop
            )

    except NotImplementedError:

        # Windows fallback
        logging.warning(
            "[SYSTEM] Signal handlers unsupported on Windows"
        )

    return stop_event


# =========================================================
# MAIN
# =========================================================

async def main():

    BASE_DIR = "./bot_data"

    configure_logging(BASE_DIR)

    ctx = build_context(BASE_DIR)

    stop_event = register_shutdown()

    # =====================================================
    # START BACKGROUND SYSTEMS
    # =====================================================

    await start_background(ctx)

    # =====================================================
    # WARMUP
    # =====================================================

    await ctx.datafeed.start()

    await ctx.datafeed.preload_candles()
 
    await ctx.risk_gate.initialize()

    # =====================================================
    # RECOVERY
    # =====================================================

    await recover_open_trade(
        ctx.state,
        ctx.exchange,
        ctx.lifecycle,
        ctx.executor
    )

    # =====================================================
    # CORE SYSTEMS
    # =====================================================

    await asyncio.gather(

        ctx.orchestrator.run(),

        ctx.executor.run(),

        ctx.executor.watchdog(),

        ctx.lifecycle.sync_with_exchange(),

        ctx.supervisor.run(),

        stop_event.wait(),

        return_exceptions=True
    )


# =========================================================
# ENTRY
# =========================================================

if __name__ == "__main__":

    try:

        asyncio.run(main())

    except KeyboardInterrupt:

        print("Bot stopped cleanly")