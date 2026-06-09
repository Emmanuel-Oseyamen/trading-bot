# ============================================================
# INSTITUTIONAL REALTIME WEBSOCKET SERVER
# CLEAN SNAPSHOT CONTRACT VERSION
# ============================================================

import asyncio
import time
import os
import logging
import socketio
from collections import deque

from core.exchange.bitget import BitgetExchange
from core.telemetry.schema import DashboardSnapshot
from core.telemetry.unified_snapshot import UnifiedSnapshotBuilder
from core.strategy.smc_engine import SMCEngine


# ============================================================
# CONFIG
# ============================================================

SYMBOL = "BTCUSDT"
CANDLE_INTERVAL = 60

START_TIME = time.time()

smc_engine = SMCEngine()

# ============================================================
# LOGGING
# ============================================================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s"
)

def log_snapshot(price, snapshot, signal):
    indicators = snapshot.get("indicators", {}) if snapshot else {}

    regime = indicators.get("regime", "N/A")
    volatility = indicators.get("volatility", "N/A")
    atr = indicators.get("atr", "N/A")
    confluence = indicators.get("confluence", "N/A")
    displacement = indicators.get("displacement", "N/A")
    liquidity = indicators.get("liquidity_sweep", False)
    exec_gate = indicators.get("execution_gate", "UNKNOWN")

    equity = snapshot.get("equity", 0) if snapshot else 0

    logging.info(
        f"[SNAPSHOT] "
        f"PRICE=${price:,.2f} | "
        f"EQUITY=${equity:,.2f} | "
        f"REGIME={regime} | "
        f"VOL={volatility} | "
        f"ATR={atr} | "
        f"CONFLUENCE={confluence}% | "
        f"LIQUIDITY={'YES' if liquidity else 'NO'} | "
        f"DISPLACEMENT={displacement} | "
        f"EXEC-GATE={exec_gate}"
    )

# ============================================================
# SOCKET SERVER
# ============================================================

sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins="*",
    ping_timeout=20,
    ping_interval=25
)

app = socketio.ASGIApp(
    sio,
    socketio_path="socket.io"
)

# ============================================================
# EXCHANGE
# ============================================================

exchange = BitgetExchange(
    api_key="YOUR_API_KEY",
    secret="YOUR_SECRET",
    passphrase="YOUR_PASSPHRASE"
)

# ============================================================
# STATE CACHE
# ============================================================

connected_clients = set()

cached_balance = None
cached_position = None

last_balance_update = 0
last_position_update = 0

candle_history = deque(maxlen=1000)
current_candle = None

INITIAL_BALANCE = None

runtime_state = {
    "system": {
        "pid": os.getpid(),
        "start_time": time.time(),
        "last_heartbeat": time.time()
    }
}


# ============================================================
# HELPERS
# ============================================================

def safe_float(x, default=0.0):
    try:
        return float(x)
    except:
        return default


def normalize_side(side):
    if not side:
        return None
    side = str(side).lower()
    if side in ["buy", "long"]:
        return "LONG"
    if side in ["sell", "short"]:
        return "SHORT"
    return None

# ============================================================
# PRELOAD HISTORICAL CANDLES
# ============================================================

async def preload_historical_candles():

    global candle_history

    try:

        candles = await exchange.get_klines(
            SYMBOL,
            "1m",
            limit=200
        )
        print(candles[:2])
        candle_history.clear()

        for k in candles:

            candle_history.append({

                "time": int(k[0]) // 1000,

                "open": float(k[1]),
                "high": float(k[2]),
                "low": float(k[3]),
                "close": float(k[4]),

                "volume": float(k[5]),

                "final": True
            })

        logging.info(
            f"[CANDLES] Loaded {len(candle_history)} historical candles"
        )

    except Exception as e:

        logging.exception(
            f"[PRELOAD CANDLES ERROR] {e}"
        )

# ============================================================
# CANDLES
# ============================================================

def build_candles(price: float):
    global current_candle

    now = int(time.time())
    bucket = now - (now % CANDLE_INTERVAL)

    if current_candle is None:
        current_candle = {
            "time": bucket,
            "open": price,
            "high": price,
            "low": price,
            "close": price,
            "volume": 1,
            "final": False
        }
        return list(candle_history) + [current_candle]

    if bucket != current_candle["time"]:
        current_candle["final"] = True
        candle_history.append(current_candle)

        current_candle = {
            "time": bucket,
            "open": price,
            "high": price,
            "low": price,
            "close": price,
            "volume": 1,
            "final": False
        }

    else:
        current_candle["high"] = max(current_candle["high"], price)
        current_candle["low"] = min(current_candle["low"], price)
        current_candle["close"] = price
        current_candle["volume"] += 1

    return list(candle_history) + [current_candle]


# ============================================================
# MARKET LOOP
# ============================================================

async def market_loop():
    global cached_balance, cached_position
    global last_balance_update, last_position_update

    logging.info("[WS] Market loop started")

    while True:
        try:
            now = time.time()

            price = await exchange.get_price(SYMBOL)

            if price is None or price <= 0:
                logging.warning("[PRICE] invalid price ignored")
                await asyncio.sleep(1)
                continue
            runtime_state["system"]["last_heartbeat"] = time.time()

            # BALANCE
            if cached_balance is None or now - last_balance_update > 10:
                cached_balance = await exchange.get_balance()
                last_balance_update = now

            # POSITION
            if now - last_position_update > 3:
                cached_position = await exchange.get_open_position()
                last_position_update = now

            builder = UnifiedSnapshotBuilder()

            indicators = {}

            signal = smc_engine.evaluate(
                tf5=candle_history,
                tf30=candle_history,
                tf1h=candle_history,
                bias="neutral",
                regime="TRENDING"
            )
  
            snapshot = builder.build(
                runtime=runtime_state,
                price=price,
                candles=candle_history,
                indicators=indicators,
                signal=signal,
                balance=cached_balance,
                position=cached_position
            )

            await sio.emit("update_state", snapshot)

            if int(now) % 10 == 0:
                logging.debug(f"[RAW SNAPSHOT DUMP] {snapshot}")

            log_snapshot(price, snapshot, signal)

            health_fields = [
                snapshot.get("indicators", {}).get("atr"),
                snapshot.get("indicators", {}).get("confluence"),
                snapshot.get("indicators", {}).get("volatility"),
                snapshot.get("indicators", {}).get("displacement"),
            ]

            data_health = sum(1 for x in health_fields if x not in [None, 0, "N/A"]) / len(health_fields) * 100

            logging.info(f"[DATA HEALTH] {data_health:.0f}%")

        except Exception as e:
            logging.exception(f"[MARKET LOOP ERROR] {e}")

        await asyncio.sleep(1)

# ============================================================
# HISTORY ROUTE
# ============================================================

# ============================================================
# HISTORY EVENT
# ============================================================

@sio.event
async def get_history(sid, data):

    try:

        timeframe = data.get("timeframe", "1m")

        candles = await exchange.get_klines(
            SYMBOL,
            timeframe,
            limit=300
        )

        formatted = []

        for k in candles:

            formatted.append({

                "time": int(k[0]),

                "open": float(k[1]),
                "high": float(k[2]),
                "low": float(k[3]),
                "close": float(k[4]),

                "volume": float(k[5]),

                "final": True
            })

        await sio.emit(
            "history_response",
            {
                "timeframe": timeframe,
                "candles": formatted
            },
            room=sid
        )

        logging.info(
            f"[HISTORY] Sent {len(formatted)} candles for {timeframe}"
        )

    except Exception as e:

        logging.exception(
            f"[HISTORY ERROR] {e}"
        )

# ============================================================
# SOCKET EVENTS
# ============================================================

@sio.event
async def connect(sid, environ):
    connected_clients.add(sid)

    logging.info(f"[CLIENT CONNECTED] {sid}")

    if len(connected_clients) == 1:
        await preload_historical_candles()
        asyncio.create_task(market_loop())


@sio.event
async def disconnect(sid):
    connected_clients.discard(sid)
    logging.info(f"[CLIENT DISCONNECTED] {sid}")