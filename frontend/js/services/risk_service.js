// ============================================================
// frontend/js/services/risk_service.js
// Production-Grade Risk Intelligence Service
// ============================================================

import store from "../core/store.js";
import eventBus from "../core/event_bus.js";

// ============================================================
// RISK SERVICE
// ============================================================

class RiskService {

    constructor() {

        this.lastRiskState = null;

        this.maxDrawdownSeen = 0;

        this.highestEquity = 0;

        this.riskEvents = [];

        this.maxEvents = 250;

        this.listenersBound = false;
    }

    // ========================================================
    // INIT
    // ========================================================

    init() {

        if (this.listenersBound) return;

        this.listenersBound = true;

        eventBus.on(
            "dashboard:snapshot",
            (snapshot) => {
                this.processSnapshot(snapshot);
            }
        );

        console.info(
            "[RISK SERVICE] Initialized"
        );
    }

    // ========================================================
    // MAIN SNAPSHOT PROCESSOR
    // ========================================================

    processSnapshot(snapshot) {

        const risk =
            snapshot.risk || {};

        const equity =
            Number(snapshot.equity || 0);

        // ----------------------------------------------------
        // Track equity high
        // ----------------------------------------------------

        if (equity > this.highestEquity) {

            this.highestEquity = equity;
        }

        // ----------------------------------------------------
        // Derived risk metrics
        // ----------------------------------------------------

        const currentDD =
            this.calculateDrawdown(
                equity
            );

        const exposure =
            Number(
                snapshot.open_exposure || 0
            );

        const normalized =
            this.normalizeRisk({
                ...risk,
                exposure,
                equity,
                currentDD,
                tradingEnabled:
                    snapshot.trading_enabled
            });

        // ----------------------------------------------------
        // Store
        // ----------------------------------------------------

        store.set(
            "risk.current",
            normalized
        );

        store.set(
            "risk.max_drawdown_seen",
            this.maxDrawdownSeen
        );

        // ----------------------------------------------------
        // Event engine
        // ----------------------------------------------------

        this.detectEvents(
            normalized
        );

        // ----------------------------------------------------
        // Emit
        // ----------------------------------------------------

        eventBus.emit(
            "risk:update",
            normalized
        );

        this.lastRiskState =
            normalized;
    }

    // ========================================================
    // NORMALIZE RISK
    // ========================================================

    normalizeRisk(risk) {

        const dd =
            Number(
                risk.drawdown ??
                risk.currentDD ??
                0
            );

        const exposure =
            Number(
                risk.exposure || 0
            );

        const streak =
            Number(
                risk.loss_streak || 0
            );

        const enabled =
            risk.enabled !== false;

        // Track max DD
        if (dd > this.maxDrawdownSeen) {
            this.maxDrawdownSeen = dd;
        }

        return {

            enabled,

            equity:
                Number(
                    risk.equity || 0
                ),

            drawdown: dd,

            drawdownPct:
                dd * 100,

            lossStreak: streak,

            exposure,

            exposurePct:
                exposure * 100,

            killSwitch:
                !enabled,

            tradingEnabled:
                risk.tradingEnabled !== false,

            severity:
                this.getSeverity(
                    dd,
                    streak,
                    exposure
                ),

            timestamp:
                Date.now()
        };
    }

    // ========================================================
    // CALCULATE DRAWDOWN
    // ========================================================

    calculateDrawdown(equity) {

        if (
            !this.highestEquity ||
            this.highestEquity <= 0
        ) {
            return 0;
        }

        return Math.max(
            0,
            (
                this.highestEquity -
                equity
            ) / this.highestEquity
        );
    }

    // ========================================================
    // RISK SEVERITY
    // ========================================================

    getSeverity(
        dd,
        streak,
        exposure
    ) {

        if (
            dd >= 0.15 ||
            streak >= 6 ||
            exposure >= 1
        ) {
            return "CRITICAL";
        }

        if (
            dd >= 0.08 ||
            streak >= 4 ||
            exposure >= 0.7
        ) {
            return "HIGH";
        }

        if (
            dd >= 0.04 ||
            streak >= 2 ||
            exposure >= 0.4
        ) {
            return "MEDIUM";
        }

        return "LOW";
    }

    // ========================================================
    // EVENT DETECTION
    // ========================================================

    detectEvents(risk) {

        if (!this.lastRiskState) return;

        // ----------------------------------------------------
        // Drawdown spike
        // ----------------------------------------------------

        if (
            risk.drawdown >
            this.lastRiskState.drawdown + 0.02
        ) {

            this.recordEvent({
                type: "drawdown",
                level: "warning",
                message:
                    `Drawdown increased to ${(risk.drawdownPct).toFixed(2)}%`
            });
        }

        // ----------------------------------------------------
        // Loss streak increase
        // ----------------------------------------------------

        if (
            risk.lossStreak >
            this.lastRiskState.lossStreak
        ) {

            this.recordEvent({
                type: "loss_streak",
                level: "warning",
                message:
                    `Loss streak: ${risk.lossStreak}`
            });
        }

        // ----------------------------------------------------
        // Exposure danger
        // ----------------------------------------------------

        if (
            risk.exposure >= 0.8 &&
            this.lastRiskState.exposure < 0.8
        ) {

            this.recordEvent({
                type: "exposure",
                level: "danger",
                message:
                    `High exposure: ${(risk.exposurePct).toFixed(1)}%`
            });
        }

        // ----------------------------------------------------
        // Kill switch
        // ----------------------------------------------------

        if (
            risk.killSwitch &&
            !this.lastRiskState.killSwitch
        ) {

            this.recordEvent({
                type: "kill_switch",
                level: "critical",
                message:
                    "🚨 Kill switch activated"
            });

            eventBus.emit(
                "alert:error",
                {
                    message:
                        "Kill switch activated",
                    ts: Date.now()
                }
            );
        }

        // ----------------------------------------------------
        // Trading disabled
        // ----------------------------------------------------

        if (
            risk.tradingEnabled === false &&
            this.lastRiskState.tradingEnabled !== false
        ) {

            this.recordEvent({
                type: "trading_disabled",
                level: "warning",
                message:
                    "Trading disabled by risk engine"
            });
        }
    }

    // ========================================================
    // RECORD EVENT
    // ========================================================

    recordEvent(event) {

        const payload = {

            ...event,

            timestamp: Date.now()
        };

        this.riskEvents.unshift(
            payload
        );

        if (
            this.riskEvents.length >
            this.maxEvents
        ) {
            this.riskEvents.pop();
        }

        store.set(
            "risk.events",
            this.riskEvents
        );

        eventBus.emit(
            "risk:event",
            payload
        );

        eventBus.emit(
            "logs:add",
            {
                type: "risk",
                level:
                    payload.level,

                message:
                    payload.message,

                timestamp:
                    payload.timestamp
            }
        );

        console.warn(
            "[RISK EVENT]",
            payload
        );
    }

    // ========================================================
    // ACCESSORS
    // ========================================================

    getCurrentRisk() {

        return this.lastRiskState;
    }

    getEvents() {

        return this.riskEvents;
    }

    // ========================================================
    // METRICS
    // ========================================================

    getMetrics() {

        const current =
            this.lastRiskState;

        if (!current) {
            return null;
        }

        return {

            drawdown:
                current.drawdownPct,

            lossStreak:
                current.lossStreak,

            exposure:
                current.exposurePct,

            severity:
                current.severity,

            enabled:
                current.enabled,

            killSwitch:
                current.killSwitch,

            maxDrawdownSeen:
                this.maxDrawdownSeen * 100
        };
    }

    // ========================================================
    // RESET
    // ========================================================

    reset() {

        this.lastRiskState = null;

        this.maxDrawdownSeen = 0;

        this.highestEquity = 0;

        this.riskEvents = [];

        console.warn(
            "[RISK SERVICE] Reset"
        );
    }
}

// ============================================================
// SINGLETON
// ============================================================

const riskService =
    new RiskService();

export default riskService;