import { CONFIG_CONTRACT } from "../../shared/config.contract.js";

export const CONFIG = {

    SOCKET_URL: "http://localhost:5000",
    API_URL: "http://localhost:5000",

    DASHBOARD_REFRESH_MS: CONFIG_CONTRACT.snapshot_interval_ms,

    HEARTBEAT_TIMEOUT: CONFIG_CONTRACT.heartbeat_timeout_ms,

    SOCKET_RECONNECT_INTERVAL: CONFIG_CONTRACT.socket_reconnect_ms,

    MAX_RECONNECT_ATTEMPTS: CONFIG_CONTRACT.max_reconnect_attempts,

    SNAPSHOT_THROTTLE_MS: 200,

    ENABLE_DIFF_ENGINE: true,

    ENABLE_VALIDATION: true,

    DEFAULT_SYMBOL: CONFIG_CONTRACT.symbol,

    ENABLE_LIVE_TRADING: CONFIG_CONTRACT.live_trading_enabled,

    PAPER_MODE: CONFIG_CONTRACT.paper_mode,

    MAX_SNAPSHOT_QUEUE: 100,

    DROP_STALE_SNAPSHOTS: CONFIG_CONTRACT.drop_stale_snapshots
};