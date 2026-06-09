# =========================================================
# core/exchange/auth.py
# =========================================================

import time
import hmac
import base64
import hashlib
import json


class BitgetAuth:

    def __init__(
        self,
        api_key,
        secret_key,
        passphrase
    ):

        self.api_key = api_key
        self.secret_key = secret_key
        self.passphrase = passphrase

    # =====================================================
    # SIGNATURE
    # =====================================================

    def sign(
        self,
        timestamp,
        method,
        request_path,
        body=""
    ):

        payload = (
            f"{timestamp}"
            f"{method.upper()}"
            f"{request_path}"
            f"{body}"
        )

        digest = hmac.new(
            self.secret_key.encode(),
            payload.encode(),
            hashlib.sha256
        ).digest()

        return base64.b64encode(
            digest
        ).decode()

    # =====================================================
    # BUILD HEADERS
    # =====================================================

    def headers(
        self,
        method,
        request_path,
        body=""
    ):

        timestamp = str(int(time.time() * 1000))

        signature = self.sign(
            timestamp,
            method,
            request_path,
            body
        )

        return {

            "ACCESS-KEY": self.api_key,

            "ACCESS-SIGN": signature,

            "ACCESS-TIMESTAMP": timestamp,

            "ACCESS-PASSPHRASE": self.passphrase,

            "Content-Type": "application/json",

            "locale": "en-US"
        }