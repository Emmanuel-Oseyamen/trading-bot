// ============================================================
// frontend/js/components/cooldown.js
// Institutional Cooldown Intelligence Card
// Premium Live Execution Lockout UI
// ============================================================

import { formatTime } from "../utils/time.js";

export class CooldownCard {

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

        this.interval = null;

        this.lastRemaining = 0;

        if (!this.container) {

            console.error(
                "[CooldownCard] Container missing"
            );

            return;
        }

        this.renderShell();

        this.cacheDom();

        this.bindEvents();

        this.update();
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

        // ====================================================
        // SMOOTH COUNTDOWN
        // ====================================================

        this.interval = setInterval(() => {

            if (this.lastRemaining > 0) {

                this.lastRemaining--;

                this.renderCooldown(
                    this.lastRemaining
                );
            }

        }, 1000);
    }

    // ========================================================
    // INITIAL SHELL
    // ========================================================

    renderShell() {

        this.container.innerHTML = `

            <div class="card cooldown-card institutional-cooldown">

                <!-- ===================================== -->
                <!-- HEADER -->
                <!-- ===================================== -->

                <div class="card-header">

                    <div class="card-title-group">

                        <div class="card-title">

                            <span class="status-dot yellow"></span>

                            Cooldown Engine

                        </div>

                        <div class="card-subtitle">
                            Trade execution protection window
                        </div>

                    </div>

                    <div
                        id="cooldown_live_badge"
                        class="badge yellow"
                    >
                        MONITORING
                    </div>

                </div>

                <!-- ===================================== -->
                <!-- BODY -->
                <!-- ===================================== -->

                <div class="card-body">

                    <div class="cooldown-hero">

                        <div class="cooldown-command-center">

                            <div class="cooldown-status-row">

                                <div
                                    id="cooldown_state"
                                    class="cooldown-state-pill ready"
                                >
                                    READY
                                </div>

                                <div
                                    id="cooldown_phase"
                                    class="cooldown-phase-pill"
                                >
                                    MARKET SCAN
                                </div>

                            </div>

                            <div
                                id="cooldown_time"
                                class="cooldown-big-time"
                            >
                                --:--
                            </div>

                            <div
                                id="cooldown_hint"
                                class="cooldown-command-hint"
                            >
                                Waiting for execution cycle
                            </div>

                        </div>

                        <div class="cooldown-timeline">

                            <div
                                id="timeline_scan"
                                class="timeline-stage active"
                            >
                                SCAN
                            </div>

                            <div
                                id="timeline_lock"
                                class="timeline-stage"
                            >
                                LOCK
                            </div>

                            <div
                                id="timeline_reset"
                                class="timeline-stage"
                            >
                                RESET
                            </div>

                            <div
                                id="timeline_ready"
                                class="timeline-stage"
                            >
                                READY
                            </div>

                        </div>

                        <!-- ============================= -->
                        <!-- ANALYTICS -->
                        <!-- ============================= -->

                        <div class="cooldown-metrics">

                            <div class="cooldown-metric">

                                <div class="cooldown-metric-label">
                                    Execution Status
                                </div>

                                <div
                                    id="cooldown_exec_status"
                                    class="cooldown-metric-value green"
                                >
                                    Ready For Entry
                                </div>

                            </div>

                            <div class="cooldown-metric">

                                <div class="cooldown-metric-label">
                                    Protection Layer
                                </div>

                                <div
                                    id="cooldown_protection"
                                    class="cooldown-metric-value"
                                >
                                    Smart Lock Active
                                </div>

                            </div>

                            <div class="cooldown-metric">

                                <div class="cooldown-metric-label">
                                    System Tempo
                                </div>

                                <div
                                    id="cooldown_tempo"
                                    class="cooldown-metric-value"
                                >
                                    Balanced
                                </div>

                            </div>

                        </div>

                       

                        <!-- ============================= -->
                        <!-- PROGRESS -->
                        <!-- ============================= -->

                        <div class="cooldown-progress-block">

                            <div class="cooldown-progress-top">

                                <span>
                                    WINDOW RESET
                                </span>

                                <span
                                    id="cooldown_progress_pct"
                                >
                                    0%
                                </span>

                            </div>

                            <div class="progress-track">

                                <div
                                    id="cooldown_progress_fill"
                                    class="progress-fill"
                                ></div>

                            </div>

                        </div>

                    </div>

                </div>

            </div>

        `;
    }

    // ========================================================
    // CACHE DOM
    // ========================================================

    cacheDom() {

        this.timeEl =
            this.container.querySelector(
                "#cooldown_time"
            );

        this.stateEl =
            this.container.querySelector(
                "#cooldown_state"
            );

        this.hintEl =
            this.container.querySelector(
                "#cooldown_hint"
            );

        this.execEl =
            this.container.querySelector(
                "#cooldown_exec_status"
            );

        this.protectionEl =
            this.container.querySelector(
                "#cooldown_protection"
            );

        this.tempoEl =
            this.container.querySelector(
                "#cooldown_tempo"
            );

        this.phaseEl =
            this.container.querySelector(
                "#cooldown_phase"
            );

        this.progressEl =
            this.container.querySelector(
                "#cooldown_progress_fill"
            );

        this.progressPctEl =
            this.container.querySelector(
                "#cooldown_progress_pct"
            );

        this.badgeEl =
            this.container.querySelector(
                "#cooldown_live_badge"
            );
        this.timelineScanEl =
            this.container.querySelector(
                "#timeline_scan"
            );

        this.timelineLockEl =
            this.container.querySelector(
                "#timeline_lock"
            );

        this.timelineResetEl =
            this.container.querySelector(
                "#timeline_reset"
            );

        this.timelineReadyEl =
            this.container.querySelector(
                "#timeline_ready"
            );
    }

    // ========================================================
    // UPDATE
    // ========================================================

    update() {

        const snapshot =
            this.store.getSnapshot();

        const remaining =
            Number(
                snapshot.cooldown_remaining || 0
            );

        this.lastRemaining =
            remaining;

        this.renderCooldown(
            remaining
        );
    }

    // ========================================================
    // RENDER COOLDOWN
    // ========================================================

    renderCooldown(remaining) {

        const active =
            remaining > 0;

        // ====================================================
        // TIME
        // ====================================================

        if (this.timeEl) {

            this.timeEl.textContent =
                active
                    ? formatTime(remaining)
                    : "00:00";
        }

        if (this.phaseEl) {

            if (!active) {

                this.phaseEl.textContent =
                    "READY";

            } else if (remaining > 120) {

                this.phaseEl.textContent =
                    "ENTRY LOCK";

            } else if (remaining > 60) {

                this.phaseEl.textContent =
                    "RESETTING";

            } else {

                this.phaseEl.textContent =
                    "PREPARING";
            }
        [
            this.timelineScanEl,
            this.timelineLockEl,
            this.timelineResetEl,
            this.timelineReadyEl
        ].forEach(el =>
            el?.classList.remove("active")
        );

        if (!active) {

            this.timelineScanEl?.classList.add("active");
            this.timelineLockEl?.classList.add("active");
            this.timelineResetEl?.classList.add("active");
            this.timelineReadyEl?.classList.add("active");

        }
        else if (remaining > 120) {

            this.timelineScanEl?.classList.add("active");
            this.timelineLockEl?.classList.add("active");

        }
        else if (remaining > 60) {

            this.timelineScanEl?.classList.add("active");
            this.timelineLockEl?.classList.add("active");
            this.timelineResetEl?.classList.add("active");

        }
        else {

            this.timelineScanEl?.classList.add("active");
            this.timelineLockEl?.classList.add("active");
            this.timelineResetEl?.classList.add("active");

        }    
        }

        // ====================================================
        // STATE
        // ====================================================

        if (this.stateEl) {

            this.stateEl.textContent =
                active
                    ? "COOLDOWN"
                    : "READY";

            this.stateEl.className =
                active
                    ? "cooldown-state-pill active"
                    : "cooldown-state-pill ready";
        }

        // ====================================================
        // HINT
        // ====================================================

        if (this.hintEl) {

            if (active) {

                if (remaining > 120) {

                    this.hintEl.textContent =
                        "Risk engine stabilizing market conditions";
                }

                else if (remaining > 60) {

                    this.hintEl.textContent =
                        "Execution lockout gradually easing";
                }

                else {

                    this.hintEl.textContent =
                        "System preparing next trade window";
                }

            } else {

                this.hintEl.textContent =
                    "Execution pipeline fully unlocked";
            }
        }

        // ====================================================
        // EXECUTION STATUS
        // ====================================================

        if (this.execEl) {

            this.execEl.textContent =
                active
                    ? "Trade Entry Blocked"
                    : "Ready For Entry";

            this.execEl.className =
                `cooldown-metric-value ${
                    active
                        ? "yellow"
                        : "green"
                }`;
        }

        // ====================================================
        // TEMPO
        // ====================================================

        if (this.tempoEl) {

            let tempo = "Balanced";

            if (active && remaining > 120) {

                tempo = "Aggressive Reset";
            }

            else if (active) {

                tempo = "Controlled Recovery";
            }

            this.tempoEl.textContent =
                tempo;
        }

        // ====================================================
        // BADGE
        // ====================================================

        if (this.badgeEl) {

            this.badgeEl.textContent =
                active
                    ? "LOCKED"
                    : "READY";

            this.badgeEl.className =
                active
                    ? "badge yellow"
                    : "badge green";
        }

        // ====================================================
        // PROGRESS
        // ====================================================

        const maxWindow = 300;

        const progress =
            active
                ? Math.min(
                    100,
                    (
                        (maxWindow - remaining)
                        /
                        maxWindow
                    ) * 100
                )
                : 100;

        if (this.progressEl) {

            this.progressEl.style.width =
                `${progress}%`;

            this.progressEl.style.background =
                active
                    ? "linear-gradient(90deg,#f59e0b,#facc15)"
                    : "linear-gradient(90deg,#22c55e,#4ade80)";
        }

        if (this.progressPctEl) {

            this.progressPctEl.textContent =
                `${Math.round(progress)}%`;
        }
    }

    // ========================================================
    // DESTROY
    // ========================================================

    destroy() {

        if (this.interval) {

            clearInterval(
                this.interval
            );
        }
    }
}

export default CooldownCard;