# strategy/signal_models.py

from dataclasses import dataclass
from typing import Dict, Any, Optional, List


@dataclass
class SMCSignal:

    side: str

    sweep_score: float
    displacement_score: float
    bias_score: float
    volatility_score: float
    structure_score: float
    session_score: float

    liquidity_score: float = 0.0
    fvg_score: float = 0.0
    ob_score: float = 0.0

    entry_zone: List[float] = None

    sl: float = 0.0

    tier: str = "A"

    total_score: float = 0.0
    threshold: float = 0.0

    meta: Dict[str, Any] = None