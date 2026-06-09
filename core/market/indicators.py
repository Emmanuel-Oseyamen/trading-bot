# core/market/indicators.py

import pandas as pd
import talib


class IndicatorPipeline:

    def __init__(self):
        self.cache = {}

    # =========================
    # BUILD INDICATORS (PURE)
    # =========================
    def build(self, candles: list):

        if not candles or len(candles) < 100:
            return None

        df = pd.DataFrame(candles)

        # ensure numeric safety
        for col in ["open", "high", "low", "close", "volume"]:
            df[col] = df[col].astype(float)

        df["ema_fast"] = talib.EMA(df["close"], 20)
        df["ema_slow"] = talib.EMA(df["close"], 50)
        df["atr"] = talib.ATR(df["high"], df["low"], df["close"], 14)
        df["adx"] = talib.ADX(df["high"], df["low"], df["close"], 14)
        df["volume_ma"] = talib.SMA(
            df["volume"],
            timeperiod=20
        )

        return df

    # =========================
    # SAFE LAST VALUE
    # =========================
    def last(self, df, col: str):
        try:
            return float(df[col].iloc[-1])
        except:
            return 0.0