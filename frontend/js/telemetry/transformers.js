// =========================================================
// frontend/js/telemetry/transformers.js
// Institutional Telemetry Transformation Engine
// =========================================================

import {
    clamp,
    percentage,
    round
} from "../utils/math.js";


export class TelemetryTransformers {

    // =====================================================
    // MAIN SNAPSHOT TRANSFORM
    // =====================================================

    transformSnapshot(snapshot = {}) {

        const balance = Number(snapshot.balance || 0);
        const equity = Number(snapshot.equity || balance);

        const initial = Number(snapshot.initial_balance || balance);
        const pnl = equity - initial;

        const pnlPercent = balance > 0
            ? percentage(pnl, balance)
            : 0;

        return {

            ...snapshot,

            metrics: {
                pnl,
                pnl_percent: pnlPercent,
                drawdown_percent: this.computeDrawdown(snapshot),
                exposure_percent: this.computeExposure(snapshot),
                risk_score: this.computeRiskScore(snapshot),
                health_score: this.computeHealth(snapshot),
            },

            formatted: {
                pnl: this.formatPnL(pnl),
                pnl_percent: `${round(pnlPercent, 2)}%`,
                drawdown: `${round(this.computeDrawdown(snapshot), 2)}%`,
                exposure: `${round(this.computeExposure(snapshot), 2)}%`,
            },

            ui: {
                pnl_color: pnl >= 0
                    ? "var(--success)"
                    : "var(--danger)",

                regime_class: this.regimeClass(snapshot.strategy?.regime),

                risk_class: this.riskClass(snapshot),

                trading_class: snapshot.trading_enabled
                    ? "status-running"
                    : "status-stopped",
            }
        };
    }


    // =====================================================
    // TRADE TRANSFORM
    // =====================================================

    transformTrade(trade = {}) {

        const pnl = Number(trade.pnl || 0);

        return {

            ...trade,

            side_label: (trade.side || "").toUpperCase(),

            pnl_color: pnl >= 0
                ? "var(--success)"
                : "var(--danger)",

            pnl_text: this.formatPnL(pnl),

            risk_reward: this.computeRR(trade),

            status_class: this.tradeStatusClass(trade.status),

            normalized_size: round(Number(trade.size || 0), 4),
        };
    }


    // =====================================================
    // LOG TRANSFORM
    // =====================================================

    transformLog(log = {}) {

        const level = (log.level || "info").toLowerCase();

        return {

            ...log,

            icon: this.logIcon(level),

            className: this.logClass(level),

            readable_time: this.readableTime(log.ts),
        };
    }


    // =====================================================
    // DECISION TREE TRANSFORM
    // =====================================================

    transformDecision(decision = {}) {

        const nodes = Array.isArray(decision.nodes)
            ? decision.nodes
            : [];

        return {

            ...decision,

            score: this.computeDecisionScore(nodes),

            bullish_count: nodes.filter(n => {
                return String(n.value).includes("YES");
            }).length,

            bearish_count: nodes.filter(n => {
                return String(n.value).includes("NO");
            }).length,

            readiness: this.extractReadiness(nodes),
        };
    }


    // =====================================================
    // PERFORMANCE TRANSFORM
    // =====================================================

    transformPerformance(performance = {}) {

        const output = {};

        Object.entries(performance).forEach(([tier, stats]) => {

            const trades = Number(stats.trades || 0);
            const wins = Number(stats.wins || 0);
            const pnl = Number(stats.pnl || 0);

            output[tier] = {

                ...stats,

                trades,
                wins,
                pnl,

                loss_count: Math.max(trades - wins, 0),

                winrate: trades > 0
                    ? percentage(wins, trades)
                    : 0,

                expectancy: trades > 0
                    ? pnl / trades
                    : 0,

                pnl_color: pnl >= 0
                    ? "var(--success)"
                    : "var(--danger)",
            };
        });

        return output;
    }


    // =====================================================
    // HEALTH SCORE
    // =====================================================

    computeHealth(snapshot = {}) {

        let score = 100;

        const dd = this.computeDrawdown(snapshot);

        score -= clamp(dd * 2, 0, 40);

        if (!snapshot.trading_enabled) {
            score -= 25;
        }

        if (!snapshot.heartbeat) {
            score -= 15;
        }

        if ((snapshot.cooldown_remaining || 0) > 0) {
            score -= 5;
        }

        return clamp(round(score, 1), 0, 100);
    }


    // =====================================================
    // RISK SCORE
    // =====================================================

    computeRiskScore(snapshot = {}) {

        const risk = snapshot.risk || {};

        let score = 0;

        score += Number(risk.loss_streak || 0) * 10;
        score += this.computeDrawdown(snapshot) * 1.5;
        score += this.computeExposure(snapshot) * 0.5;

        return clamp(round(score, 1), 0, 100);
    }


    // =====================================================
    // DRAWDOWN
    // =====================================================

    computeDrawdown(snapshot = {}) {

        const dd = snapshot.risk?.drawdown
            ?? snapshot.daily_dd
            ?? 0;

        return round(Number(dd) * 100, 2);
    }


    // =====================================================
    // EXPOSURE
    // =====================================================

    computeExposure(snapshot = {}) {

        return round(
            Number(snapshot.risk?.open_exposure || 0) * 100,
            2
        );
    }


    // =====================================================
    // RISK/REWARD
    // =====================================================

    computeRR(trade = {}) {

        const entry = Number(trade.entry || 0);
        const stop = Number(trade.stop || 0);
        const target = Number(trade.target || 0);

        const risk = Math.abs(entry - stop);
        const reward = Math.abs(target - entry);

        if (!risk) return 0;

        return round(reward / risk, 2);
    }


    // =====================================================
    // DECISION SCORE
    // =====================================================

    computeDecisionScore(nodes = []) {

        let score = 0;

        nodes.forEach(node => {

            const value = String(node.value || "").toUpperCase();

            if (value.includes("YES")) score += 10;
            if (value.includes("PASS")) score += 10;
            if (value.includes("STRONG")) score += 15;
            if (value.includes("NO")) score -= 10;
            if (value.includes("BLOCKED")) score -= 15;
        });

        return clamp(score, 0, 100);
    }


    // =====================================================
    // READINESS EXTRACTION
    // =====================================================

    extractReadiness(nodes = []) {

        const found = nodes.find(n => {
            return n.label === "Readiness";
        });

        return found?.value || "UNKNOWN";
    }


    // =====================================================
    // HELPERS
    // =====================================================

    formatPnL(value) {

        const pnl = Number(value || 0);

        return `${pnl >= 0 ? "+" : ""}${round(pnl, 2)}`;
    }


    regimeClass(regime = "") {

        const r = String(regime).toUpperCase();

        if (r.includes("TREND")) return "regime-trend";
        if (r.includes("RANGE")) return "regime-range";

        return "regime-neutral";
    }


    riskClass(snapshot = {}) {

        const risk = this.computeRiskScore(snapshot);

        if (risk < 30) return "risk-low";
        if (risk < 70) return "risk-medium";

        return "risk-high";
    }


    tradeStatusClass(status = "") {

        const s = String(status).toUpperCase();

        if (s.includes("FILLED")) return "trade-filled";
        if (s.includes("WORKING")) return "trade-working";
        if (s.includes("CLOSED")) return "trade-closed";

        return "trade-neutral";
    }


    logClass(level = "") {

        const l = String(level).toLowerCase();

        if (l === "error") return "log-loss";
        if (l === "warning") return "log-warning";
        if (l === "success") return "log-win";

        return "log-info";
    }


    logIcon(level = "") {

        const l = String(level).toLowerCase();

        if (l === "error") return "🔴";
        if (l === "warning") return "🟡";
        if (l === "success") return "🟢";

        return "🔵";
    }


    readableTime(ts) {

        if (!ts) return "-";

        return new Date(ts).toLocaleTimeString();
    }
}


// =========================================================
// SINGLETON EXPORT
// =========================================================

export const telemetryTransformers = new TelemetryTransformers();
