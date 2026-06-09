# core/exchange/base_exchange.py

from abc import ABC, abstractmethod
from typing import List, Optional
from .models import Order, Position, Balance


class BaseExchange(ABC):

    # =========================
    # MARKET DATA
    # =========================
    @abstractmethod
    async def get_price(self, symbol: str) -> float:
        pass

    # =========================
    # ORDERS
    # =========================
    @abstractmethod
    async def place_market_order(self, side: str, size: float) -> Order:
        pass

    @abstractmethod
    async def place_limit_order(self, side: str, price: float, size: float) -> Order:
        pass

    @abstractmethod
    async def cancel_order(self, order_id: str) -> bool:
        pass

    @abstractmethod
    async def modify_stop(self, order_id: str, new_stop: float) -> bool:
        pass

    # =========================
    # STATE QUERIES
    # =========================
    @abstractmethod
    async def get_order_status(self, order_id: str) -> dict:
        pass

    @abstractmethod
    async def get_open_orders(self) -> List[Order]:
        pass

    @abstractmethod
    async def get_open_position(self) -> Optional[Position]:
        pass

    @abstractmethod
    async def get_balance(self) -> Balance:
        pass