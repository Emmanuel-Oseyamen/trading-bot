// ============================================================
// frontend/js/components/risk.js
// Institutional Risk Engine Card v2
// Advanced Pre-Live Intelligence UI
// ============================================================

import { formatPercentage } from "../utils/formatters.js";

export class RiskCard {

    constructor(
        containerId,
        store,
        bus
    ) {

        this.container =
            document.getElementById(
                containerId
            );

        this.store = store;
        this.bus = bus;

        this.render();

        this.bindEvents();
    }

    // ========================================================
    // EVENTS
    // ========================================================

    bindEvents() {

        this.bus.on(
            "state:update",
            () => this.update()
        );

        this.bus.on(
            "dashboard:refresh",
            () => this.update()
        );
    }

    // ========================================================
    // INITIAL RENDER
    // ========================================================

    render() {

        if (!this.container) {
            return;
        }

        this.container.innerHTML = `

            <div class="card risk-card institutional-risk-card">

                <!-- ===================================== -->
                <!-- HEADER -->
                <!-- ===================================== -->

                <div class="card-header">

                    <div class="card-title-group">

                        <div class="card-title">

                            <span class="status-dot green"></span>

                            Risk Engine

                        </div>

                        <div class="card-subtitle">

                            Real-time capital protection
                            and execution safeguards

                        </div>

                    </div>

                    <div
                        id="risk-health-pill"
                        class="badge green"
                    >
                        STABLE
                    </div>

                </div>

                <!-- UTILIZATION -->

                <div class="risk-section">

                    <div class="section-title">

                        CAPITAL UTILIZATION

                    </div>

                    <div class="risk-progress">

                        <div
                            id="risk-gauge-fill"
                            class="risk-progress-fill"
                            style="width:0%"
                        ></div>

                    </div>

                    <div class="risk-progress-labels">

                        <span>0%</span>

                        <span id="risk-exposure">
                            0% / 100%
                        </span>

                    </div>

                </div>

                <!-- SNAPSHOT -->

                <div class="risk-section">

                    <div class="section-title">

                        RISK SNAPSHOT

                    </div>

                    <div class="risk-terminal-grid">

                        <div class="risk-row">

                            <span>Drawdown</span>

                            <strong id="risk-dd">
                                0%
                            </strong>

                        </div>

                        <div class="risk-row">

                            <span>Loss Streak</span>

                            <strong id="risk-loss-streak">
                                0
                            </strong>

                        </div>

                        <div class="risk-row">

                            <span>Engine</span>

                            <strong
                                id="risk-status"
                                class="green"
                            >
                                ACTIVE
                            </strong>

                        </div>

                        <div class="risk-row">

                            <span>Kill Switch</span>

                            <strong
                                id="risk-kill-switch"
                                class="green"
                            >
                                OFF
                            </strong>

                        </div>

                    </div>

                </div>

                <!-- FOOTER -->

                <div class="risk-section">

                    <div class="risk-terminal-grid">

                        <div class="risk-row">

                            <span>Regime</span>

                            <strong id="risk-regime">

                                Balanced

                            </strong>

                        </div>

                        <div class="risk-row">

                            <span>Protection</span>

                            <strong id="risk-layer">

                                Multi-Tier

                            </strong>

                        </div>

                        <div class="risk-row">

                            <span>Capacity Left</span>

                            <strong id="risk-capacity">

                                100%

                            </strong>

                        </div>

                    </div>

                </div>

            </div>
        `;

        // ====================================================
        // REFS
        // ====================================================

        this.ddEl =
            this.container.querySelector(
                "#risk-dd"
            );

        this.lossStreakEl =
            this.container.querySelector(
                "#risk-loss-streak"
            );

        this.riskStatusEl =
            this.container.querySelector(
                "#risk-status"
            );

        this.killSwitchEl =
            this.container.querySelector(
                "#risk-kill-switch"
            );

        this.exposureEl =
            this.container.querySelector(
                "#risk-exposure"
            );

        this.gaugeFillEl =
            this.container.querySelector(
                "#risk-gauge-fill"
            );

        this.healthPillEl =
            this.container.querySelector(
                "#risk-health-pill"
            );

        this.regimeEl =
            this.container.querySelector(
                "#risk-regime"
            );

        this.layerEl =
            this.container.querySelector(
                "#risk-layer"
            );

        this.update();
    }

    // ========================================================
    // UPDATE
    // ========================================================

    update() {

        const snapshot =
            this.store.getSnapshot();

        const risk =
            snapshot.risk || {};

        const openExposure =
            Number(
                risk.open_exposure || 0
            );

        const maxExposure =
            Number(
                risk.max_exposure || 1
            );

        const exposurePct =
            Math.max(
                0,
                Math.min(
                    100,
                    (
                        openExposure /
                        (maxExposure || 1)
                    ) * 100
                )
            );

        const remainingCapacity =
            Math.max(
                0,
                100 - exposurePct
            );

        const capacityEl =
            this.container.querySelector(
                '#risk-capacity'
            );

        if (capacityEl) {

            capacityEl.textContent =
                `${remainingCapacity.toFixed(1)}%`;
        }

        // ====================================================
        // DRAWDOWN
        // ====================================================

        const ddVal =
            Number(
                risk.drawdown || 0
            );

        this.ddEl.textContent =
            formatPercentage(ddVal);

        // ====================================================
        // LOSS STREAK
        // ====================================================

        const lsVal =
            Number(
                risk.loss_streak || 0
            );

        this.lossStreakEl.textContent =
            lsVal;

        // ====================================================
        // ENGINE STATUS
        // ====================================================

        const enabled =
            risk.enabled !== false;

        this.riskStatusEl.textContent =
            enabled
                ? "ACTIVE"
                : "STOPPED";

        this.riskStatusEl.className =
            `risk-tile-value ${
                enabled
                    ? "green"
                    : "red"
            }`;

        // ====================================================
        // KILL SWITCH
        // ====================================================

        this.killSwitchEl.textContent =
            enabled
                ? "OFF"
                : "ON";

        this.killSwitchEl.className =
            `risk-tile-value ${
                enabled
                    ? "green"
                    : "red"
            }`;

        // ====================================================
        // HERO EXPOSURE
        // ====================================================

        if (this.exposureEl) {

            this.exposureEl.textContent = `

                ${formatPercentage(openExposure)}
                /
                ${formatPercentage(maxExposure)}

            `;
        }

        // ====================================================
        // GAUGE
        // ====================================================

        if (this.gaugeFillEl) {

            this.gaugeFillEl.style.width =
                `${exposurePct}%`;

            let gaugeColor =
                "linear-gradient(90deg,#22c55e,#4ade80)";

            if (exposurePct >= 70) {

                gaugeColor =
                    "linear-gradient(90deg,#ef4444,#f87171)";

            }

            else if (exposurePct >= 40) {

                gaugeColor =
                    "linear-gradient(90deg,#f59e0b,#facc15)";
            }

            this.gaugeFillEl.style.background =
                gaugeColor;
        }

        // ====================================================
        // HEALTH PILL
        // ====================================================

        if (this.healthPillEl) {

            let text = "STABLE";
            let cls = "badge green";

            if (
                exposurePct >= 70 ||
                ddVal >= 8
            ) {

                text = "CRITICAL";
                cls = "badge red";

            }

            else if (
                exposurePct >= 40 ||
                ddVal >= 4
            ) {

                text = "ELEVATED";
                cls = "badge yellow";
            }

            this.healthPillEl.textContent =
                text;

            this.healthPillEl.className =
                cls;
        }

        // ====================================================
        // REGIME
        // ====================================================

        if (this.regimeEl) {

            if (ddVal < 2 && lsVal <= 1) {

                this.regimeEl.textContent =
                    "Balanced";

            } else if (ddVal < 6) {

                this.regimeEl.textContent =
                    "Defensive";

            } else {

                this.regimeEl.textContent =
                    "Capital Preservation";
            }
        }

        // ====================================================
        // LAYER
        // ====================================================

        if (this.layerEl) {

            this.layerEl.textContent =
                enabled
                    ? "Multi-Tier Active"
                    : "Protection Override";
        }
    }
}

export default RiskCard;