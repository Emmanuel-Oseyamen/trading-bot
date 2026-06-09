// ======================================================
// frontend/js/charts/equity_chart.js
// Simplified Institutional Equity Chart
// ======================================================

import BaseChart from './base_chart.js';
import store from '../core/state.js';
import { formatCurrency } from '../utils/formatters.js';

export default class EquityChart extends BaseChart {

    constructor(containerId = 'equity-card') {

        const container =
            document.getElementById(containerId);

        if (!container) {
            console.error('[EquityChart] Container missing');
            super(null);
            return;
        }

        // ==================================================
        // UI
        // ==================================================

        container.innerHTML = `

            <div class="card-header">

                <div>
                    <div class="card-title">
                        Equity Curve
                    </div>

                    <div class="card-subtitle">
                        Live account valuation
                    </div>
                </div>

                <div id="equityBadge" class="badge green">
                    LIVE
                </div>

            </div>

            <div class="equity-summary">

                <div id="equityValue" class="equity-main">
                    $0.00
                </div>

                <div id="equityPnl" class="trend-pill bullish">
                    +0.00%
                </div>

            </div>

            <div class="chart-canvas-wrapper">
                <canvas id="equityChartCanvas"></canvas>
            </div>
        `;

        // ==================================================
        // CHART
        // ==================================================

        super('equityChartCanvas', {
            type: 'line',

            gradient: true,
            fill: true,

            maxPoints: 300,

            tension: 0.35,
            borderWidth: 2,
            pointRadius: 0,

            xGrid: false,
            yGrid: true,

            xTicks: false,
            yTicks: true,

            animate: false,

            datasets: [
                {
                    label: 'Equity',
                    data: [],
                    borderColor: '#22c55e'
                }
            ]
        });

        if (!this.chart) return;

        // ==================================================
        // REFERENCES
        // ==================================================

        this.dataset =
            this.chart.data.datasets[0];

        this.valueEl =
            document.getElementById('equityValue');

        this.pnlEl =
            document.getElementById('equityPnl');

        this.badgeEl =
            document.getElementById('equityBadge');

        // ==================================================
        // STATE
        // ==================================================

        this.startEquity = null;

        // ==================================================
        // STORE
        // ==================================================

        store.onAll(
            this.update.bind(this)
        );
    }

    // ======================================================
    // MAIN UPDATE
    // ======================================================

    update(state) {

        const equity =
            Number(
                state.equity ??
                state.account?.equity
            );

        if (!Number.isFinite(equity)) {
            return;
        }

        if (this.startEquity === null) {
            this.startEquity = equity;
        }

        this.pushPoint(equity);

        this.updateStats(equity);
    }

    // ======================================================
    // CHART
    // ======================================================

    pushPoint(value) {

        const labels =
            this.chart.data.labels;

        const data =
            this.dataset.data;

        labels.push('');

        data.push(value);

        while (labels.length > 300) {
            labels.shift();
            data.shift();
        }

        this.chart.update('none');
    }

    // ======================================================
    // UI
    // ======================================================

    updateStats(equity) {

        const pnlPct =
            (
                (equity - this.startEquity)
                /
                this.startEquity
            ) * 100;

        const bullish = pnlPct >= 0;

        const color =
            bullish
                ? '#22c55e'
                : '#ef4444';

        // VALUE
        this.valueEl.textContent =
            formatCurrency(equity);

        // PNL
        this.pnlEl.textContent =
            `${bullish ? '+' : ''}${pnlPct.toFixed(2)}%`;

        this.pnlEl.className =
            bullish
                ? 'trend-pill bullish'
                : 'trend-pill bearish';

        // BADGE
        this.badgeEl.textContent =
            bullish
                ? 'PROFIT'
                : 'LOSS';

        this.badgeEl.className =
            bullish
                ? 'badge green'
                : 'badge red';

        // CHART COLOR
        this.dataset.borderColor = color;
        this.dataset.backgroundColor =
            this.buildGradient(color);
    }

    // ======================================================
    // RESET
    // ======================================================

    reset() {

        this.chart.data.labels = [];

        this.dataset.data = [];

        this.chart.update();

        this.startEquity = null;
    }
}