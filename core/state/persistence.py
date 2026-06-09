# =========================================================
# core/state/persistence.py
# GRANDE FINALE PERSISTENCE ENGINE
# =========================================================

from __future__ import annotations

import json
import asyncio
import logging
from pathlib import Path


class PersistenceManager:

    def __init__(self, state, filename="runtime_state.json"):

        self.state = state

        base_dir = getattr(
            state,
            "base_dir",
            "./bot_data"
        )

        self.path = Path(base_dir) / filename

        self._lock = asyncio.Lock()

    # =====================================================
    # SAVE
    # =====================================================

    async def save(self):

        async with self._lock:

            try:

                snapshot = await self.state.snapshot()

                self.path.parent.mkdir(
                    parents=True,
                    exist_ok=True
                )

                tmp = self.path.with_suffix(".tmp")

                with open(tmp, "w", encoding="utf-8") as f:

                    json.dump(
                        snapshot,
                        f,
                        indent=2,
                        default=str
                    )

                tmp.replace(self.path)

            except Exception as e:

                logging.error(
                    f"[PERSISTENCE SAVE ERROR] {e}"
                )

    # =====================================================
    # LOAD
    # =====================================================

    async def load(self):

        async with self._lock:

            try:

                if not self.path.exists():
                    return

                with open(
                    self.path,
                    "r",
                    encoding="utf-8"
                ) as f:

                    data = json.load(f)

                if isinstance(data, dict):

                    await self.state.update(data)

                    logging.info(
                        "[PERSISTENCE] State restored"
                    )

            except Exception as e:

                logging.error(
                    f"[PERSISTENCE LOAD ERROR] {e}"
                )