// ======================================================
// frontend/js/charts/exposure_chart.js
// LIVE Institutional Exposure Monitor
// Fully Connected Websocket Edition
// ======================================================

import BaseChart from './base_chart.js';
import store from '../core/state.js';

export class ExposureChart extends BaseChart {

    constructor(containerId = "exposure-card") {

        // ==================================================
        // CONTAINER
        // ==================================================

        const container =
            document.getElementById(containerId);

        if (!container) {

            console.error(
                `[ExposureChart] Missing container: ${containerId}`
            );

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
                        Market Exposure
                    </div>

                    <div class="card-subtitle">
                        Live capital deployment
                    </div>

                </div>

                <div
                    id="exposure-status"
                    class="badge green"
                >
                    SAFE
                </div>

            </div>

            <div class="equity-chart-stats">

                <div class="equity-stat">

                    <div class="equity-stat-label">
                        Active Exposure
                    </div>

                    <div
                        id="exposure-value"
                        class="price-live-value"
                    >
                        0.0%
                    </div>

                </div>

                <div class="equity-stat">

                    <div class="equity-stat-label">
                        Allocation State
                    </div>

                    <div
                        id="allocation-state"
                        class="equity-stat-value green"
                    >
                        Conservative
                    </div>

                </div>

            </div>

            <div
                class="chart-canvas-wrapper"
                style="
                    min-height:260px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                "
            >

                <canvas
                    id="exposureChart"
                    style="
                        max-width:240px;
                        max-height:240px;
                    "
                ></canvas>

                <div
                    style="
                        position:absolute;
                        display:flex;
                        flex-direction:column;
                        align-items:center;
                        justify-content:center;
                        pointer-events:none;
                    "
                >

                    <div
                        style="
                            font-size:12px;
                            color:var(--text-muted);
                            margin-bottom:6px;
                            letter-spacing:0.08em;
                        "
                    >
                        UTILIZATION
                    </div>

                    <div
                        id="exposure-center-value"
                        style="
                            font-size:34px;
                            font-weight:800;
                        "
                    >
                        0%
                    </div>

                </div>

            </div>

            <div class="mini-stat-grid">

                <div class="mini-stat">

                    <div class="mini-stat-label">
                        Exposure Used
                    </div>

                    <div
                        id="exposure-used"
                        class="mini-stat-value"
                    >
                        0.00
                    </div>

                </div>

                <div class="mini-stat">

                    <div class="mini-stat-label">
                        Exposure Limit
                    </div>

                    <div
                        id="exposure-max"
                        class="mini-stat-value"
                    >
                        1.00
                    </div>

                </div>

                <div class="mini-stat">

                    <div class="mini-stat-label">
                        Risk Capacity
                    </div>

                    <div
                        id="risk-capacity"
                        class="mini-stat-value green"
                    >
                        Healthy
                    </div>

                </div>

                <div class="mini-stat">

                    <div class="mini-stat-label">
                        Margin Pressure
                    </div>

                    <div
                        id="margin-pressure"
                        class="mini-stat-value green"
                    >
                        Low
                    </div>

                </div>

            </div>

        `;

        // ==================================================
        // BASE CHART
        // ==================================================

        super(
            'exposureChart',
            {
                type: 'doughnut',

                datasets: [
                    {
                        label: 'Exposure',

                        data: [0, 100],

                        backgroundColor: [
                            '#22c55e',
                            'rgba(30,41,59,0.85)'
                        ],

                        borderWidth: 0,

                        hoverOffset: 4,

                        borderRadius: 12
                    }
                ],

                tooltip: true,
                animate: false,

                showLegend: false,

                yTicks: false,
                xTicks: false,

                yGrid: false,
                xGrid: false
            }
        );

        // ==================================================
        // SAFETY
        // ==================================================

        if (!this.chart) {
            return;
        }

        this.dataset =
            this.chart.data.datasets[0];

        // ==================================================
        // DOUGHNUT SETTINGS
        // ==================================================

        this.chart.options.cutout = '78%';

        this.chart.options.layout = {
            padding: 10
        };

        this.chart.update("none");

        // ==================================================
        // UI REFS
        // ==================================================

        this.valueEl =
            document.getElementById(
                "exposure-value"
            );

        this.centerEl =
            document.getElementById(
                "exposure-center-value"
            );

        this.statusEl =
            document.getElementById(
                "exposure-status"
            );

        this.usedEl =
            document.getElementById(
                "exposure-used"
            );

        this.maxEl =
            document.getElementById(
                "exposure-max"
            );

        this.capacityEl =
            document.getElementById(
                "risk-capacity"
            );

        this.marginEl =
            document.getElementById(
                "margin-pressure"
            );

        this.allocationEl =
            document.getElementById(
                "allocation-state"
            );

        // ==================================================
        // STORE
        // ==================================================

        this.bindStore();

        console.log(
            "[ExposureChart] LIVE initialized"
        );
    }

    // ==================================================
    // STORE BINDING
    // ==================================================

    bindStore() {

        store.onAll((state) => {

            try {

                // ==========================================
                // BACKEND VALUES
                // ==========================================

                const exposure =
                    state?.execution?.open_exposure
                    ??
                    state?.risk?.open_exposure
                    ??
                    0;

                const maxExposure =
                    state?.execution?.max_exposure
                    ??
                    state?.risk?.max_exposure
                    ??
                    1;

                this.updateExposure(
                    exposure,
                    maxExposure
                );

            } catch (err) {

                console.error(
                    "[ExposureChart] Store update failed",
                    err
                );
            }
        });
    }

    // ==================================================
    // UPDATE
    // ==================================================

    updateExposure(
        exposure = 0,
        maxExposure = 1
    ) {

        if (
            !this.chart ||
            !this.dataset
        ) {
            return;
        }

        // ==============================================
        // SAFE VALUES
        // ==============================================

        const safeMax =
            maxExposure <= 0
                ? 1
                : maxExposure;

        const pct =
            Math.max(
                0,
                Math.min(
                    100,
                    (exposure / safeMax) * 100
                )
            );

        // ==============================================
        // REGIME
        // ==============================================

        let color =
            '#22c55e';

        let status =
            'SAFE';

        let badgeClass =
            'badge green';

        let allocation =
            'Conservative';

        let capacity =
            'Healthy';

        let margin =
            'Low';

        if (pct >= 75) {

            color = '#ef4444';

            status = 'HIGH RISK';

            badgeClass = 'badge red';

            allocation = 'Aggressive';

            capacity = 'Critical';

            margin = 'High';

        } else if (pct >= 45) {

            color = '#f59e0b';

            status = 'MODERATE';

            badgeClass = 'badge yellow';

            allocation = 'Balanced';

            capacity = 'Moderate';

            margin = 'Elevated';
        }

        // ==============================================
        // CHART
        // ==============================================

        this.dataset.data = [
            pct,
            100 - pct
        ];

        this.dataset.backgroundColor = [
            color,
            'rgba(30,41,59,0.85)'
        ];

        this.chart.update("none");

        // ==============================================
        // HERO
        // ==============================================

        if (this.valueEl) {

            this.valueEl.textContent =
                `${pct.toFixed(1)}%`;
        }

        if (this.centerEl) {

            this.centerEl.textContent =
                `${Math.round(pct)}%`;
        }

        // ==============================================
        // BADGE
        // ==============================================

        if (this.statusEl) {

            this.statusEl.textContent =
                status;

            this.statusEl.className =
                badgeClass;
        }

        // ==============================================
        // METRICS
        // ==============================================

        if (this.usedEl) {

            this.usedEl.textContent =
                Number(exposure)
                    .toFixed(2);
        }

        if (this.maxEl) {

            this.maxEl.textContent =
                Number(maxExposure)
                    .toFixed(2);
        }

        if (this.capacityEl) {

            this.capacityEl.textContent =
                capacity;

            this.capacityEl.className =
                pct >= 75
                    ? "mini-stat-value red"
                    : pct >= 45
                        ? "mini-stat-value yellow"
                        : "mini-stat-value green";
        }

        if (this.marginEl) {

            this.marginEl.textContent =
                margin;

            this.marginEl.className =
                pct >= 75
                    ? "mini-stat-value red"
                    : pct >= 45
                        ? "mini-stat-value yellow"
                        : "mini-stat-value green";
        }

        if (this.allocationEl) {

            this.allocationEl.textContent =
                allocation;

            this.allocationEl.className =
                pct >= 75
                    ? "equity-stat-value red"
                    : pct >= 45
                        ? "equity-stat-value yellow"
                        : "equity-stat-value green";
        }
    }

    // ==================================================
    // RESET
    // ==================================================

    reset() {

        this.updateExposure(
            0,
            1
        );
    }

    // ==================================================
    // DESTROY
    // ==================================================

    destroy() {

        super.destroy();
    }
}

export default ExposureChart;