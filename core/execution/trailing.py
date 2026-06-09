import logging


class TrailingStopEngine:

    def __init__(
        self,
        lifecycle,
        atr_multiplier=1.5,
    ):

        self.lifecycle = lifecycle
        self.atr_multiplier = atr_multiplier

    async def evaluate(
        self,
        trade,
        current_price,
        atr,
    ):

        if atr <= 0:
            return False

        current_stop = trade.metadata.get(
            "stop_loss"
        )

        if current_stop is None:
            return False

        if trade.side == "buy":

            new_stop = (
                current_price
                - (atr * self.atr_multiplier)
            )

            if new_stop <= current_stop:
                return False

        else:

            new_stop = (
                current_price
                + (atr * self.atr_multiplier)
            )

            if new_stop >= current_stop:
                return False

        moved = await self.lifecycle.move_stop(
            trade.trade_id,
            new_stop,
            phase="TRAILING",
        )

        if moved:

            logging.info(
                "[TRAILING] Stop advanced"
            )

        return moved