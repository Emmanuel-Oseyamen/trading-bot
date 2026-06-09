# =========================================================
# core/exchange/bitget.py
# BITGET EXCHANGE ENGINE (USDT FUTURES / ISOLATED / HEDGE)
# =========================================================

from __future__ import annotations

import json
import logging
import httpx
import time

from .base_exchange import BaseExchange
from .models import (
    Order,
    Position,
    Balance
)
from .auth import BitgetAuth


class BitgetExchange(BaseExchange):

    def __init__(
        self,
        api_key,
        secret,
        passphrase
    ):

        self.base_url = (
            "https://api.bitget.com"
        )

        self.product_type = (
            "USDT-FUTURES"
        )

        self.margin_coin = "USDT"
        self.margin_mode = "isolated"

        self.auth = BitgetAuth(
            api_key,
            secret,
            passphrase
        )

        self.client = httpx.AsyncClient(
            timeout=15
        )

    # =====================================================
    # INTERNAL REQUEST
    # =====================================================

    async def _request(
        self,
        method: str,
        path: str,
        params=None,
        body=None,
        auth=False
    ):

        try:

            url = (
                f"{self.base_url}{path}"
            )

            headers = {}

            body_json = ""

            if body:

                body_json = json.dumps(
                    body,
                    separators=(",", ":")
                )

            if auth:

                request_path = path

                if params:

                    query = "&".join(
                        [
                            f"{k}={v}"
                            for k, v
                            in params.items()
                        ]
                    )

                    request_path += (
                        f"?{query}"
                    )

                headers = (
                    self.auth.headers(
                        method,
                        request_path,
                        body_json
                    )
                )

            response = (
                await self.client.request(
                    method=method,
                    url=url,
                    params=params,
                    content=body_json
                    if body
                    else None,
                    headers=headers
                )
            )

            if response.status_code >= 400:
                logging.error(
                    f"[BITGET ERROR BODY] "
                    f"status={response.status_code} "
                    f"body={response.text}"
                )
                response.raise_for_status()

            data = response.json()

            code = data.get("code")

            if code not in (
                "00000",
                0,
                None
            ):
                raise Exception(
                    f"Bitget Error: "
                    f"{data}"
                )

            return data

        except Exception as e:

            logging.exception(
                f"[BITGET REQUEST ERROR] "
                f"{method} {path}: {e}"
            )

            raise

    # =====================================================
    # PRICE
    # =====================================================

    async def get_price(
        self,
        symbol: str
    ) -> float:

        try:

            data = await self._request(
                method="GET",
                path="/api/v2/mix/market/ticker",
                params={
                    "symbol": symbol,
                    "productType":
                        self.product_type
                }
            )

            ticker = (
                data.get("data", [])
            )

            if not ticker:
                return 0.0

            return float(
                ticker[0]["lastPr"]
            )

        except Exception as e:

            logging.error(
                f"[EXCHANGE] "
                f"Price error: {e}"
            )

            return 0.0

    # =====================================================
    # KLINES
    # =====================================================

    async def get_klines(
        self,
        symbol: str,
        interval="1m",
        limit=200
    ):

        tf_map = {

            "1m": "1m",
            "5m": "5m",
            "15m": "15m",
            "30m": "30m",
            "1h": "1H",
            "4h": "4H"
        }

        granularity = (
            tf_map.get(
                interval,
                "1m"
            )
        )

        try:

            data = await self._request(
                method="GET",
                path=(
                    "/api/v2/mix/"
                    "market/candles"
                ),
                params={
                    "symbol": symbol,
                    "granularity":
                        granularity,
                    "productType":
                        self.product_type,
                    "limit":
                        str(limit)
                }
            )

            return data.get(
                "data",
                []
            )

        except Exception as e:

            logging.error(
                f"[EXCHANGE] "
                f"Klines error: {e}"
            )

            return []

    # =====================================================
    # MARKET ORDER
    # =====================================================

    async def place_market_order(
        self,
        symbol: str,
        side: str,
        size: float,
        reduce_only=False
    ) -> Order:

        trade_side = (
            "open"
            if not reduce_only
            else "close"
        )

        body = {

            "symbol": symbol,

            "productType":
                self.product_type,

            "marginMode":
                self.margin_mode,

            "marginCoin":
                self.margin_coin,

            "side": side,

            "tradeSide":
                trade_side,

            "orderType":
                "market",

            "size":
                str(size)
        }

        data = await self._request(
            method="POST",
            path=(
                "/api/v2/mix/"
                "order/place-order"
            ),
            body=body,
            auth=True
        )

        order = (
            data.get("data", {})
        )

        return Order(
            order_id=order.get(
                "orderId"
            ),
            symbol=symbol,
            side=side,
            type="market",
            size=size,
            price=None,
            status="new"
        )

    # =====================================================
    # LIMIT ORDER
    # =====================================================

    async def place_limit_order(
        self,
        symbol: str,
        side: str,
        size: float,
        price: float
    ) -> Order:

        body = {

            "symbol":
                symbol,

            "productType":
                self.product_type,

            "marginMode":
                self.margin_mode,

            "marginCoin":
                self.margin_coin,

            "side":
                side,

            "tradeSide":
                "open",

            "orderType":
                "limit",

            "price":
                str(price),

            "size":
                str(size)
        }

        data = await self._request(
            method="POST",
            path=(
                "/api/v2/mix/"
                "order/place-order"
            ),
            body=body,
            auth=True
        )

        order = (
            data.get("data", {})
        )

        return Order(
            order_id=order.get(
                "orderId"
            ),
            symbol=symbol,
            side=side,
            type="limit",
            size=size,
            price=price,
            status="new"
        )

    # =====================================================
    # STOP ORDER
    # =====================================================

    async def place_stop_order(
        self,
        symbol: str,
        side: str,
        size: float,
        stop_price: float
    ):

        body = {

            "symbol":
                symbol,

            "productType":
                self.product_type,

            "marginCoin":
                self.margin_coin,

            "planType":
                "normal_plan",

            "triggerPrice":
                str(stop_price),

            "executePrice":
                "0",

            "holdSide":
                "long"
                if side == "sell"
                else "short",

            "side":
                side,

            "size":
                str(size)
        }

        data = await self._request(
            method="POST",
            path=(
                "/api/v2/mix/"
                "order/place-plan-order"
            ),
            body=body,
            auth=True
        )

        return data.get(
            "data",
            {}
        )

    # =====================================================
    # MODIFY STOP
    # =====================================================

    async def modify_stop_order(
        self,
        order_id: str,
        new_stop_price: float
    ):

        body = {

            "orderId":
                order_id,

            "triggerPrice":
                str(
                    new_stop_price
                )
        }

        await self._request(
            method="POST",
            path=(
                "/api/v2/mix/"
                "order/modify-plan-order"
            ),
            body=body,
            auth=True
        )

        return True

    async def modify_stop(
        self,
        order_id: str,
        new_stop: float
    ) -> bool:

        try:

            await self.modify_stop_order(
                order_id=order_id,
                new_stop_price=new_stop
            )

            return True

        except Exception as e:

            logging.error(
                f"[EXCHANGE] "
                f"Modify stop error: {e}"
            )

            return False

    # =====================================================
    # CANCEL ORDER
    # =====================================================

    async def cancel_order(
        self,
        order_id: str
    ) -> bool:

        try:

            await self._request(
                method="POST",
                path=(
                    "/api/v2/mix/"
                    "order/cancel-order"
                ),
                body={
                    "orderId":
                        order_id
                },
                auth=True
            )

            return True

        except Exception:

            return False

    # =====================================================
    # ORDER STATUS
    # =====================================================

    async def get_order_status(
        self,
        order_id: str
    ) -> dict:

        data = await self._request(
            method="GET",
            path=(
                "/api/v2/mix/"
                "order/detail"
            ),
            params={
                "orderId":
                    order_id
            },
            auth=True
        )

        return data.get(
            "data",
            {}
        )

    async def get_open_orders(
        self,
        symbol: str = None
    ):

        try:

            params = {
                "productType":
                    self.product_type
            }

            if symbol:

                params["symbol"] = (
                    symbol
                )

            data = await self._request(
                method="GET",
                path=(
                    "/api/v2/mix/"
                    "order/orders-pending"
                ),
                params=params,
                auth=True
            )

            orders = data.get(
                "data",
                []
            )

            return orders

        except Exception as e:

            logging.error(
                f"[EXCHANGE] "
                f"Open orders error: {e}"
            )

            return []

    # =====================================================
    # POSITION
    # =====================================================

    async def get_open_position(
        self
    ):

        try:

            data = await self._request(
                method="GET",
                path="/api/v2/mix/position/all-position",
                params={
                    "productType": "USDT-FUTURES"
                },
                auth=True
            )

            positions = (
                data.get(
                    "data",
                    []
                )
            )

            active = [

                p for p
                in positions
                if float(
                    p.get(
                        "total",
                        0
                    )
                ) > 0
            ]

            if not active:
                return None

            p = active[0]

            return Position(
                symbol=p["symbol"],
                side=p["holdSide"],
                size=float(
                    p["total"]
                ),
                entry=float(
                    p[
                        "averageOpenPrice"
                    ]
                ),
                unrealized_pnl=float(
                    p.get(
                        "unrealizedPL",
                        0
                    )
                )
            )

        except Exception as e:

            logging.error(
                f"[EXCHANGE] "
                f"Position error: {e}"
            )

            return None

    # =====================================================
    # BALANCE
    # =====================================================

    async def get_balance(
        self
    ):

        try:

            data = await self._request(
                method="GET",
                path=(
                    "/api/v2/mix/"
                    "account/accounts"
                ),
                params={
                    "productType":
                        self.product_type
                },
                auth=True
            )

            accounts = (
                data.get(
                    "data",
                    []
                )
            )

            if not accounts:
                return Balance(
                    0,
                    0
                )

            acc = accounts[0]

            return Balance(

                equity=float(
                    acc.get(
                        "accountEquity",
                        0
                    )
                ),

                available=float(
                    acc.get(
                        "available",
                        0
                    )
                )
            )

        except Exception as e:

            logging.error(
                f"[EXCHANGE] "
                f"Balance error: {e}"
            )

            return Balance(
                0,
                0
            )

    # =====================================================
    # CLEANUP
    # =====================================================

    async def close(self):

        await self.client.aclose()