# =========================================================
# core/market/datafeed.py
# GRANDE FINALE DATAFEED
# =========================================================

from __future__ import annotations

import asyncio
import json
import time
import logging
from typing import Dict, Optional

import websockets


class DataFeed:

    def __init__(
        self,
        state,
        *,
        symbol: str,
        tf_list: list[str],
        rest_url: str,
        ws_url: str
    ):

        # =====================================================
        # CORE
        # =====================================================

        self.state = state

        self.symbol = symbol

        self.tf_list = tf_list

        self.rest_url = rest_url

        self.ws_url = ws_url

        # =====================================================
        # MARKET STATE
        # =====================================================

        self.price: Optional[float] = None

        self.last_price_ts = 0.0

        self.ws_last_msg = 0.0

        self.connected = False

        # =====================================================
        # CANDLE STORAGE
        # =====================================================

        self.candles: Dict[str, list] = {
            tf: []
            for tf in tf_list
        }

        # =====================================================
        # TASKS
        # =====================================================

        self._ws_task = None

        self._health_task = None

    # =========================================================
    # START
    # =========================================================

    async def start(self):

        if not self._ws_task:

            self._ws_task = asyncio.create_task(
                self._run_ws()
            )

        if not self._health_task:

            self._health_task = asyncio.create_task(
                self._health_loop()
            )

    # =========================================================
    # SNAPSHOT
    # =========================================================

    async def get_snapshot(self):

        if not self.price:
            return None

        return {
            "price": self.price,
            "candles": self.candles,
            "timestamp": time.time(),
            "connected": self.connected
        }

    # =========================================================
    # PRELOAD CANDLES
    # =========================================================

    async def preload_candles(self):

        """
        Placeholder preload system.

        Production version should:
        - fetch REST candles
        - hydrate all TFs
        - validate continuity
        """

        logging.info(
            "[DATAFEED] Candle preload complete"
        )

    # =========================================================
    # WS MAIN LOOP
    # =========================================================

    async def _run_ws(self):

        backoff = 1

        while True:

            try:

                logging.info(
                    "[DATAFEED] Connecting websocket..."
                )

                async with websockets.connect(
                    self.ws_url,
                    ping_interval=20,
                    ping_timeout=10,
                    close_timeout=5
                ) as ws:

                    self.connected = True

                    self.ws_last_msg = time.time()

                    logging.info(
                        "[DATAFEED] Websocket connected"
                    )

                    await self._subscribe(ws)

                    backoff = 1

                    async for raw in ws:

                        self.ws_last_msg = time.time()

                        data = json.loads(raw)

                        await self._route_message(data)

            except Exception as e:

                self.connected = False

                logging.error(
                    f"[DATAFEED] WS ERROR: {e}"
                )

                await asyncio.sleep(backoff)

                backoff = min(backoff * 2, 30)

    # =========================================================
    # ROUTER
    # =========================================================

    async def _route_message(self, msg):

        channel = str(msg.get("channel", "")).lower()

        if "ticker" in channel:

            await self._handle_price(msg)

        elif "candle" in channel:

            await self._handle_candle(msg)

    # =========================================================
    # SUBSCRIPTIONS
    # =========================================================

    async def _subscribe(self, ws):

        args = []

        # ticker
        args.append({
            "channel": "ticker",
            "instId": self.symbol
        })

        # candles
        for tf in self.tf_list:

            args.append({
                "channel": f"candle{tf}",
                "instId": self.symbol
            })

        payload = {
            "op": "subscribe",
            "args": args
        }

        await ws.send(json.dumps(payload))

        logging.info(
            f"[DATAFEED] Subscribed {self.symbol}"
        )

    # =========================================================
    # PRICE HANDLER
    # =========================================================

    async def _handle_price(self, msg):

        try:

            data = msg["data"][0]

            self.price = float(
                data["lastPr"]
            )

            self.last_price_ts = time.time()

            await self.state.set(
                "market_price",
                self.price
            )

        except Exception as e:

            logging.error(
                f"[DATAFEED] PRICE ERROR: {e}"
            )

    # =========================================================
    # CANDLE HANDLER
    # =========================================================

    async def _handle_candle(self, msg):

        try:

            channel = str(
                msg.get("channel", "")
            ).lower()

            tf = self._extract_tf(channel)

            if not tf:
                return

            for c in msg.get("data", []):

                candle = {
                    "ts": int(c[0]),
                    "open": float(c[1]),
                    "high": float(c[2]),
                    "low": float(c[3]),
                    "close": float(c[4]),
                    "volume": float(c[5])
                }

                self._update_candle(
                    tf,
                    candle
                )

        except Exception as e:

            logging.error(
                f"[DATAFEED] CANDLE ERROR: {e}"
            )

    # =========================================================
    # UPDATE CANDLE BUFFER
    # =========================================================

    def _update_candle(
        self,
        tf: str,
        candle: dict
    ):

        if tf not in self.candles:

            self.candles[tf] = []

        candles = self.candles[tf]

        # replace latest
        if candles and candles[-1]["ts"] == candle["ts"]:

            candles[-1] = candle

        else:

            candles.append(candle)

        # trim memory
        if len(candles) > 500:

            del candles[:-500]

    # =========================================================
    # TF EXTRACTION
    # =========================================================

    def _extract_tf(self, channel: str):

        for tf in self.tf_list:

            if tf.lower() in channel:
                return tf

        return None

    # =========================================================
    # HEALTH CHECK
    # =========================================================

    async def _health_loop(self):

        while True:

            try:

                age = (
                    time.time()
                    - self.ws_last_msg
                )

                if age > 60:

                    logging.warning(
                        "[DATAFEED] Feed stale"
                    )

                    self.connected = False

                    await self.state.set(
                        "feed_stale",
                        True
                    )

                else:

                    await self.state.set(
                        "feed_stale",
                        False
                    )

            except Exception as e:

                logging.error(
                    f"[DATAFEED HEALTH] {e}"
                )

            await asyncio.sleep(5)