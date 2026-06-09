// ============================================================
// frontend/js/components/strategy.js
// Institutional Market Console v2 (Refined Production Build)
// ============================================================

export class StrategyCard {

    constructor(containerId, store, bus) {

        this.container = document.getElementById(containerId);
        this.store = store;
        this.bus = bus;

        this.lastUpdateTs = 0;
        this.heartbeatInterval = null;
        this.unsubscribeStore = null;

        this.currentState = {};

        if (!this.container) {
            console.error('[StrategyConsole] Missing container');
            return;
        }

        if (!this.store || typeof this.store.onAll !== 'function') {
            console.error('[StrategyConsole] Invalid store');
            return;
        }

        this.render();
        this.cache();
        this.bind();
        this.heartbeat();

        console.log('[StrategyConsole] v2 Initialized');
    }

    // ========================================================
    // RENDER
    // ========================================================

    render() {

        this.container.innerHTML = `
        <div class="card strategy-console v2">

            <!-- HEADER -->
            <div class="console-header">

                <div>
                    <div class="console-title">
                        MARKET CONSOLE
                    </div>
                    <div class="console-subtitle">
                        Institutional market structure engine
                    </div>
                </div>

                <div id="console_status" class="console-badge green">
                    LIVE
                </div>

            </div>

            <!-- ENGINE HEALTH -->
            <div class="console-section">

                <div class="section-title">ENGINE HEALTH</div>

                <div class="health-grid">

                    <div class="health-item">
                        <div class="label">Heartbeat</div>
                        <div id="hb_status" class="value green">SYNC</div>
                    </div>

                    <div class="health-item">
                        <div class="label">Feed Age</div>
                        <div id="feed_age" class="value">0s</div>
                    </div>

                    <div class="health-item">
                        <div class="label">Latency</div>
                        <div id="latency_state" class="value green">OPTIMAL</div>
                    </div>

                </div>
            </div>

            <!-- MARKET PHYSICS -->
            <div class="console-section">

                <div class="section-title">MARKET PHYSICS</div>

                <div class="physics-grid">

                    <div class="physics-item">
                        <div class="label">Regime</div>
                        <div id="regime_pressure" class="value">--</div>
                    </div>

                    <div class="physics-item">
                        <div class="label">Volatility</div>
                        <div id="vol_state" class="value">--</div>
                    </div>

                    <div class="physics-item">
                        <div class="label">Trend Force</div>
                        <div id="trend_force" class="value">--</div>
                    </div>

                    <div class="physics-item">
                        <div class="label">Structure Heat</div>
                        <div id="structure_heat" class="value">--</div>
                    </div>

                </div>

            </div>

            <!-- EXECUTION GATE -->
            <div class="console-section">

                <div class="section-title">EXECUTION GATE</div>

                <div class="gate-box">

                    <div id="exec_state" class="exec-state yellow">
                        WAIT
                    </div>

                    <div id="exec_reason" class="exec-reason">
                        Awaiting institutional alignment
                    </div>

                    <div class="gate-meter">

                        <div id="exec_fill" class="gate-fill"></div>

                    </div>

                </div>

            </div>

        </div>`;
    }

    // ========================================================
    // CACHE
    // ========================================================

    cache() {

        const ids = [
            'console_status',
            'hb_status',
            'feed_age',
            'latency_state',
            'regime_pressure',
            'vol_state',
            'trend_force',
            'structure_heat',
            'exec_state',
            'exec_reason',
            'exec_fill'
        ];

        ids.forEach(id => {
            this[id + 'El'] = document.getElementById(id);
        });
    }

    // ========================================================
    // BIND
    // ========================================================

    bind() {

        this.unsubscribeStore = this.store.onAll((state) => {
            this.lastUpdateTs = Date.now();
            this.update(state);
        });
    }

    // ========================================================
    // HEARTBEAT
    // ========================================================

    heartbeat() {

        this.heartbeatInterval = setInterval(() => {

            const age = Date.now() - this.lastUpdateTs;
            const stale = age > 8000;

            if (this.console_statusEl) {
                this.console_statusEl.textContent = stale ? 'STALE' : 'LIVE';
                this.console_statusEl.className = stale ? 'console-badge red' : 'console-badge green';
            }

            if (this.hb_statusEl) {
                this.hb_statusEl.textContent = stale ? 'DESYNC' : 'SYNC';
                this.hb_statusEl.className = stale ? 'value red' : 'value green';
            }

        }, 1000);
    }

    // ========================================================
    // UPDATE
    // ========================================================

    update(state = {}) {

        const s = state.strategy || {};

        // ====================================================
        // SCORE ENGINE
        // ====================================================

        const score =
            (s.sweep ? 25 : 0) +
            (s.displacement ? 25 : 0) +
            (s.volatility_ok ? 25 : 0) +
            (s.adx > 25 ? 25 : 0);

        const scoreClamped = Math.min(score, 100);

        // ====================================================
        // ENGINE HEALTH
        // ====================================================

        if (this.feed_ageEl) {
            this.feed_ageEl.textContent =
                `${Math.floor((Date.now() - this.lastUpdateTs) / 1000)}s`;
        }

        // ====================================================
        // MARKET PHYSICS
        // ====================================================

        if (this.regime_pressureEl) {
            this.regime_pressureEl.textContent = s.regime || 'NEUTRAL';
        }

        if (this.vol_stateEl) {
            this.vol_stateEl.textContent =
                s.volatility_ok ? 'EXPANDING' : 'CONTRACTED';
        }

        if (this.trend_forceEl) {
            this.trend_forceEl.textContent =
                s.adx > 25 ? 'STRONG' : 'WEAK';
        }

        if (this.structure_heatEl) {

            const heat =
                (s.sweep ? 1 : 0) +
                (s.displacement ? 1 : 0);

            this.structure_heatEl.textContent =
                heat === 2 ? 'HIGH' :
                heat === 1 ? 'MED' : 'LOW';
        }

        // ====================================================
        // EXECUTION GATE (UPGRADED)
        // ====================================================

        let stateText = 'WAIT';
        let cls = 'yellow';

        if (scoreClamped >= 75) {
            stateText = 'EXECUTE';
            cls = 'green';
        } else if (scoreClamped >= 50) {
            stateText = 'ARMED';
            cls = 'yellow';
        } else {
            stateText = 'BLOCKED';
            cls = 'red';
        }

        if (this.exec_stateEl) {
            this.exec_stateEl.textContent = stateText;
            this.exec_stateEl.className = `exec-state ${cls}`;
        }

        if (this.exec_reasonEl) {
            this.exec_reasonEl.textContent =
                `Confluence score: ${scoreClamped}% | Market alignment filtered`;
        }

        // ====================================================
        // GATE VISUAL FILL (NEW PREMIUM LAYER)
        // ====================================================

        if (this.exec_fillEl) {
            this.exec_fillEl.style.width = `${scoreClamped}%`;
        }
    }

    // ========================================================
    // DESTROY
    // ========================================================

    destroy() {

        clearInterval(this.heartbeatInterval);

        if (this.unsubscribeStore) {
            this.unsubscribeStore();
        }
    }
}

export default StrategyCard;