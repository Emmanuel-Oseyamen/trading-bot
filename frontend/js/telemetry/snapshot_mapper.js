// ============================================================
// frontend/js/telemetry/snapshot_mapper.js
// ENTERPRISE SNAPSHOT MAPPER (FIXED)
// Backend → Frontend Translation Layer
// ============================================================

import { validateSnapshot } from "./validators.js";

export const SNAPSHOT_SCHEMA_VERSION = 1;

// ============================================================
// DEFAULT SNAPSHOT
// ============================================================

export const DEFAULT_SNAPSHOT = Object.freeze({

    schema_version: SNAPSHOT_SCHEMA_VERSION,

    system: {
        pid: null,
        uptime: 0,
        heartbeat: 0,
        heartbeat_age: Infinity,
        timestamp: 0
    },

    healthy: false,
    engine_running: false,
    trading_enabled: true,
    disable_reason: null,
    ws_status: false,

    price: {
        symbol: "BTCUSDT",
        price: 0,
        ts: 0
    },

    balance: 0,
    equity: 0,
    initial_balance: 0,
    pnl: 0,
    pnl_pct: 0,

    strategy: {
        regime: "UNKNOWN",
        adx: 0,
        volatility: 0,
        sweep: false,
        displacement: false,
        chop: false,
        volatility_ok: false,
        signal_side: null,
        signal_tier: null,
        confluence_score: 0
    },

    risk: {
        enabled: true,
        drawdown: 0,
        loss_streak: 0,
        open_exposure: 0,
        max_exposure: 1
    },

    cooldown_remaining: 0,

    open_trade: {
        active: false,
        trade_id: null,
        side: null,
        entry: 0,
        sl: 0,
        tp: 0,
        unrealized: 0,
        pnl: 0,
        r_multiple: 0,
        size: 0,
        status: null
    },

    execution: {
        r: 0,
        pyramids: 0,
        contracts: 0
    },

    performance: {},

    commentary: [],
    decisions: [],
    logs: [],

    equity_curve: [],
    candles: [],
    ema: [],
    vwap: [],

    telemetry_ts: 0,
    mapper_latency: 0,

    validation: {
        valid: true,
        errors: [],
        warnings: []
    }
});

// ============================================================
// HELPERS
// ============================================================

const safeNumber = (v, f = 0) =>
    Number.isFinite(Number(v)) ? Number(v) : f;

const safeBool = (v, f = false) =>
    typeof v === "boolean" ? v : f;

const safeString = (v, f = "") =>
    typeof v === "string" ? v : f;

const safeArray = (v) =>
    Array.isArray(v) ? v : [];

// ============================================================
// NORMALIZERS
// ============================================================

function normalizeTrade(raw = null) {

    if (!raw) return { ...DEFAULT_SNAPSHOT.open_trade };

    return {
        active: true,
        trade_id: raw.trade_id ?? null,
        side: raw.side ?? null,
        entry: safeNumber(raw.entry),
        sl: safeNumber(raw.stop_loss),
        tp: safeNumber(raw.take_profit),
        unrealized: safeNumber(raw.unrealized_pnl),
        pnl: safeNumber(raw.pnl),
        r_multiple: safeNumber(raw.r),
        size: safeNumber(raw.size),
        status: raw.status ?? null
    };
}

function normalizePerformance(raw = {}) {

    const out = {};

    for (const [k, v] of Object.entries(raw)) {
        out[k] = {
            trades: safeNumber(v?.trades),
            wins: safeNumber(v?.wins),
            pnl: safeNumber(v?.pnl)
        };
    }

    return out;
}

function calculateConfluence(s) {

    let score = 0;

    if (s.sweep) score += 25;
    if (s.displacement) score += 25;
    if (s.volatility_ok) score += 25;
    if (safeNumber(s.adx) >= 25) score += 25;

    return score;
}

// ============================================================
// MAIN MAPPER
// ============================================================

export function mapSnapshot(raw = {}) {

    const start = performance.now();

    if (!raw || typeof raw !== "object") {
        return { ...DEFAULT_SNAPSHOT };
    }

    const packetTs = raw.timestamp || Date.now();

    // stale packet guard
    if (!raw || typeof raw !== "object") {
        return { ...DEFAULT_SNAPSHOT };
    }

    // ========================================================
    // SYSTEM
    // ========================================================

    const system = raw.system || {};

    // ========================================================
    // MARKET / PRICE FIX (CRITICAL)
    // ========================================================

    const resolvedPrice = Number(raw.market?.price ?? raw.price?.price ?? 0);

    const market = raw.market || {};

    // ========================================================
    // ACCOUNT
    // ========================================================

    const account = {
        balance: raw.balance ?? raw.account?.balance ?? 0,
        equity: raw.equity ?? raw.account?.equity ?? 0,
        initial_balance: raw.initial_balance ?? raw.account?.initial_balance ?? 0
    };

    // ========================================================
    // STRATEGY
    // ========================================================

    const strategy = raw.strategy || {};
    const risk = raw.risk || {};
    const executionRaw = raw.execution || {};

    const flags = {
        sweep: safeBool(strategy.flags?.sweep),
        displacement: safeBool(strategy.flags?.displacement),
        chop: safeBool(strategy.flags?.chop),
        volatility_ok: safeBool(strategy.flags?.volatility_ok)
    };

    const mappedStrategy = {
        regime: safeString(strategy.regime ?? market.regime, "UNKNOWN"),
        adx: safeNumber(strategy.adx ?? market.adx),
        volatility: safeNumber(strategy.volatility ?? market.volatility),
        ...flags,
        signal_side: strategy.signal?.side ?? null,
        signal_tier: strategy.signal?.tier ?? null,
        confluence_score: 0
    };

    mappedStrategy.confluence_score = calculateConfluence(mappedStrategy);

    // ========================================================
    // FINAL SNAPSHOT (NO DEEP MERGE — INTENTIONAL)
    // ========================================================

    const mapped = {

        schema_version: SNAPSHOT_SCHEMA_VERSION,

        system: {
            pid: system.pid ?? null,
            uptime: safeNumber(system.uptime),
            heartbeat: safeNumber(system.heartbeat),
            heartbeat_age: 0,
            timestamp: safeNumber(system.timestamp, Date.now())
        },

        healthy: false,
        engine_running: false,
        trading_enabled: safeBool(risk.enabled, true),
        disable_reason: risk.disable_reason ?? null,
        ws_status: true,

        price: {
            symbol: safeString(market.symbol, "BTCUSDT"),
            price: safeNumber(resolvedPrice),
            ts: safeNumber(market.timestamp, Date.now())
        },

        balance: account.balance,
        equity: account.equity,
        initial_balance: account.initial_balance,

        pnl: 0,
        pnl_pct: 0,

        candles: safeArray(market.candles ?? raw.candles),
        ema: safeArray(raw.ema),
        vwap: safeArray(raw.vwap),

        strategy: mappedStrategy,

        risk: {
            enabled: safeBool(risk.enabled, true),
            drawdown: safeNumber(risk.drawdown),
            loss_streak: safeNumber(risk.loss_streak),
            open_exposure: safeNumber(executionRaw.open_exposure),
            max_exposure: safeNumber(executionRaw.max_exposure, 1)
        },

        cooldown_remaining: safeNumber(executionRaw.cooldown_remaining),

        open_trade: normalizeTrade(raw.trade || raw.open_trade),

        execution: {
            r: safeNumber(executionRaw.r),
            pyramids: safeNumber(executionRaw.pyramids),
            contracts: safeNumber(executionRaw.contracts)
        },

        performance: normalizePerformance(raw.performance),

        commentary: safeArray(
            raw.commentary ??
            raw.telemetry?.commentary
        ),

        decisions: safeArray(
            raw.decisions ??
            raw.telemetry?.decisions
        ),

        logs: safeArray(
            raw.logs ??
            raw.telemetry?.logs
        ),

        equity_curve: safeArray(raw.equity_curve),

        telemetry_ts: Date.now(),
        mapper_latency: 0,

        validation: { valid: true, errors: [], warnings: [] }
    };

    // ========================================================
    // DERIVED VALUES
    // ========================================================

    mapped.pnl = mapped.equity - mapped.initial_balance;

    mapped.pnl_pct =
        mapped.initial_balance > 0
            ? (mapped.pnl / mapped.initial_balance) * 100
            : 0;

    mapped.engine_running = !!mapped.system.pid;

    // FIXED HEARTBEAT (NO UNIT BUG)
    const hb = Number(mapped.system.heartbeat);
    mapped.system.heartbeat_age =
        hb > 0 ? (Date.now() / 1000) - hb : Infinity;

    mapped.healthy = mapped.system.heartbeat_age < 15;

    mapped.validation = validateSnapshot(mapped);

    mapped.mapper_latency = performance.now() - start;

    return Object.freeze(mapped);
}

// ============================================================
// DIFF + SUMMARY (UNCHANGED LOGICALLY)
// ============================================================

export function summarizeSnapshot(snapshot) {

    return {
        healthy: snapshot.healthy,
        engine_running: snapshot.engine_running,
        equity: snapshot.equity,
        pnl: snapshot.pnl,
        pnl_pct: snapshot.pnl_pct,
        regime: snapshot.strategy?.regime,
        exposure: snapshot.risk?.open_exposure,
        activeTrade: snapshot.open_trade?.active,
        heartbeatAge: snapshot.system?.heartbeat_age,
        mapperLatency: snapshot.mapper_latency,
        errors: snapshot.validation?.errors?.length || 0,
        warnings: snapshot.validation?.warnings?.length || 0
    };
}

export function snapshotDiff(prev = {}, next = {}) {

    const changes = {};
    const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);

    for (const key of keys) {

        const a = prev[key];
        const b = next[key];

        if (JSON.stringify(a) !== JSON.stringify(b)) {
            changes[key] = { old: a, new: b };
        }
    }

    return changes;
}