from core.strategy.smc_detector import SMCDetector
from core.strategy.filters import SMCScorer
from core.strategy.signal_models import SMCSignal


class SMCEngine:

    def __init__(self):
        self.detector = SMCDetector()
        self.scorer = SMCScorer()

    def evaluate(self, tf5, tf30, tf1h, bias, regime="TRENDING"):

        features = self.detector.detect(
            tf5=tf5,
            tf30=tf30,
            tf1h=tf1h,
            bias=bias
        )

        # no setup
        if not features["entry_zone"]:
            return None

        score = self.scorer.score(features, regime)

        signal = SMCSignal(
            side=self._resolve_side(bias, features),
            sweep_score=features["sweep"],
            displacement_score=features["displacement"],
            bias_score=1.0 if bias == "bullish" else 0.0,
            volatility_score=0.5,  # can refine later
            structure_score=features["structure_score"],
            session_score=0.5,
            entry_zone=features["entry_zone"],
            sl=features["sl"],
            tp=None,
            total_score=score,
            threshold=0.65,
            meta=features
        )

        return signal

    def _resolve_side(self, bias, features):
        # simple logic for now (can upgrade later)
        if bias == "bullish" and features["sweep"] > 0:
            return "buy"
        if bias == "bearish" and features["sweep"] > 0:
            return "sell"
        return "none"