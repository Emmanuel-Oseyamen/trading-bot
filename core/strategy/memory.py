# strategy/memory.py

from collections import defaultdict


class SMCMemory:

    def __init__(self, state):

        self.state = state

        self.stats = defaultdict(lambda: {
            "wins": 0,
            "losses": 0,
            "total_pnl": 0.0,
            "count": 0
        })

        self.lr = 0.02

    # =====================================================
    # LOG TRADE OUTCOME
    # =====================================================

    async def record(
        self,
        signal_meta,
        pnl: float
    ):

        regime = signal_meta.get(
            "regime",
            "NEUTRAL"
        )

        components = signal_meta.get(
            "components",
            {}
        )

        key = regime

        self.stats[key]["count"] += 1
        self.stats[key]["total_pnl"] += pnl

        if pnl > 0:
            self.stats[key]["wins"] += 1
        else:
            self.stats[key]["losses"] += 1

        await self._update_component_memory(
            key,
            components,
            pnl
        )

    # =====================================================
    # COMPONENT LEARNING
    # =====================================================

    async def _update_component_memory(
        self,
        regime,
        components,
        pnl
    ):

        memory = await self.state.get(
            "smc_memory",
            {}
        )

        if regime not in memory:

            memory[regime] = {
                "sweep": 1.0,
                "displacement": 1.0,
                "bias": 1.0,
                "structure": 1.0,
                "volatility": 1.0,
                "session": 1.0
            }

        for k, v in components.items():

            if k not in memory[regime]:
                continue

            adjustment = (
                self.lr *
                (1 if pnl > 0 else -1)
            )

            memory[regime][k] += (
                adjustment * v
            )

            memory[regime][k] = max(
                0.5,
                min(
                    2.0,
                    memory[regime][k]
                )
            )

        await self.state.set(
            "smc_memory",
            memory
        )

    # =====================================================
    # GET ADAPTIVE WEIGHTS
    # =====================================================

    async def get_weights(
        self,
        regime
    ):

        memory = await self.state.get(
            "smc_memory",
            {}
        )

        return memory.get(regime)

    # =====================================================
    # PERFORMANCE INSIGHT
    # =====================================================

    def regime_stats(
        self,
        regime
    ):

        data = self.stats.get(
            regime
        )

        if (
            not data
            or data["count"] == 0
        ):
            return None

        return {
            "winrate":
                data["wins"] /
                data["count"],

            "avg_pnl":
                data["total_pnl"] /
                data["count"],

            "trades":
                data["count"]
        }