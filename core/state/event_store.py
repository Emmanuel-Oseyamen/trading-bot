# core/state/event_store.py

import time
import asyncio


class EventStore:

    def __init__(self):
        self.events = []
        self.lock = asyncio.Lock()

    async def add(self, event_type: str, payload: dict):
        async with self.lock:
            self.events.append({
                "ts": time.time(),
                "type": event_type,
                "data": payload
            })

    async def get_all(self):
        async with self.lock:
            return list(self.events)

    async def clear(self):
        async with self.lock:
            self.events.clear()