# =========================================================
# core/telemetry/logging.py
# GRANDE FINALE LOGGING SYSTEM
# =========================================================

from __future__ import annotations

import os
import sys
import json
import time
import logging
from logging.handlers import RotatingFileHandler
from typing import Optional


# =========================================================
# JSON FORMATTER
# =========================================================

class JsonFormatter(logging.Formatter):

    def format(self, record):

        payload = {
            "timestamp": time.time(),
            "level": record.levelname,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno
        }

        if record.exc_info:

            payload["exception"] = (
                self.formatException(record.exc_info)
            )

        return json.dumps(payload)


# =========================================================
# TEXT FORMATTER
# =========================================================

class ConsoleFormatter(logging.Formatter):

    BASE_FORMAT = (
        "[%(asctime)s] "
        "[%(levelname)s] "
        "%(message)s"
    )

    def __init__(self):

        super().__init__(
            fmt=self.BASE_FORMAT,
            datefmt="%H:%M:%S"
        )


# =========================================================
# LOGGER SETUP
# =========================================================

def configure_logging(
    base_dir: str,
    level: int = logging.INFO,
    log_name: str = "bot.log",
    max_bytes: int = 20_000_000,
    backups: int = 5
):

    os.makedirs(base_dir, exist_ok=True)

    log_path = os.path.join(
        base_dir,
        log_name
    )

    root = logging.getLogger()

    root.setLevel(level)

    # avoid duplicate handlers
    if root.handlers:
        return

    # =====================================================
    # CONSOLE
    # =====================================================

    console = logging.StreamHandler(
        sys.stdout
    )

    console.setLevel(level)

    console.setFormatter(
        ConsoleFormatter()
    )

    root.addHandler(console)

    # =====================================================
    # FILE LOGGER
    # =====================================================

    rotating = RotatingFileHandler(
        filename=log_path,
        maxBytes=max_bytes,
        backupCount=backups,
        encoding="utf-8"
    )

    rotating.setLevel(level)

    rotating.setFormatter(
        JsonFormatter()
    )

    root.addHandler(rotating)

    logging.info(
        "[LOGGING] Logging initialized"
    )


# =========================================================
# SAFE LOGGER HELPERS
# =========================================================

def log_exception(
    context: str,
    exc: Exception
):

    logging.error(
        f"[{context}] {exc}",
        exc_info=True
    )


def log_trade(
    trade_id: str,
    event: str,
    payload: Optional[dict] = None
):

    logging.info(
        f"[TRADE] "
        f"{trade_id} | "
        f"{event} | "
        f"{payload or {}}"
    )


def log_risk(
    event: str,
    payload: Optional[dict] = None
):

    logging.warning(
        f"[RISK] "
        f"{event} | "
        f"{payload or {}}"
    )


def log_system(
    event: str,
    payload: Optional[dict] = None
):

    logging.info(
        f"[SYSTEM] "
        f"{event} | "
        f"{payload or {}}"
    )