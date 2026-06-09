// =========================================================
// frontend/js/charts/pnl_chart.js
// Advanced Real-Time PnL Chart
// =========================================================

import BaseChart from "./base_chart.js";
import { formatCurrency } from "../utils/formatters.js";


export class PnLChart extends BaseChart {

    constructor(canvasId) {

        super(canvasId, {
            type: "bar",

            data: {
                labels: [],

                datasets: [
                    {
                        label: "PnL",
                        data: [],
                        borderWidth: 1,
                        borderRadius: 6,
                        maxBarThickness: 28,
                    }
                ]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 250
                },

                interaction: {
                    intersect: false,
                    mode: "index"
                },

                plugins: {
                    legend: {
                        display: false
                    },

                    tooltip: {
                        backgroundColor: "rgba(15,23,42,0.95)",
                        borderColor: "#1e293b",
                        borderWidth: 1,
                        padding: 12,
                        titleColor: "#f8fafc",
                        bodyColor: "#cbd5e1",

                        callbacks: {
                            label: (ctx) => {
                                const value = ctx.raw || 0;
                                return `PnL: ${formatCurrency(value)}`;
                            }
                        }
                    }
                },

                scales: {
                    x: {
                        grid: {
                            display: false
                        },

                        ticks: {
                            color: "#64748b",
                            maxRotation: 0,
                            autoSkip: true,
                            maxTicksLimit: 10,
                        }
                    },

                    y: {
                        beginAtZero: true,

                        grid: {
                            color: "rgba(148,163,184,0.08)"
                        },

                        ticks: {
                            color: "#64748b",

                            callback: (value) => {
                                return "$" + Number(value).toFixed(0);
                            }
                        }
                    }
                }
            }
        });

        this.maxPoints = 40;
    }


    // =====================================================
    // UPDATE FROM PERFORMANCE SNAPSHOT
    // =====================================================

    updateFromSnapshot(snapshot = {}) {

        const perf = snapshot.performance || {};

        const labels = [];
        const values = [];
        const colors = [];

        Object.entries(perf).forEach(([tier, stats]) => {

            const pnl = Number(stats.pnl || 0);

            labels.push(tier.toUpperCase());
            values.push(pnl);

            colors.push(
                pnl >= 0
                    ? "rgba(34,197,94,0.8)"
                    : "rgba(239,68,68,0.8)"
            );
        });

        this.chart.data.labels = labels;

        this.chart.data.datasets[0].data = values;
        this.chart.data.datasets[0].backgroundColor = colors;
        this.chart.data.datasets[0].borderColor = colors;

        this.chart.update("active");
    }


    // =====================================================
    // UPDATE FROM TRADE HISTORY
    // =====================================================

    updateTradeHistory(history = []) {

        const trimmed = history.slice(-this.maxPoints);

        const labels = trimmed.map((x, i) => {
            return x.label || `T${i + 1}`;
        });

        const values = trimmed.map(x => Number(x.pnl || 0));

        const colors = values.map(v => {
            return v >= 0
                ? "rgba(34,197,94,0.8)"
                : "rgba(239,68,68,0.8)";
        });

        this.chart.data.labels = labels;

        this.chart.data.datasets[0].data = values;
        this.chart.data.datasets[0].backgroundColor = colors;
        this.chart.data.datasets[0].borderColor = colors;

        this.chart.update("active");
    }


    // =====================================================
    // APPEND SINGLE PNL EVENT
    // =====================================================

    append(label, pnl) {

        const dataset = this.chart.data.datasets[0];

        this.chart.data.labels.push(label);
        dataset.data.push(Number(pnl || 0));

        dataset.backgroundColor.push(
            pnl >= 0
                ? "rgba(34,197,94,0.8)"
                : "rgba(239,68,68,0.8)"
        );

        dataset.borderColor.push(
            pnl >= 0
                ? "rgba(34,197,94,1)"
                : "rgba(239,68,68,1)"
        );

        while (this.chart.data.labels.length > this.maxPoints) {

            this.chart.data.labels.shift();
            dataset.data.shift();
            dataset.backgroundColor.shift();
            dataset.borderColor.shift();
        }

        this.chart.update("active");
    }


    // =====================================================
    // CLEAR
    // =====================================================

    clear() {

        this.chart.data.labels = [];

        this.chart.data.datasets[0].data = [];
        this.chart.data.datasets[0].backgroundColor = [];
        this.chart.data.datasets[0].borderColor = [];

        this.chart.update();
    }
}
