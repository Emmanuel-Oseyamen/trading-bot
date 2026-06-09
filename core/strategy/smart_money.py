# strategy/smart_money.py

from core.strategy.signal_models import SMCSignal
from core.strategy.filters import SMCScorer
from core.strategy.memory import SMCMemory
from core.strategy.smc_detector import SMCDetector


class SmartMoneyEngineV2:

    def __init__(self, state):

        self.state = state
        self.scorer = SMCScorer()
        self.memory = SMCMemory(state)
        self.detector = SMCDetector()

        # dynamic thresholds (adaptive)
        self.base_threshold = 0.65

    # =====================================================
    # REGIME DETECTION (simple but effective)
    # =====================================================

    def detect_regime(self, ind: dict):

        adx = ind.get("adx", 0)
        vol = ind.get("volatility", 0)

        if adx > 25 and vol < 0.6:
            return "TRENDING"

        if adx < 18:
            return "RANGING"

        if vol > 0.7:
            return "EXPANSION"

        return "NEUTRAL"

    # =====================================================
    # THRESHOLD ADAPTATION
    # =====================================================

    def dynamic_threshold(self, regime, risk_gate):

        threshold = self.base_threshold

        risk = self.state.get("risk", {})

        dd = risk.get("drawdown", 0)
        loss_streak = risk.get("loss_streak", 0)

        # tighten when losing
        if dd > 0.05:
            threshold += 0.10

        if loss_streak >= 3:
            threshold += 0.05

        # loosen slightly in expansion
        if regime == "EXPANSION":
            threshold -= 0.05

        return max(0.5, min(0.85, threshold))

    # =====================================================
    # MAIN EVALUATION
    # =====================================================

    async def evaluate(self, tf5, tf30, tf1h, price, ind):

        smc = self.detector.detect(
            tf5,
            tf30,
            tf1h,
            ind["bias"]
        )

        regime = self.detect_regime(ind)

        # =========================
        # FEATURE EXTRACTION
        # =========================

        features = {
            "sweep": smc["sweep"],
            "displacement": smc["displacement"],
            "bias": 1.0 if ind.get("bias") == "bullish" else 0.5,
            "structure": smc["structure_score"],
            "volatility": ind.get("volatility_ok", 0),
            "session": ind.get("session_ok", 0)
        }

        adaptive_weights = await self.memory.get_weights(regime)

        if adaptive_weights:
            # override base weights dynamically
            self.scorer.weights.update(adaptive_weights)

        score = self.scorer.score(features, regime)

        threshold = self.dynamic_threshold(regime, self.state)

        # =========================
        # DECISION
        # =========================

        if score < threshold:
            return None

        side = "buy" if ind.get("bias") == "bullish" else "sell"

        entry_zone = smc["entry_zone"]
        sl = smc["sl"]

        return SMCSignal(
            side=side,
            sweep_score=features["sweep"],
            displacement_score=features["displacement"],
            bias_score=features["bias"],
            volatility_score=features["volatility"],
            structure_score=features["structure"],
            session_score=features["session"],
            entry_zone=entry_zone,
            sl=sl,
            tp=None,
            tier="A",
            total_score=score,
            threshold=threshold,
            meta={
                "regime": regime,
                "components": features
            }
        )