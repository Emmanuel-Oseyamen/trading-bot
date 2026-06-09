# =========================================================
# core/orchestration/task_registry.py
# GRANDE FINALE TASK CONTROL PLANE
# =========================================================

from __future__ import annotations

import asyncio
import logging
import traceback
from typing import Dict, Optional, Any, Coroutine


class TaskRegistry:
    """
    Centralized async task ownership.

    Features:
    - named task registration
    - duplicate prevention
    - graceful cancellation
    - crash visibility
    - task restart hooks
    """

    def __init__(self):
        self.tasks: Dict[str, asyncio.Task] = {}

    # =========================================================
    # CREATE TASK
    # =========================================================

    def create(
        self,
        name: str,
        coro: Coroutine,
    ) -> asyncio.Task:

        existing = self.tasks.get(name)

        if existing and not existing.done():
            logging.warning(
                f"[TASK REGISTRY] Task already running: {name}"
            )
            return existing

        task = asyncio.create_task(
            self._task_wrapper(name, coro),
            name=name
        )

        self.tasks[name] = task

        logging.info(
            f"[TASK REGISTRY] Registered task: {name}"
        )

        return task

    # =========================================================
    # INTERNAL WRAPPER
    # =========================================================

    async def _task_wrapper(
        self,
        name: str,
        coro: Coroutine
    ):

        try:

            await coro

        except asyncio.CancelledError:

            logging.info(
                f"[TASK REGISTRY] Task cancelled: {name}"
            )

            raise

        except Exception as e:

            logging.critical(
                f"[TASK REGISTRY] Task crashed: {name} | {e}"
            )

            traceback.print_exc()

        finally:

            task = self.tasks.get(name)

            if task and task.done():
                self.tasks.pop(name, None)

    # =========================================================
    # GET TASK
    # =========================================================

    def get(self, name: str) -> Optional[asyncio.Task]:
        return self.tasks.get(name)

    # =========================================================
    # EXISTS
    # =========================================================

    def exists(self, name: str) -> bool:

        task = self.tasks.get(name)

        if not task:
            return False

        return not task.done()

    # =========================================================
    # CANCEL TASK
    # =========================================================

    async def cancel(self, name: str):

        task = self.tasks.get(name)

        if not task:
            return

        if task.done():
            self.tasks.pop(name, None)
            return

        task.cancel()

        try:
            await task
        except Exception:
            pass

        self.tasks.pop(name, None)

        logging.info(
            f"[TASK REGISTRY] Cancelled task: {name}"
        )

    # =========================================================
    # CANCEL ALL
    # =========================================================

    async def cancel_all(self):

        names = list(self.tasks.keys())

        for name in names:
            await self.cancel(name)

    # =========================================================
    # HEALTH REPORT
    # =========================================================

    def snapshot(self):

        report = {}

        for name, task in self.tasks.items():

            report[name] = {
                "done": task.done(),
                "cancelled": task.cancelled()
            }

        return report