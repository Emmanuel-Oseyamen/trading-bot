// ============================================================
// frontend/js/services/trade_service.js
// Production-Grade Trade Intelligence Service
// ============================================================

import store from "../core/store.js";
import eventBus from "../core/event_bus.js";

// ============================================================
// TRADE SERVICE
// ============================================================

class TradeService {

    constructor() {

        this.activeTrade = null;

        this.tradeHistory = [];

        this.maxHistory = 200;

        this.lastTradeState = false;

        this.pnlHistory = [];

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
            "[TRADE SERVICE] Initialized"
        );
    }

    // ========================================================
    // MAIN SNAPSHOT PROCESSOR
    // ========================================================

    processSnapshot(snapshot) {

        const trade =
            snapshot.open_trade;

        // ----------------------------------------------------
        // No active trade
        // ----------------------------------------------------

        if (!trade?.active) {

            // Trade just closed
            if (this.lastTradeState) {

                this.handleTradeClosed(
                    this.activeTrade
                );
            }

            this.activeTrade = null;

            this.lastTradeState = false;

            store.set(
                "trade.active",
                null
            );

            eventBus.emit(
                "trade:inactive"
            );

            return;
        }

        // ----------------------------------------------------
        // Active trade exists
        // ----------------------------------------------------

        const details =
            trade.details || {};

        const normalized =
            this.normalizeTrade(
                details,
                snapshot
            );

        // ----------------------------------------------------
        // New trade
        // ----------------------------------------------------

        if (!this.lastTradeState) {

            this.handleTradeOpened(
                normalized
            );
        }

        // ----------------------------------------------------
        // Existing trade updates
        // ----------------------------------------------------

        this.activeTrade = normalized;

        this.lastTradeState = true;

        this.trackPnL(normalized);

        store.set(
            "trade.active",
            normalized
        );

        store.set(
            "trade.pnl_history",
            this.pnlHistory
        );

        eventBus.emit(
            "trade:update",
            normalized
        );
    }

    // ========================================================
    // NORMALIZE TRADE
    // ========================================================

    normalizeTrade(
        details,
        snapshot
    ) {

        const pnl =
            Number(
                details.unrealized || 0
            );

        const entry =
            Number(
                details.entry || 0
            );

        const sl =
            Number(
                details.sl || 0
            );

        const side =
            String(
                details.side || ""
            ).toLowerCase();

        const risk =
            Math.abs(entry - sl);

        const rr =
            Number(details.r || 0);

        return {

            // Core
            side,
            entry,
            sl,

            // Metrics
            pnl,
            r: rr,

            // Metadata
            size:
                Number(
                    details.size || 0
                ),

            timestamp:
                Date.now(),

            // Derived
            risk,

            profitable:
                pnl >= 0,

            state:
                pnl >= 0
                    ? "PROFIT"
                    : "LOSS",

            distanceToSL:
                side === "buy"
                    ? entry - sl
                    : sl - entry,

            exposure:
                snapshot.open_exposure || 0
        };
    }

    // ========================================================
    // TRADE OPENED
    // ========================================================

    handleTradeOpened(trade) {

        console.info(
            "[TRADE OPENED]",
            trade
        );

        store.set(
            "trade.last_opened",
            Date.now()
        );

        eventBus.emit(
            "trade:opened",
            trade
        );

        // ----------------------------------------------------
        // Commentary
        // ----------------------------------------------------

        const msg =
            trade.side === "buy"
                ? "🟢 Long position opened"
                : "🔴 Short position opened";

        eventBus.emit(
            "logs:add",
            {
                type: "trade",
                level: "info",
                message: msg,
                timestamp: Date.now()
            }
        );
    }

    // ========================================================
    // TRADE CLOSED
    // ========================================================

    handleTradeClosed(trade) {

        if (!trade) return;

        const closed = {

            ...trade,

            closedAt: Date.now()
        };

        this.tradeHistory.unshift(
            closed
        );

        if (
            this.tradeHistory.length >
            this.maxHistory
        ) {
            this.tradeHistory.pop();
        }

        store.set(
            "trade.history",
            this.tradeHistory
        );

        store.set(
            "trade.last_closed",
            Date.now()
        );

        eventBus.emit(
            "trade:closed",
            closed
        );

        // ----------------------------------------------------
        // Commentary
        // ----------------------------------------------------

        const won =
            closed.pnl >= 0;

        const msg = won
            ? `🟢 Trade closed in profit (+${closed.pnl.toFixed(2)})`
            : `🔴 Trade closed in loss (${closed.pnl.toFixed(2)})`;

        eventBus.emit(
            "logs:add",
            {
                type: "trade",
                level:
                    won
                        ? "success"
                        : "danger",

                message: msg,

                timestamp: Date.now()
            }
        );

        console.info(
            "[TRADE CLOSED]",
            closed
        );
    }

    // ========================================================
    // TRACK PNL
    // ========================================================

    trackPnL(trade) {

        this.pnlHistory.push({

            time: Date.now(),

            pnl: trade.pnl
        });

        // Limit size
        if (
            this.pnlHistory.length > 300
        ) {
            this.pnlHistory.shift();
        }
    }

    // ========================================================
    // HELPERS
    // ========================================================

    hasOpenTrade() {

        return !!this.activeTrade;
    }

    getActiveTrade() {

        return this.activeTrade;
    }

    getTradeHistory() {

        return this.tradeHistory;
    }

    getPnLHistory() {

        return this.pnlHistory;
    }

    // ========================================================
    // METRICS
    // ========================================================

    getStats() {

        const total =
            this.tradeHistory.length;

        const wins =
            this.tradeHistory.filter(
                t => t.pnl >= 0
            ).length;

        const pnl =
            this.tradeHistory.reduce(
                (a, b) => a + b.pnl,
                0
            );

        const avg =
            total
                ? pnl / total
                : 0;

        return {

            totalTrades: total,

            wins,

            losses:
                total - wins,

            winrate:
                total
                    ? (
                        wins / total
                      ) * 100
                    : 0,

            totalPnL: pnl,

            averagePnL: avg
        };
    }

    // ========================================================
    // RESET
    // ========================================================

    reset() {

        this.activeTrade = null;

        this.tradeHistory = [];

        this.pnlHistory = [];

        this.lastTradeState = false;

        console.warn(
            "[TRADE SERVICE] Reset"
        );
    }
}

// ============================================================
// SINGLETON
// ============================================================

const tradeService =
    new TradeService();

export default tradeService;