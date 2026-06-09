// ============================================================
// frontend/js/components/trade.js
// Institutional Active Trade Card v4
// Execution Lifecycle Intelligence Console
// ============================================================

export class TradeCard {

    constructor(containerId, store, bus) {

        this.container = document.getElementById(containerId);
        this.store = store;
        this.bus = bus;

        this.lastUpdate = 0;
        this.heartbeatInterval = null;

        // lifecycle cache (NEW)
        this.lifecycleState = {
            entry: false,
            risk: false,
            breakeven: false,
            scaleout: false,
            runner: false
        };

        if (!this.container) {
            console.error('[TradeCard] Container not found');
            return;
        }

        if (!this.store || typeof this.store.onAll !== 'function') {
            console.error('[TradeCard] Invalid store instance');
            return;
        }

        this.render();
        this.cacheDom();
        this.bindStore();
        this.startHeartbeat();

        console.log('[TradeCard] Institutional Engine v4 Initialized');
    }

    // ========================================================
    // RENDER
    // ========================================================

    render() {

        this.container.innerHTML = `
            <div class="card trade-card institutional-trade-v4">

                <div class="card-header">

                    <div class="card-title-group">

                        <div class="card-title">
                            <span class="status-dot green pulse"></span>
                            Active Execution
                        </div>

                        <div class="card-subtitle">
                            Live institutional trade lifecycle engine
                        </div>

                    </div>

                    <div id="trade_badge" class="badge yellow">
                        STANDBY
                    </div>

                </div>

                <!-- HERO -->
                <div class="trade-console-hero">

                    <div id="live_pnl" class="trade-hero-pnl">$0.00</div>
                    <div id="trade_r" class="trade-hero-r">0.00R</div>
                    <div id="execution_state" class="trade-state-pill">WAITING</div>

                </div>

                <!-- QUALITY -->
                <div class="execution-quality">

                    <div id="confidence_value" class="execution-quality-score">0%</div>

                    <div class="trade-progress">
                        <div id="confidence_fill" class="trade-progress-fill"></div>
                    </div>

                    <div id="execution_commentary" class="execution-commentary">
                        Awaiting institutional setup
                    </div>

                </div>

                <!-- LEVELS -->
                <div class="trade-level-grid">

                    <div class="trade-level"><span>ENTRY</span><strong id="entry_price">--</strong></div>
                    <div class="trade-level"><span>STOP</span><strong id="sl_price" class="red">--</strong></div>
                    <div class="trade-level"><span>TARGET</span><strong id="tp_price" class="green">--</strong></div>

                </div>

                <!-- STATS -->
                <div class="trade-stat-grid">

                    <div class="trade-stat"><span>SIZE</span><strong id="position_size">--</strong></div>
                    <div class="trade-stat"><span>EXPOSURE</span><strong id="trade_exposure">--</strong></div>
                    <div class="trade-stat"><span>RISK</span><strong id="risk_distance">--</strong></div>

                </div>

                <!-- LIFECYCLE (UPGRADED LOGIC ENGINE) -->
                <div class="trade-lifecycle-v2">

                    <div class="lifecycle-stage" id="stage_entry">
                        <div class="dot"></div>
                        <div class="label">ENTRY</div>
                        <div class="sub">Position opened</div>
                    </div>

                    <div class="lifecycle-bar"></div>

                    <div class="lifecycle-stage" id="stage_risk">
                        <div class="dot"></div>
                        <div class="label">RISK ACTIVE</div>
                        <div class="sub">SL controlling downside</div>
                    </div>

                    <div class="lifecycle-bar"></div>

                    <div class="lifecycle-stage" id="stage_breakeven">
                        <div class="dot"></div>
                        <div class="label">BREAKEVEN</div>
                        <div class="sub">Risk neutralized</div>
                    </div>

                    <div class="lifecycle-bar"></div>

                    <div class="lifecycle-stage" id="stage_scaleout">
                        <div class="dot"></div>
                        <div class="label">SCALE OUT</div>
                        <div class="sub">Partial profits taken</div>
                    </div>

                    <div class="lifecycle-bar"></div>

                    <div class="lifecycle-stage" id="stage_runner">
                        <div class="dot"></div>
                        <div class="label">RUNNER</div>
                        <div class="sub">Trend extension mode</div>
                    </div>

                </div>

                <div class="trade-footer">
                    <span>Duration</span>
                    <strong id="trade_duration">--:--</strong>
                </div>

            </div>
        `;
    }

    // ========================================================
    // CACHE
    // ========================================================

    cacheDom() {

        const ids = [
            'trade_badge',
            'live_pnl',
            'trade_r',
            'execution_state',
            'confidence_value',
            'confidence_fill',
            'execution_commentary',
            'entry_price',
            'sl_price',
            'tp_price',
            'position_size',
            'trade_exposure',
            'risk_distance',
            'trade_duration',
            'stage_entry',
            'stage_risk',
            'stage_breakeven',
            'stage_scaleout',
            'stage_runner'
        ];

        ids.forEach(id => {
            this[id + 'El'] = document.getElementById(id);
        });
    }

    // ========================================================
    // STORE
    // ========================================================

    bindStore() {

        this.store.onAll((state) => {
            try {
                this.update(state);
            } catch (e) {
                console.error('[TradeCard] Update error', e);
            }
        });

        this.bus?.on('trade:update', (trade) => {
            this.update({ open_trade: trade });
        });

        this.bus?.on('trade:closed', () => this.reset());
    }

    // ========================================================
    // UPDATE
    // ========================================================

    update(state = {}) {

        const trade = state.open_trade || {};
        const strategy = state.strategy || {};
        const risk = state.risk || {};

        if (!trade.active) {
            this.reset();
            return;
        }

        const upnl = Number(trade.unrealized || 0);
        const r = Number(trade.r_multiple || 0);
        const entry = Number(trade.entry || 0);
        const sl = Number(trade.sl || 0);
        const tp = Number(trade.tp || 0);
        const size = Number(trade.size || 0);
        const exposure = Number(risk.open_exposure || 0);
        const adx = Number(strategy.adx || 0);
        const side = String(trade.side || '').toUpperCase();

        // ====================================================
        // CONFIDENCE ENGINE (unchanged but stable)
        // ====================================================

        let confidence = 58;
        if (strategy.sweep) confidence += 10;
        if (strategy.displacement) confidence += 10;
        if (strategy.volatility_ok) confidence += 8;
        if (adx >= 25) confidence += 8;
        if (r > 0) confidence += 5;
        if (r > 1) confidence += 5;
        if (upnl > 0) confidence += 4;
        confidence = Math.min(confidence, 99);

        // ====================================================
        // UI UPDATES (OPTIMIZED GROUPED WRITES)
        // ====================================================

        this.trade_badgeEl.textContent = side;
        this.trade_badgeEl.className =
            side === 'LONG' ? 'badge green' : 'badge red';

        this.live_pnlEl.textContent =
            `${upnl >= 0 ? '+' : ''}$${upnl.toFixed(2)}`;
        this.live_pnlEl.className =
            upnl >= 0 ? 'trade-hero-pnl green' : 'trade-hero-pnl red';

        this.trade_rEl.textContent = `${r.toFixed(2)}R`;
        this.trade_rEl.className =
            upnl >= 0 ? 'trade-hero-r green' : 'trade-hero-r red';

        // ====================================================
        // STATE ENGINE
        // ====================================================

        let stateText = 'BUILDING';
        let stateClass = 'yellow';

        if (r >= 2) { stateText = 'RUNNER'; stateClass = 'green'; }
        else if (r >= 1) { stateText = 'PROTECTED'; stateClass = 'green'; }
        else if (upnl > 0) { stateText = 'IN PROFIT'; stateClass = 'yellow'; }

        this.execution_stateEl.textContent = stateText;
        this.execution_stateEl.className = `trade-state-pill ${stateClass}`;

        // confidence
        this.confidence_valueEl.textContent = `${confidence}%`;
        this.confidence_fillEl.style.width = `${confidence}%`;

        this.execution_commentaryEl.textContent =
            confidence >= 85
                ? 'High-quality institutional execution environment detected'
                : confidence >= 65
                    ? 'Trade structure remains healthy with acceptable volatility'
                    : 'Execution quality moderate. Monitoring for confirmation';

        // levels
        this.entry_priceEl.textContent = entry.toFixed(2);
        this.sl_priceEl.textContent = sl.toFixed(2);
        this.tp_priceEl.textContent = tp.toFixed(2);

        this.position_sizeEl.textContent = size ? size.toFixed(3) : '--';
        this.trade_exposureEl.textContent = `${(exposure * 100).toFixed(1)}%`;
        this.risk_distanceEl.textContent = Math.abs(entry - sl).toFixed(2);

        // ====================================================
        // LIFECYCLE ENGINE (REAL UPGRADE)
        // ====================================================

        this.updateLifecycle(r, upnl);
    }

    // ========================================================
    // LIFECYCLE ENGINE (UPGRADED)
    // ========================================================

    updateLifecycle(r, upnl) {

        const stages = {
            entry: true,
            risk: r >= 0,
            breakeven: r >= 1 || upnl > 0,
            scaleout: r >= 2,
            runner: r >= 3
        };

        for (const key in stages) {
            const el = this[`stage_${key}El`];
            if (!el) continue;

            el.classList.toggle('active', stages[key]);
        }
    }

    // ========================================================
    // HEARTBEAT
    // ========================================================

    startHeartbeat() {

        setInterval(() => {

            if (this.trade_durationEl) {

                this.trade_durationEl.textContent =
                    new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                    });
            }

        }, 1000);
    }

    // ========================================================
    // RESET
    // ========================================================

    reset() {

        this.trade_badgeEl.textContent = 'STANDBY';
        this.trade_badgeEl.className = 'badge yellow';

        this.live_pnlEl.textContent = '$0.00';
        this.trade_rEl.textContent = '0.00R';

        this.execution_stateEl.textContent = 'WAITING';
        this.execution_stateEl.className = 'trade-state-pill yellow';

        this.execution_commentaryEl.textContent =
            'Scanning market structure and liquidity zones';

        [
            this.entry_priceEl,
            this.sl_priceEl,
            this.tp_priceEl,
            this.position_sizeEl,
            this.trade_exposureEl,
            this.risk_distanceEl
        ].forEach(el => el && (el.textContent = '--'));
    }

    // ========================================================
    // DESTROY
    // ========================================================

    destroy() {
        clearInterval(this.heartbeatInterval);
    }
}

export default TradeCard;