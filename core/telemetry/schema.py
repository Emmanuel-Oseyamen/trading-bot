from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional, Any
import time


# =========================================================
# PRICE
# =========================================================

@dataclass
class PriceSnapshot:
    symbol: str = "BTCUSDT"
    price: float = 0.0
    timestamp: float = field(default_factory=time.time)


# =========================================================
# RISK
# =========================================================

@dataclass
class RiskSnapshot:
    enabled: bool = True
    drawdown: float = 0.0
    loss_streak: int = 0
    open_exposure: float = 0.0
    max_exposure: float = 1.0
    trading_disabled: bool = False
    disable_reason: Optional[str] = None


# =========================================================
# EXECUTION
# =========================================================

@dataclass
class ExecutionSnapshot:
    r: float = 0.0
    pyramids: int = 0
    contracts: int = 0


# =========================================================
# STRATEGY
# =========================================================

@dataclass
class StrategySnapshot:
    regime: str = "UNKNOWN"

    signal_side: Optional[str] = None
    signal_tier: Optional[str] = None

    adx: float = 0.0
    volatility: float = 0.0

    sweep: bool = False
    displacement: bool = False
    chop: bool = False
    volatility_ok: bool = False


# =========================================================
# OPEN TRADE
# =========================================================

@dataclass
class OpenTradeSnapshot:
    active: bool = False

    trade_id: Optional[str] = None
    side: Optional[str] = None

    entry: float = 0.0
    sl: float = 0.0
    tp: float = 0.0

    unrealized: float = 0.0
    r_multiple: float = 0.0


# =========================================================
# PERFORMANCE
# =========================================================

@dataclass
class TierPerformance:
    trades: int = 0
    wins: int = 0
    pnl: float = 0.0


# =========================================================
# SYSTEM
# =========================================================

@dataclass
class SystemSnapshot:
    pid: int = 0
    uptime: int = 0
    heartbeat_age: float = 0.0

    connected: bool = True
    websocket_connected: bool = True

    cpu_usage: float = 0.0
    memory_usage: float = 0.0


# =========================================================
# COMMENTARY
# =========================================================

@dataclass
class CommentaryItem:
    type: str = "info"
    msg: str = ""


# =========================================================
# DECISION TREE
# =========================================================

@dataclass
class DecisionNode:
    label: str
    value: Any


@dataclass
class DecisionSnapshot:
    timeframe: str
    result: str
    nodes: List[DecisionNode]


# =========================================================
# MASTER SNAPSHOT
# =========================================================

@dataclass
class DashboardSnapshot:

    version: str = "1.0.0"

    timestamp: float = field(default_factory=time.time)

    system: SystemSnapshot = field(default_factory=SystemSnapshot)

    price: PriceSnapshot = field(default_factory=PriceSnapshot)

    risk: RiskSnapshot = field(default_factory=RiskSnapshot)

    execution: ExecutionSnapshot = field(default_factory=ExecutionSnapshot)

    strategy: StrategySnapshot = field(default_factory=StrategySnapshot)

    open_trade: OpenTradeSnapshot = field(default_factory=OpenTradeSnapshot)

    performance: Dict[str, TierPerformance] = field(default_factory=dict)

    commentary: List[CommentaryItem] = field(default_factory=list)

    decisions: List[DecisionSnapshot] = field(default_factory=list)

    equity_curve: List[Dict[str, Any]] = field(default_factory=list)

    balance: float = 0.0

    equity: float = 0.0

    initial_balance: float = 0.0

    cooldown_remaining: int = 0

    # =====================================================
    # SERIALIZATION
    # =====================================================

    def to_dict(self):

        return asdict(self)