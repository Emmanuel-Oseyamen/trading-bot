# core/exchange/models.py

from dataclasses import dataclass
from typing import Optional, Literal


OrderSide = Literal["buy", "sell"]
OrderType = Literal["market", "limit"]
OrderState = Literal["new", "filled", "partially_filled", "cancelled", "rejected"]


@dataclass
class Order:
    order_id: str
    symbol: str
    side: OrderSide
    type: OrderType
    size: float
    price: Optional[float]
    status: OrderState
    avg_price: Optional[float] = None
    timestamp: Optional[int] = None


@dataclass
class Position:
    symbol: str
    side: OrderSide
    size: float
    entry: float
    unrealized_pnl: float = 0.0


@dataclass
class Balance:
    equity: float
    available: float