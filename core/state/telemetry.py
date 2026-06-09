# core/state/telemetry.py

import time
import logging


class StateTelemetry:

    def __init__(self, state):
        self.state = state

    async def log_event(self, event_type: str, data: dict):
        snapshot = await self.state.snapshot()

        logging.info(
            f"[EVENT] {event_type} | {data} | STATE_KEYS={list(snapshot.keys())}"
        )

    async def heartbeat(self):
        await self.state.set("last_heartbeat", time.time())