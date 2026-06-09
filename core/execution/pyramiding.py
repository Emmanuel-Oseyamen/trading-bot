import logging


class PyramidingEngine:

    def __init__(
        self,
        lifecycle,
        max_pyramids=2,
        add_fraction=0.5,
    ):

        self.lifecycle = lifecycle

        self.max_pyramids = max_pyramids
        self.add_fraction = add_fraction

    async def evaluate(
        self,
        trade,
        current_price,
    ):

        entry = trade.filled_entry

        if not entry:
            return False

        pyramids = trade.metadata.get(
            "pyramids",
            0,
        )

        if pyramids >= self.max_pyramids:
            return False

        stop = trade.metadata.get(
            "stop_loss"
        )

        if stop is None:
            return False

        risk = abs(entry - stop)

        if risk <= 0:
            return False

        if trade.side == "buy":

            progress = (
                current_price - entry
            ) / risk

        else:

            progress = (
                entry - current_price
            ) / risk

        trigger = 1.5 + pyramids

        if progress < trigger:
            return False

        add_size = (
            trade.contracts
            * self.add_fraction
        )

        added = await self.lifecycle.add_position(
            trade.trade_id,
            add_size,
        )

        if added:

            logging.info(
                "[PYRAMIDING] Position added"
            )

        return added