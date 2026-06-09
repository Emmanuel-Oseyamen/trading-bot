# =========================================================
# core/orchestration/recovery.py
# GRANDE FINALE RECOVERY ENGINE
# =========================================================

from __future__ import annotations

import time
import logging
from typing import Optional

from core.execution.lifecycle import TradeLifecycleManager
from core.execution.execution_manager import ExecutionManager
from core.state.runtime_state import RuntimeState
from core.exchange.base_exchange import BaseExchange


# =========================================================
# OPEN POSITION RECOVERY
# =========================================================

async def recover_open_trade(
    state: RuntimeState,
    exchange: BaseExchange,
    lifecycle: TradeLifecycleManager,
    executor: ExecutionManager
):

    try:

        position = await exchange.get_open_position()

        if not position:

            logging.info(
                "[RECOVERY] No open position detected"
            )

            return None

        orders = await exchange.get_open_orders()

        stop_order = None

        for order in orders:

            plan_type = order.get("planType")

            if plan_type in [
                "normal_plan",
                "loss_plan"
            ]:

                stop_order = order
                break

        if not stop_order:

            logging.critical(
                "[RECOVERY] Position exists without SL"
            )

            return None

        trade_id = (
            f"recovered_{int(time.time())}"
        )

        trade = await lifecycle.recover_trade(
            trade_id=trade_id,
            side=position["side"],
            entry=position["entry"],
            contracts=int(position["size"]),
            sl=float(stop_order["triggerPrice"]),
            sl_order_id=stop_order["orderId"]
        )

        await executor.register_trade(
            trade_id=trade.trade_id,
            side=trade.side,
            entry_price=trade.filled_price,
            stop_loss=trade.metadata["sl"],
            contracts=trade.contracts
        )

        logging.info(
            f"[RECOVERY] Trade restored: {trade_id}"
        )

        return trade

    except Exception as e:

        logging.error(
            f"[RECOVERY ERROR] {e}"
        )

        return None