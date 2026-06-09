// frontend/js/components/header.js
// ============================================================
// INSTITUTIONAL HEADER (FIXED)
// ============================================================

export class Header {

    constructor(containerId, store, bus) {

        this.container =
            document.getElementById(containerId);

        this.store = store;
        this.bus = bus;

        this.lastPrice = null;

        if (!this.container) {

            console.error(
                '[Header] Container not found'
            );

            return;
        }

        this.render();

        this.cacheDom();

        this.bindStore();

        console.log('[HEADER] Rendered');
    }

    // =====================================================
    // RENDER
    // =====================================================

    render() {

        this.container.innerHTML = `

        <div class="topbar-left">

            <div class="brand">

                <div class="brand-logo">
                    ₿
                </div>

                <div>

                    <div class="brand-title">
                        BTC Trading Dashboard
                    </div>

                    <small>
                        Institutional Execution Engine
                    </small>

                </div>

            </div>

            <div
                id="engine_status"
                class="badge red"
            >
                STOPPED
            </div>

        </div>

        <div class="topbar-right">

            <div class="topbar-stats">

                <div class="topbar-stat">

                    <div class="topbar-stat-label">
                        Connection
                    </div>

                    <div
                        id="ws_status"
                        class="topbar-stat-value red"
                    >
                        Offline
                    </div>

                </div>

                <div class="topbar-stat">

                    <div class="topbar-stat-label">
                        BTC Price
                    </div>

                    <div
                        class="topbar-stat-value"
                    >

                        <span id="price_arrow">
                            →
                        </span>

                        <span id="price">
                            -
                        </span>

                    </div>

                </div>

                <div class="topbar-stat">

                    <div class="topbar-stat-label">
                        Equity
                    </div>

                    <div
                        id="equity"
                        class="topbar-stat-value"
                    >
                        -
                    </div>

                </div>

                <div class="topbar-stat">

                    <div class="topbar-stat-label">
                        Heartbeat
                    </div>

                    <div
                        id="heartbeat"
                        class="topbar-stat-value"
                    >
                        -
                    </div>

                </div>

                <div class="topbar-stat">

                    <div class="topbar-stat-label">
                        Uptime
                    </div>

                    <div
                        id="uptime"
                        class="topbar-stat-value"
                    >
                        -
                    </div>

                </div>

            </div>

        </div>

        `;
    }

    // =====================================================
    // CACHE DOM
    // =====================================================

    cacheDom() {

        this.engineStatusEl =
            document.getElementById(
                'engine_status'
            );

        this.wsStatusEl =
            document.getElementById(
                'ws_status'
            );

        this.uptimeEl =
            document.getElementById(
                'uptime'
            );

        this.heartbeatEl =
            document.getElementById(
                'heartbeat'
            );

        this.priceEl =
            document.getElementById(
                'price'
            );

        this.priceArrowEl =
            document.getElementById(
                'price_arrow'
            );

        this.equityEl =
            document.getElementById(
                'equity'
            );
    }

    // =====================================================
    // FORMAT DURATION
    // =====================================================

    formatDuration(seconds = 0) {

        const hrs =
            Math.floor(seconds / 3600);

        const mins =
            Math.floor(
                (seconds % 3600) / 60
            );

        const secs =
            Math.floor(seconds % 60);

        return `${hrs}h ${mins}m ${secs}s`;
    }

    // =====================================================
    // STORE BINDING
    // =====================================================

    bindStore() {

        this.store.onAll((state) => {

            try {

                // =====================================
                // ENGINE STATUS (FIXED)
                // =====================================

                const engineRunning =
                    state.engine_running ?? state.system?.pid > 0;

                const healthy =
                    !!state.healthy;

                this.engineStatusEl.textContent =
                    engineRunning
                        ? 'RUNNING'
                        : 'STOPPED';

                this.engineStatusEl.className =
                    engineRunning
                        ? 'badge green'
                        : 'badge red';

                // =====================================
                // WEBSOCKET STATUS
                // =====================================

                const connected =
                    !!state.ws_status;

                this.wsStatusEl.textContent =
                    connected
                        ? 'CONNECTED'
                        : 'OFFLINE';

                this.wsStatusEl.className =
                    connected
                        ? 'topbar-stat-value green'
                        : 'topbar-stat-value red';

                // =====================================
                // HEARTBEAT
                // =====================================

                const hb =
                    Number(
                        state.system?.heartbeat_age
                    );

                if (Number.isFinite(hb)) {

                    this.heartbeatEl.textContent =
                        `${hb.toFixed(1)}s`;

                    this.heartbeatEl.className =
                        hb <= 5
                            ? 'topbar-stat-value green'
                            : 'topbar-stat-value red';
                }

                else {

                    this.heartbeatEl.textContent =
                        '-';

                    this.heartbeatEl.className =
                        'topbar-stat-value red';
                }

                // =====================================
                // UPTIME
                // =====================================

                const uptime =
                    Number(
                        state.system?.uptime
                    );

                this.uptimeEl.textContent =
                    Number.isFinite(uptime)
                        ? this.formatDuration(
                            uptime
                        )
                        : '-';

                // =====================================
                // PRICE (FIXED)
                // =====================================

                const price =
                    Number(state.market?.price ?? state.price?.price);

                if (
                    Number.isFinite(price) &&
                    price > 0
                ) {

                    this.priceEl.textContent =
                        '$' +
                        price.toLocaleString(
                            undefined,
                            {
                                maximumFractionDigits: 2
                            }
                        );

                    // =============================
                    // PRICE DIRECTION
                    // =============================

                    if (
                        this.lastPrice !== null
                    ) {

                        this.priceArrowEl.classList.remove(
                            'green',
                            'red'
                        );

                        if (
                            price > this.lastPrice
                        ) {

                            this.priceArrowEl.textContent =
                                '↑';

                            this.priceArrowEl.classList.add(
                                'green'
                            );
                        }

                        else if (
                            price < this.lastPrice
                        ) {

                            this.priceArrowEl.textContent =
                                '↓';

                            this.priceArrowEl.classList.add(
                                'red'
                            );
                        }

                        else {

                            this.priceArrowEl.textContent =
                                '→';
                        }
                    }

                    this.lastPrice = price;
                }

                // =====================================
                // EQUITY
                // =====================================

                const equity =
                    Number(state.equity);

                if (
                    Number.isFinite(equity)
                ) {

                    this.equityEl.textContent =
                        '$' +
                        equity.toLocaleString(
                            undefined,
                            {
                                maximumFractionDigits: 2
                            }
                        );

                    this.equityEl.className =
                        healthy
                            ? 'topbar-stat-value green'
                            : 'topbar-stat-value red';
                }

            } catch (err) {

                console.error(
                    '[HEADER UPDATE ERROR]',
                    err
                );
            }
        });
    }
}

export default Header;