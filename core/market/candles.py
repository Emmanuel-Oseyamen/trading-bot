# core/market/candles.py

import time
from typing import Dict, List, Optional


class CandleStore:

    def __init__(self, max_size=2000):
        self.data: Dict[str, List[dict]] = {}
        self.max_size = max_size

    # =========================
    # INIT TIMEFRAME
    # =========================
    def ensure_tf(self, tf: str):
        if tf not in self.data:
            self.data[tf] = []

    # =========================
    # MERGE CANDLE (ATOMIC RULE)
    # =========================
    def update_candle(self, tf: str, candle: dict):

        self.ensure_tf(tf)
        store = self.data[tf]

        if not store:
            store.append(candle)
            return

        last = store[-1]

        # new candle
        if candle["ts"] > last["ts"]:
            store.append(candle)

        # update current candle
        elif candle["ts"] == last["ts"]:
            store[-1] = candle

        # cap memory
        if len(store) > self.max_size:
            del store[:-self.max_size]

    # =========================
    # SAFE READ (IMMUTABLE COPY)
    # =========================
    def get(self, tf: str):
        return list(self.data.get(tf, []))

    def latest(self, tf: str):
        return self.data.get(tf, [])[-1] if self.data.get(tf) else None