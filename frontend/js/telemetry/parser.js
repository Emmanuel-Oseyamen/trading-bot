// =========================================================
// frontend/js/telemetry/parser.js
// Production Telemetry Parsing Engine
// =========================================================


export class TelemetryParser {

    constructor() {

        this.parsers = new Map();

        this.registerDefaults();
    }


    // =====================================================
    // MAIN ENTRY
    // =====================================================

    parse(event, payload = {}) {

        try {

            const handler = this.parsers.get(event);

            if (!handler) {
                return this._fallback(event, payload);
            }

            return handler(payload);

        } catch (err) {

            console.error(`[PARSER ERROR] ${event}`, err);

            return {
                type: event,
                valid: false,
                error: err.message,
                raw: payload,
                ts: Date.now()
            };
        }
    }


    // =====================================================
    // REGISTER PARSER
    // =====================================================

    register(event, handler) {

        if (typeof handler !== "function") {
            throw new Error("Parser handler must be a function");
        }

        this.parsers.set(event, handler);
    }


    // =====================================================
    // DEFAULT PARSERS
    // =====================================================

    registerDefaults() {

        // ---------------------------------------------
        // STATE SNAPSHOT
        // ---------------------------------------------

        this.register("update_state", (payload) => {

            const snapshot = payload.snapshot || {};

            return {
                type: "snapshot",
                valid: true,
                ts: Date.now(),

                snapshot: {
                    balance: Number(snapshot.balance || 0),
                    equity: Number(snapshot.equity || 0),
                    price: snapshot.price || {},
                    performance: snapshot.performance || {},
                    risk: snapshot.risk || {},
                    execution: snapshot.execution || {},
                    open_trade: snapshot.open_trade || {},
                    strategy_flags: snapshot.strategy_flags || {},
                    trading_enabled: snapshot.trading_enabled !== false,
                    cooldown_remaining: Number(snapshot.cooldown_remaining || 0),
                    last_signal: snapshot.last_signal || null,
                    regime: snapshot.regime || "UNKNOWN",
                    uptime: Number(snapshot.uptime || 0),
                    pid: snapshot.pid || null,
                    heartbeat: snapshot.last_heartbeat || null,
                    exposure: Number(snapshot.open_exposure || 0),
                    max_exposure: Number(snapshot.max_exposure || 1),
                },

                logs: payload.commentary || [],
                decisions: payload.decisions || [],
                equity: payload.equity || []
            };
        });


        // ---------------------------------------------
        // LOG EVENTS
        // ---------------------------------------------

        this.register("log", (payload) => {

            return {
                type: "log",
                valid: true,
                ts: Date.now(),

                level: payload.level || "info",
                message: payload.message || payload.msg || "",
                category: payload.category || "general",
                metadata: payload.metadata || {}
            };
        });


        // ---------------------------------------------
        // TRADE EVENT
        // ---------------------------------------------

        this.register("trade", (payload) => {

            return {
                type: "trade",
                valid: true,
                ts: Date.now(),

                action: payload.action || "UNKNOWN",
                side: payload.side || null,
                entry: Number(payload.entry || 0),
                stop: Number(payload.stop || 0),
                target: Number(payload.target || 0),
                pnl: Number(payload.pnl || 0),
                size: Number(payload.size || 0),
                trade_id: payload.trade_id || null,
                raw: payload
            };
        });


        // ---------------------------------------------
        // ALERT EVENT
        // ---------------------------------------------

        this.register("alert", (payload) => {

            return {
                type: "alert",
                valid: true,
                ts: Date.now(),

                severity: payload.severity || "warning",
                title: payload.title || "System Alert",
                message: payload.message || "",
                persistent: !!payload.persistent,
            };
        });


        // ---------------------------------------------
        // HEARTBEAT
        // ---------------------------------------------

        this.register("heartbeat", (payload) => {

            return {
                type: "heartbeat",
                valid: true,
                ts: Date.now(),

                alive: true,
                latency: Number(payload.latency || 0),
                server_ts: payload.server_ts || null
            };
        });


        // ---------------------------------------------
        // PERFORMANCE EVENT
        // ---------------------------------------------

        this.register("performance", (payload) => {

            return {
                type: "performance",
                valid: true,
                ts: Date.now(),

                winrate: Number(payload.winrate || 0),
                pnl: Number(payload.pnl || 0),
                trades: Number(payload.trades || 0),
                sharpe: Number(payload.sharpe || 0),
                drawdown: Number(payload.drawdown || 0),
                expectancy: Number(payload.expectancy || 0),
            };
        });
    }


    // =====================================================
    // FALLBACK PARSER
    // =====================================================

    _fallback(event, payload) {

        return {
            type: event,
            valid: true,
            ts: Date.now(),
            raw: payload
        };
    }


    // =====================================================
    // SAFE JSON PARSE
    // =====================================================

    safeJSON(data) {

        try {

            if (typeof data === "object") {
                return data;
            }

            return JSON.parse(data);

        } catch (err) {

            console.error("[JSON PARSE ERROR]", err);

            return null;
        }
    }


    // =====================================================
    // TYPE CHECKS
    // =====================================================

    isSnapshot(data) {
        return data?.type === "snapshot";
    }

    isTrade(data) {
        return data?.type === "trade";
    }

    isLog(data) {
        return data?.type === "log";
    }

    isAlert(data) {
        return data?.type === "alert";
    }

    isHeartbeat(data) {
        return data?.type === "heartbeat";
    }


    // =====================================================
    // BATCH PARSER
    // =====================================================

    parseBatch(events = []) {

        if (!Array.isArray(events)) {
            return [];
        }

        return events.map(item => {

            return this.parse(
                item.event,
                item.payload
            );
        });
    }
}


// =========================================================
// SINGLETON EXPORT
// =========================================================

export const telemetryParser = new TelemetryParser();
