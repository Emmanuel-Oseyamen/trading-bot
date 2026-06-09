
// ============================================================
// frontend/js/components/decisions.js
// Institutional Decision Intelligence Matrix v4
// ============================================================

export class DecisionsCard {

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

        this.maxItems = 6;

        this.lastUpdate = 0;

        this.render();

        this.bindEvents();
    }

    // ========================================================
    // EVENTS
    // ========================================================

    bindEvents() {

        if (
            !this.store ||
            typeof this.store.onAll !== 'function'
        ) {

            console.error(
                '[DecisionsCard] Invalid store'
            );

            return;
        }

        this.store.onAll((state) => {

            try {

                this.update(state);

            } catch (err) {

                console.error(
                    '[DecisionsCard] Update Error',
                    err
                );
            }
        });
    }

    // ========================================================
    // RENDER
    // ========================================================

    render() {

        if (!this.container) return;

        this.container.innerHTML = `

            <div class="terminal-decisions">

                <!-- HERO STRIP -->
                <div class="decision-hero-strip">

                    <div id="hero_regime" class="hero-chip">NEUTRAL</div>

                    <div id="hero_readiness" class="hero-chip">0%</div>

                    <div id="hero_signal" class="hero-chip">WAIT</div>
 
                    <div id="hero_risk" class="hero-chip">STABLE</div>

                </div>

                <!-- TILE GRID -->
                <div id="decisions_grid" class="decision-tile-grid"></div>

                <!-- FOOTER SIGNAL -->
                <div class="decision-terminal-footer">

                    <span class="terminal-label">FLOW</span>

                    <span id="terminal_signal_text">
                        Awaiting structural alignment
                    </span>

                </div>

            </div>
        `;

        this.gridEl =
            document.getElementById('decisions_grid');

        this.heroRegimeEl =
            document.getElementById('hero_regime');

        this.heroReadinessEl =
            document.getElementById('hero_readiness');

        this.heroSignalEl =
            document.getElementById('hero_signal');

        this.heroRiskEl =
            document.getElementById('hero_risk');

        this.footerTextEl =
            document.getElementById('terminal_signal_text');
    }

    // ========================================================
    // UPDATE
    // ========================================================

    update(state = {}) {

        if (!this.gridEl) {
            return;
        }

        const strategy =
            state.strategy || {};

        const risk =
            state.risk || {};

        // ====================================================
        // SCORE
        // ====================================================

        let score = 0;

        if (strategy.sweep)
            score += 25;

        if (strategy.displacement)
            score += 25;

        if (strategy.volatility_ok)
            score += 25;

        if (!strategy.chop)
            score += 25;

        score =
            Math.min(score, 100);

        // ====================================================
        // HERO
        // ====================================================

        this.heroReadinessEl.textContent =
            `${score}%`;

        const regime =
            strategy.regime || 'NEUTRAL';

        this.heroRegimeEl.textContent =
            regime;

        this.heroRegimeEl.className =
            `decision-hero-value ${
                regime === 'TREND'
                    ? 'green'
                    : regime === 'RANGE'
                        ? 'yellow'
                        : 'red'
            }`;

        const signal =
            strategy.signal_side || 'WAIT';

        this.heroSignalEl.textContent =
            signal;

        this.heroSignalEl.className =
            `decision-hero-value ${
                signal === 'LONG'
                    ? 'green'
                    : signal === 'SHORT'
                        ? 'red'
                        : 'yellow'
            }`;

        const drawdown =
            Number(
                risk.drawdown || 0
            ) * 100;

        let riskText =
            'STABLE';

        let riskClass =
            'green';

        if (drawdown >= 6) {

            riskText =
                'ELEVATED';

            riskClass =
                'yellow';
        }

        if (drawdown >= 10) {

            riskText =
                'CRITICAL';

            riskClass =
                'red';
        }

        this.heroRiskEl.textContent =
            riskText;

        this.heroRiskEl.className =
            `decision-hero-value ${riskClass}`;

        // ====================================================
        // DECISION ITEMS
        // ====================================================

        const decisions = [

            {
                title: 'Liquidity Sweep',
                value:
                    strategy.sweep
                        ? 'CONFIRMED'
                        : 'MISSING',
                confidence:
                    strategy.sweep
                        ? 91
                        : 22,
                reason:
                    strategy.sweep
                        ? 'Liquidity captured successfully'
                        : 'No liquidity event detected',
                status:
                    strategy.sweep
                        ? 'green'
                        : 'red'
            },

            {
                title: 'Displacement',
                value:
                    strategy.displacement
                        ? 'VALID'
                        : 'WEAK',
                confidence:
                    strategy.displacement
                        ? 88
                        : 35,
                reason:
                    strategy.displacement
                        ? 'Momentum expansion confirmed'
                        : 'Insufficient impulsive structure',
                status:
                    strategy.displacement
                        ? 'green'
                        : 'yellow'
            },

            {
                title: 'Volatility',
                value:
                    `${Number(
                        strategy.volatility || 0
                    ).toFixed(2)} ATR`,
                confidence:
                    strategy.volatility_ok
                        ? 79
                        : 41,
                reason:
                    strategy.volatility_ok
                        ? 'Volatility inside model range'
                        : 'Volatility conditions weak',
                status:
                    strategy.volatility_ok
                        ? 'green'
                        : 'yellow'
            },

            {
                title: 'Trend Strength',
                value:
                    `${Number(
                        strategy.adx || 0
                    ).toFixed(1)} ADX`,
                confidence:
                    Number(strategy.adx || 0),
                reason:
                    Number(strategy.adx || 0) >= 25
                        ? 'Strong directional pressure'
                        : 'Weak trend environment',
                status:
                    Number(strategy.adx || 0) >= 25
                        ? 'green'
                        : 'red'
            },

            {
                title: 'Execution Filter',
                value:
                    strategy.chop
                        ? 'BLOCKED'
                        : 'CLEAR',
                confidence:
                    strategy.chop
                        ? 30
                        : 84,
                reason:
                    strategy.chop
                        ? 'Choppy conditions detected'
                        : 'Clean execution conditions',
                status:
                    strategy.chop
                        ? 'red'
                        : 'green'
            },

            {
                title: 'Risk Engine',
                value:
                    risk.enabled
                        ? 'ACTIVE'
                        : 'OFFLINE',
                confidence:
                    risk.enabled
                        ? 93
                        : 10,
                reason:
                    `Drawdown ${drawdown.toFixed(2)}%`,
                status:
                    risk.enabled
                        ? 'green'
                        : 'red'
            }

        ];

        // ====================================================
        // RENDER GRID
        // ====================================================

        this.gridEl.innerHTML = '';

        decisions.forEach(item => {

            const div = document.createElement('div');

            div.className = `decision-tile ${item.status}`;

            div.innerHTML = `

                <div class="tile-top">

                    <span class="tile-title">${item.title}</span>

                    <span class="tile-status ${item.status}">
                        ${item.value}
                    </span>

                </div>

                <div class="tile-bar">
                    <div style="width:${item.confidence}%"></div>
                </div>

                <div class="tile-reason">
                    ${item.reason}
                </div>
            `;

            this.gridEl.appendChild(div);
        });
    }
}

export default DecisionsCard;

