# strategy/filters.py

import numpy as np


class SMCScorer:
    """
    Converts SMC conditions into weighted probability scores
    instead of binary filters.
    """

    def __init__(self):

        # base weights (tunable but stable)
        self.weights = {
            "sweep": 0.25,
            "displacement": 0.25,
            "bias": 0.20,
            "structure": 0.15,
            "volatility": 0.10,
            "session": 0.05
        }

    def score(self, features: dict, regime: str):
        """
        regime-aware scoring adjustment
        """

        w = self.weights.copy()

        # =========================
        # REGIME ADAPTATION
        # =========================

        if regime == "TRENDING":
            w["displacement"] += 0.10
            w["bias"] += 0.10
            w["sweep"] -= 0.05

        elif regime == "RANGING":
            w["sweep"] += 0.10
            w["structure"] += 0.10
            w["displacement"] -= 0.10

        elif regime == "EXPANSION":
            w["volatility"] += 0.10
            w["displacement"] += 0.05

        # normalize weights
        total_w = sum(w.values())
        for k in w:
            w[k] /= total_w

        # =========================
        # SCORE COMPUTATION
        # =========================

        score = (
            features.get("sweep", 0) * w["sweep"] +
            features.get("displacement", 0) * w["displacement"] +
            features.get("bias", 0) * w["bias"] +
            features.get("structure", 0) * w["structure"] +
            features.get("volatility", 0) * w["volatility"] +
            features.get("session", 0) * w["session"]
        )

        return float(score)