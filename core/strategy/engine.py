# strategy/engine.py

from core.strategy.smart_money import SmartMoneyEngineV2


class StrategyEngine:

    def __init__(self, state):
        self.smc = SmartMoneyEngineV2(state)

    async def evaluate(
        self,
        tf5,
        tf30,
        tf1h,
        price,
        ind
    ):
        return await self.smc.evaluate(
            tf5,
            tf30,
            tf1h,
            price,
            ind
        )