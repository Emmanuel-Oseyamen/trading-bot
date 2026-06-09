// ============================================================
// shared/config.contract.js
// SINGLE SOURCE OF TRUTH (Frontend + Backend)
// ============================================================

export const CONFIG_CONTRACT_VERSION = 1;

export const CONFIG_CONTRACT = Object.freeze({

    version: CONFIG_CONTRACT_VERSION,

    // ========================================================
    // CORE MARKET SETTINGS
    // ========================================================

    symbol: "BTCUSDT",

    candle_interval_seconds: 60,

    default_timeframe: "1m",

    supported_timeframes: [
        "1m",
        "5m",
        "30m",
        "1h"
    ],

    // ========================================================
    // REALTIME ENGINE
    // ========================================================

    heartbeat_ms: 1000,

    snapshot_interval_ms: 1000,

    socket_reconnect_ms: 2000,

    heartbeat_timeout_ms: 15000,

    max_reconnect_attempts: Infinity,

    // ========================================================
    // DATA STREAM RULES
    // ========================================================

    max_candles: 1000,

    enable_diff_engine: true,

    enable_validation: true,

    drop_stale_snapshots: true,

    stale_threshold_ms: 30000,

    // ========================================================
    // TRADING MODE
    // ========================================================

    live_trading_enabled: false,

    paper_mode: true,

    max_exposure: 1
});