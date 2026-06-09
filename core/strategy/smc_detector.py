# core/strategy/smc_detector.py

import pandas as pd
import numpy as np


class SMCDetector:

    def __init__(self):
        pass

    # =====================================================
    # SAFE DATA NORMALIZER
    # =====================================================

    def _to_df(self, data):

        try:
            if isinstance(data, pd.DataFrame):
                return data

            df = pd.DataFrame(data)

            if df.empty:
                return pd.DataFrame()

            return df

        except Exception:
            return pd.DataFrame()

    def _safe_col(self, df, col, default=0.0):

        if col not in df.columns:
            return pd.Series([default] * len(df))

        return df[col].fillna(default)

    def _safe_float(self, value, default=0.0):

        try:
            if value is None:
                return default
            return float(value)
        except Exception:
            return default

    # =====================================================
    # MAIN DETECTION
    # =====================================================

    def detect(self, tf5, tf30, tf1h, bias):

        tf5 = self._to_df(tf5)
        tf30 = self._to_df(tf30)
        tf1h = self._to_df(tf1h)

        if tf5.empty:
            return {
                "sweep": 0.0,
                "displacement": 0.0,
                "structure_score": 0.0,
                "entry_zone": None,
                "sl": None,
            }

        result = {
            "sweep": 0.0,
            "displacement": 0.0,
            "structure_score": 0.0,
            "entry_zone": None,
            "sl": None,
        }

        sweep = self.detect_sweep(tf5)
        displacement = self.detect_displacement(tf5)
        structure = self.detect_structure(tf30)

        result["sweep"] = sweep
        result["displacement"] = displacement
        result["structure_score"] = structure

        if (
            sweep > 0.7
            and displacement > 0.7
            and structure > 0.6
        ):

            zone = self.entry_zone(tf5, bias)
            sl = self.stop_loss(tf5, bias)

            result["entry_zone"] = zone
            result["sl"] = sl

        return result

    # =====================================================
    # SWEEP DETECTION
    # =====================================================

    def detect_sweep(self, df):

        df = self._to_df(df)

        if len(df) < 6:
            return 0.0

        high = self._safe_col(df, "high")
        low = self._safe_col(df, "low")
        close = self._safe_col(df, "close")

        prev_high = high.iloc[-6:-1].max()
        prev_low = low.iloc[-6:-1].min()

        current_high = high.iloc[-1]
        current_low = low.iloc[-1]
        current_close = close.iloc[-1]

        if np.isnan(prev_high) or np.isnan(prev_low):
            return 0.0

        # buy-side sweep
        if current_high > prev_high and current_close < prev_high:
            return 1.0

        # sell-side sweep
        if current_low < prev_low and current_close > prev_low:
            return 1.0

        return 0.0

    # =====================================================
    # DISPLACEMENT
    # =====================================================

    def detect_displacement(self, df):

        df = self._to_df(df)

        if len(df) < 2:
            return 0.0

        atr = self._safe_col(df, "atr").iloc[-1]
        vol_ma = self._safe_col(df, "volume_ma").iloc[-1]

        candle = df.iloc[-1]

        body = abs(
            self._safe_float(candle.get("close"))
            - self._safe_float(candle.get("open"))
        )

        atr = self._safe_float(atr)
        vol_ma = self._safe_float(vol_ma)
        volume = self._safe_float(candle.get("volume"))

        if atr <= 0:
            return 0.0

        score = 0.0

        if body > atr:
            score += 0.5

        if volume > vol_ma:
            score += 0.5

        return min(score, 1.0)

    # =====================================================
    # STRUCTURE
    # =====================================================

    def detect_structure(self, df):

        df = self._to_df(df)

        if len(df) < 15:
            return 0.0

        high = self._safe_col(df, "high")
        low = self._safe_col(df, "low")
        close = self._safe_col(df, "close")

        recent_high = high.iloc[-15:-1].max()
        recent_low = low.iloc[-15:-1].min()
        last_close = close.iloc[-1]

        if np.isnan(recent_high) or np.isnan(recent_low):
            return 0.0

        if last_close > recent_high:
            return 1.0

        if last_close < recent_low:
            return 1.0

        return 0.0

    # =====================================================
    # ENTRY ZONE
    # =====================================================

    def entry_zone(self, df, bias):

        df = self._to_df(df)

        if df.empty:
            return None

        candle = df.iloc[-1]

        high = self._safe_float(candle.get("high"))
        low = self._safe_float(candle.get("low"))

        midpoint = (high + low) / 2

        if bias == "bullish":
            return [midpoint, low]

        return [high, midpoint]

    # =====================================================
    # STOP LOSS
    # =====================================================

    def stop_loss(self, df, bias):

        df = self._to_df(df)

        if df.empty:
            return None

        high = self._safe_col(df, "high")
        low = self._safe_col(df, "low")

        if bias == "bullish":
            return float(low.iloc[-5:].min())

        return float(high.iloc[-5:].max())