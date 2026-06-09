// ============================================================
// js/app.js
// INSTITUTIONAL-GRADE DASHBOARD BOOTSTRAPPER
// Container-native chart architecture
// ============================================================

// ============================================================
// CORE
// ============================================================

import { SocketManager } from './core/socket.js';
import store from './core/state.js';
import { EventBus } from './core/event_bus.js';

// ============================================================
// COMPONENTS
// ============================================================

import { Header } from './components/header.js';
import { KPI } from './components/kpi.js';

import StrategyCard from './components/strategy.js';
import TradeCard from './components/trade.js';

import { RiskCard } from './components/risk.js';
import { LogsCard } from './components/logs.js';
import { CooldownCard } from './components/cooldown.js';
import { PerformanceCard } from './components/performance.js';

import { DecisionsCard } from './components/decisions.js';

// ============================================================
// CHARTS
// ============================================================

import EquityChart from './charts/equity_chart.js';
import { ExposureChart } from './charts/exposure_chart.js';
import { PriceChart } from './charts/price_chart.js';

// ============================================================
// BOOT VISUAL
// ============================================================

document.body.classList.add('booting');

// ============================================================
// GLOBAL RUNTIME
// ============================================================


const bus = new EventBus();

const socket = new SocketManager(
    store,
    bus
);

// ============================================================
// REGISTRIES
// ============================================================

const COMPONENTS = [];

const CHARTS = [];

// ============================================================
// SAFE EXECUTION
// ============================================================

function safe(label, fn) {

    try {

        return fn();

    } catch (err) {

        console.error(
            `[${label}]`,
            err
        );

        return null;
    }
}

// ============================================================
// DOM CHECK
// ============================================================

function hasElement(id) {

    const el =
        document.getElementById(id);

    if (!el) {

        console.warn(
            `[MISSING DOM] #${id}`
        );

        return false;
    }

    return true;
}

// ============================================================
// COMPONENT FACTORY
// ============================================================

function registerComponent(
    name,
    containerId,
    factory
) {

    if (!hasElement(containerId)) {

        console.warn(
            `[COMPONENT SKIPPED] ${name}`
        );

        return null;
    }

    const instance =
        safe(
            `COMPONENT:${name}`,
            factory
        );

    if (instance) {

        COMPONENTS.push({
            name,
            instance
        });
    }

    return instance;
}

// ============================================================
// CHART FACTORY
// CONTAINER-BASED
// ============================================================

function registerChart(
    name,
    containerId,
    factory
) {

    // ========================================================
    // CONTAINER CHECK
    // ========================================================

    if (!hasElement(containerId)) {

        console.warn(
            `[CHART SKIPPED] ${name}`
        );

        return null;
    }

    // ========================================================
    // CHART.JS CHECK
    // ========================================================

    // No global dependency check anymore
    // Charts manage their own rendering engine internally

    // ========================================================
    // FACTORY
    // ========================================================

    const chart =
        safe(
            `CHART:${name}`,
            factory
        );

    if (chart) {

        CHARTS.push({
            name,
            chart
        });

        console.log(
            `[CHART REGISTERED] ${name}`
        );
    }

    return chart;
}

// ============================================================
// LOADING OVERLAY
// ============================================================

function setLoading(loading) {

    const overlay =
        document.getElementById(
            'loading-overlay'
        );

    if (!overlay) {
        return;
    }

    overlay.classList.toggle(
        'hidden',
        !loading
    );
}

// ============================================================
// CONNECTION OVERLAY
// ============================================================

function bindConnectionOverlay() {

    const overlay =
        document.getElementById(
            'connection-overlay'
        );

    if (!overlay) {
        return;
    }

    bus.on(
        'socket:connected',
        () => {

            overlay.classList.add(
                'hidden'
            );
        }
    );

    bus.on(
        'socket:disconnected',
        () => {

            overlay.classList.remove(
                'hidden'
            );
        }
    );
}

// ============================================================
// COMPONENT REGISTRATION
// ============================================================

registerComponent(
    'Header',
    'header-container',
    () => new Header(
        'header-container',
        store,
        bus
    )
);

registerComponent(
    'KPI',
    'kpi-bar',
    () => new KPI(
        'kpi-bar',
        store,
        bus
    )
);

registerComponent(
    'StrategyCard',
    'strategy-card',
    () => new StrategyCard(
        'strategy-card',
        store,
        bus
    )
);

registerComponent(
    'TradeCard',
    'trade-card',
    () => new TradeCard(
        'trade-card',
        store,
        bus
    )
);

registerComponent(
    'RiskCard',
    'risk-card',
    () => new RiskCard(
        'risk-card',
        store,
        bus
    )
);

registerComponent(
    'LogsCard',
    'logs-card',
    () => new LogsCard(
        'logs-card',
        store,
        bus
    )
);

registerComponent(
    'CooldownCard',
    'cooldown-card',
    () => new CooldownCard(
        'cooldown-card',
        store,
        bus
    )
);

registerComponent(
    'PerformanceCard',
    'performance-card',
    () => new PerformanceCard(
        'performance-card',
        store,
        bus
    )
);


registerComponent(
    'DecisionsCard',
    'decision-card',
    () => new DecisionsCard(
        'decision-card',
        store,
        bus
    )
);

// ============================================================
// CHART REGISTRATION
// NEW CONTAINER-BASED SYSTEM
// ============================================================

registerChart(
    'EquityChart',
    'equity-card',
    () => new EquityChart(
        'equity-card'
    )
);

registerChart(
    'ExposureChart',
    'exposure-card',
    () => new ExposureChart(
        'exposure-card'
    )
);

registerChart(
    'PriceChart',
    'price-card',
    () => new PriceChart(
        'price-card'
    )
);

// ============================================================
// FIRST SNAPSHOT TRACKER
// ============================================================

let firstSnapshotReceived =
    false;

// ============================================================
// DASHBOARD INIT
// ============================================================

async function initDashboard() {

    console.log(
        '[DASHBOARD] Initializing'
    );

    setLoading(true);

    bindConnectionOverlay();

    // ========================================================
    // FIRST SNAPSHOT
    // ========================================================

    bus.on(
        'state:update',
        () => {

            if (
                firstSnapshotReceived
            ) {
                return;
            }

            firstSnapshotReceived =
                true;

            setLoading(false);

            document.body.classList.remove(
                'booting'
            );

            document.body.classList.add(
                'ready'
            );

            console.log(
                '[DASHBOARD] First snapshot received'
            );
        }
    );

    // ========================================================
    // SOCKET CONNECT
    // ========================================================

    try {

        await socket.connect();

        console.log(
            '[SOCKET] Connected'
        );

    } catch (err) {

        console.error(
            '[SOCKET CONNECT FAILED]',
            err
        );
    }

    // ========================================================
    // GLOBAL HEARTBEAT LOOP
    // ========================================================

    setInterval(() => {

        safe(
            'DashboardRefresh',
            () => {

                bus.emit(
                    'dashboard:refresh',
                    store.getSnapshot()
                );
            }
        );

    }, 1000);

    console.log(
        '[DASHBOARD] Ready'
    );
}

// ============================================================
// GLOBAL ERROR HANDLERS
// ============================================================

window.addEventListener(
    'error',
    (event) => {

        console.error(
            '[GLOBAL ERROR]',
            event.error ||
            event.message
        );
    }
);

window.addEventListener(
    'unhandledrejection',
    (event) => {

        console.error(
            '[PROMISE ERROR]',
            event.reason
        );
    }
);

// ============================================================
// CLEAN SHUTDOWN
// ============================================================

window.addEventListener(
    'beforeunload',
    () => {

        try {

            socket.disconnect();

        } catch (err) {

            console.error(
                '[SHUTDOWN ERROR]',
                err
            );
        }
    }
);

// ============================================================
// START
// ============================================================

window.addEventListener(
    'DOMContentLoaded',
    () => {

        initDashboard();
    }
);

// ============================================================
// EXPORTS
// ============================================================

export {
    store,
    bus,
    socket,
    COMPONENTS,
    CHARTS
};