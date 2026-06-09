# =========================================================
# core/telemetry/websocket_stream.py
# GRANDE FINALE WS TELEMETRY
# =========================================================

from __future__ import annotations

import asyncio
import logging
import time
from typing import Dict, Any, Optional


class WebsocketStream:

    def __init__(
        self,
        sio,
        state
    ):

        self.sio = sio
        self.state = state

        self.last_emit = 0

        self.min_emit_interval = 0.20

        self.enabled = True

    # =========================================================
    # RAW EMIT
    # =========================================================

    async def emit(
        self,
        event: str,
        payload: Dict[str, Any]
    ):

        if not self.enabled:
            return

        try:

            await self.sio.emit(
                event,
                payload
            )

        except Exception as e:

            logging.error(
                f"[WS STREAM ERROR] {e}"
            )
    # =========================================================
    # BROADCAST COMPATIBILITY
    # =========================================================

    async def broadcast(
        self,
        event,
        payload=None
    ):

        # ---------------------------------------------
        # broadcast(snapshot)
        # -> defaults to update_state
        # ---------------------------------------------

        if payload is None:

            payload = event
            event = "update_state"

        await self.emit(
            event,
            payload
        )

    # =========================================================
    # THROTTLED STATE EMIT
    # =========================================================

    async def emit_state(
        self,
        payload: Dict[str, Any]
    ):

        now = time.time()

        if (
            now - self.last_emit
            <
            self.min_emit_interval
        ):
            return

        self.last_emit = now

        await self.emit(
            "update_state",
            payload
        )

    # =========================================================
    # LOG STREAM
    # =========================================================

    async def emit_log(
        self,
        level: str,
        message: str
    ):

        payload = {
            "timestamp": time.time(),
            "level": level,
            "message": message
        }

        await self.emit(
            "log",
            payload
        )

    # =========================================================
    # TRADE STREAM
    # =========================================================

    async def emit_trade(
        self,
        trade_id: str,
        event: str,
        details: Optional[dict] = None
    ):

        payload = {
            "trade_id": trade_id,
            "event": event,
            "details": details or {},
            "timestamp": time.time()
        }

        await self.emit(
            "trade_event",
            payload
        )

    # =========================================================
    # RISK STREAM
    # =========================================================

    async def emit_risk(
        self,
        risk_state: Dict[str, Any]
    ):

        await self.emit(
            "risk_update",
            risk_state
        )

    # =========================================================
    # HEARTBEAT
    # =========================================================

    async def heartbeat_loop(self):

        while True:

            try:

                payload = {
                    "timestamp": time.time(),
                    "status": "online"
                }

                await self.emit(
                    "heartbeat",
                    payload
                )

            except Exception as e:

                logging.error(
                    f"[HEARTBEAT ERROR] {e}"
                )

            await asyncio.sleep(10)