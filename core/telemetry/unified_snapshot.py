from core.telemetry.schema import (
    DashboardSnapshot,
)
import time


class UnifiedSnapshotBuilder:

    def build(
        self,
        *,
        runtime,
        price: float,
        candles,
        indicators: dict,
        signal,
        balance,
        position
    ) -> dict:

        system = runtime.get("system") or {}

        ind = indicators or {}

        bias = (ind.get("bias") or "NEUTRAL").upper()

        # normalize regime naming so frontend never misreads it
        if bias == "TRENDING":
            bias = "TREND"
        elif bias == "RANGING":
            bias = "RANGE"

        snapshot = {
            "system": {
                "pid": system.get("pid", 0),
                "uptime": int(time.time() - system.get("start_time", time.time())),
                "heartbeat_age": time.time() - system.get("last_heartbeat", time.time()),
                "heartbeat": system.get("last_heartbeat", 0),
            },

            "market": {
                "price": price,
                "candles": list(candles) if isinstance(candles, (list, tuple)) else list(candles or [])
            },

            "equity_curve": runtime.get("equity_curve", []),

            "strategy": {
                "regime": bias,
                "adx": ind.get("adx", 0.0),
                "volatility": ind.get("volatility", 0.0),

                "sweep": getattr(signal, "sweep_score", 0) > 0.7 if signal else False,
                "displacement": getattr(signal, "displacement_score", 0) > 0.7 if signal else False,
                "volatility_ok": getattr(signal, "volatility_score", 0) > 0.5 if signal else False,

                "signal_side": (
                    signal.get("side") if isinstance(signal, dict)
                    else getattr(signal, "side", None)
                ) if signal else None,

                "signal_tier": (
                    signal.get("tier") if isinstance(signal, dict)
                    else getattr(signal, "tier", None)
                ) if signal else None,
            },

            "balance": getattr(balance, "balance", 0.0) if balance else 0.0,
            "equity": getattr(balance, "equity", 0.0) if balance else 0.0,

            "open_trade": {
                "active": bool(position),
                "side": getattr(position, "side", None) if position else None,
                "entry": getattr(position, "entry", 0.0) if position else 0.0,
                "unrealized": getattr(position, "unrealized_pnl", 0.0) if position else 0.0,
            }
        }

        return snapshot