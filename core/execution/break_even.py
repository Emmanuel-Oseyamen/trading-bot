import logging


class BreakEvenEngine:

    def __init__(
        self,
        lifecycle,
        trigger_rr=1.0,
        offset=0.0,
    ):

        self.lifecycle = lifecycle

        self.trigger_rr = trigger_rr
        self.offset = offset

    async def evaluate(
        self,
        trade,
        current_price,
    ):

        if trade.status not in {
            "ACTIVE",
            "TRAILING",
        }:
            return False

        entry = trade.filled_entry

        stop = trade.metadata.get(
            "stop_loss"
        )

        if not entry or stop is None:
            return False

        risk = abs(entry - stop)

        if risk <= 0:
            return False

        if trade.side == "buy":

            reward = current_price - entry

            trigger = reward >= (
                risk * self.trigger_rr
            )

            if not trigger:
                return False

            new_stop = entry + self.offset

        else:

            reward = entry - current_price

            trigger = reward >= (
                risk * self.trigger_rr
            )

            if not trigger:
                return False

            new_stop = entry - self.offset

        moved = await self.lifecycle.move_stop(
            trade.trade_id,
            new_stop,
            phase="BREAKEVEN",
        )

        if moved:

            logging.info(
                "[BREAKEVEN] Activated"
            )

        return moved