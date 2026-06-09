# core/market/sessions.py

import time


class MarketSession:

    def __init__(self):
        self.last_regime = "UNKNOWN"

    # =========================
    # SIMPLE GLOBAL SESSION FILTER
    # =========================
    def get_regime(self, hour_utc: int):

        # crypto is 24/7 but liquidity still clusters
        if 0 <= hour_utc < 6:
            return "LOW_LIQUIDITY"

        if 6 <= hour_utc < 12:
            return "ASIA"

        if 12 <= hour_utc < 18:
            return "EU_US_OVERLAP"

        return "US_CLOSE"

    # =========================
    # TRADE ALLOW FILTER
    # =========================
    def allow_trading(self, hour_utc: int):

        regime = self.get_regime(hour_utc)
        self.last_regime = regime

        # avoid worst conditions
        return regime != "LOW_LIQUIDITY"