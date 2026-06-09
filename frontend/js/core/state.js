// ============================================================
// frontend/js/core/state.js
// Institutional-Grade Reactive State Engine
// Immutable + Diff-Aware + Deep Reactive Store
// ============================================================

import EventBus from './event_bus.js';

// ============================================================
// DEFAULT STATE
// ============================================================

export const DEFAULT_STATE = Object.freeze({

    // ========================================================
    // SYSTEM
    // ========================================================

    system: {
        uptime: 0,
        heartbeat_age: 0
    },

    ws_status: false,

    healthy: true,

    // ========================================================
    // ACCOUNT
    // ========================================================

    balance: 0,
    equity: 0,
    initial_balance: 0,

    // ========================================================
    // PRICE
    // ========================================================

    price: {
        price: 0,
        symbol: 'BTCUSDT'
    },

    // ========================================================
    // STRATEGY
    // ========================================================

    strategy: {

        regime: 'NEUTRAL',

        adx: 0,

        volatility: 0,

        sweep: false,

        displacement: false,

        chop: false,

        volatility_ok: false,

        signal_side: null,

        signal_tier: null
    },

    // ========================================================
    // RISK
    // ========================================================

    risk: {

        drawdown: 0,

        loss_streak: 0,

        enabled: true,

        open_exposure: 0,

        max_exposure: 1
    },

    // ========================================================
    // OPEN TRADE
    // ========================================================

    open_trade: {

        active: false,

        side: null,

        entry: 0,

        sl: 0,

        tp: 0,

        unrealized: 0,

        r_multiple: 0
    },

    // ========================================================
    // PERFORMANCE
    // ========================================================

    performance: {},

    // ========================================================
    // TELEMETRY
    // ========================================================

    commentary: [],

    decisions: [],

    equity_curve: []
});

// ============================================================
// HELPERS
// ============================================================

function isObject(value) {

    return (
        value &&
        typeof value === 'object' &&
        !Array.isArray(value)
    );
}

function deepClone(obj) {

    try {

        return structuredClone(obj);

    } catch {

        return JSON.parse(
            JSON.stringify(obj)
        );
    }
}

function deepMerge(target, source) {

    if (!isObject(target)) {
        return deepClone(source);
    }

    const output = {
        ...target
    };

    Object.keys(source || {}).forEach((key) => {

        const sourceValue =
            source[key];

        const targetValue =
            target[key];

        if (
            isObject(sourceValue) &&
            isObject(targetValue)
        ) {

            output[key] = deepMerge(
                targetValue,
                sourceValue
            );

        } else {

            output[key] =
                deepClone(sourceValue);
        }
    });

    return output;
}

function shallowEqual(a, b) {

    return JSON.stringify(a) ===
           JSON.stringify(b);
}

// ============================================================
// STATE STORE
// ============================================================

export class StateStore {

    constructor(initialState = {}) {

        this.bus = new EventBus();

        this.state = deepMerge(
            DEFAULT_STATE,
            initialState
        );

        this.previousState =
            deepClone(this.state);

        // ====================================================
        // PERFORMANCE
        // ====================================================

        this.metrics = {

            updates: 0,

            emissions: 0,

            lastUpdate: 0
        };

        // ====================================================
        // SELECTORS
        // ====================================================

        this.selectors = new Map();
    }

    // ========================================================
    // GETTERS
    // ========================================================

    get(key) {

        return this.state[key];
    }

    getState() {

        return this.state;
    }

    getSnapshot() {

        return deepClone(this.state);
    }

    getMetrics() {

        return {
            ...this.metrics
        };
    }

    // ========================================================
    // INTERNAL UPDATE ENGINE
    // ========================================================

    _commit(nextState) {

        const changedKeys = [];

        Object.keys(nextState).forEach((key) => {

            if (
                !shallowEqual(
                    this.state[key],
                    nextState[key]
                )
            ) {

                changedKeys.push(key);
            }
        });

        // ====================================================
        // SKIP EMPTY UPDATE
        // ====================================================

        if (!changedKeys.length) {
            return false;
        }

        // ====================================================
        // CACHE PREVIOUS
        // ====================================================

        this.previousState =
            this.state;

        // ====================================================
        // COMMIT
        // ====================================================

        this.state = nextState;

        this.metrics.updates++;

        this.metrics.lastUpdate =
            Date.now();

        // ====================================================
        // EMIT CHANGED KEYS ONLY
        // ====================================================

        changedKeys.forEach((key) => {

            this.metrics.emissions++;

            this.bus.emit(
                `state:${key}`,
                this.state[key]
            );
        });

        // ====================================================
        // GLOBAL EVENT
        // ====================================================

        this.bus.emit(
            'state:all',
            this.state
        );

        // ====================================================
        // DIFF EVENT
        // ====================================================

        this.bus.emit(
            'state:changed',
            changedKeys
        );

        // ====================================================
        // SELECTOR CHECKS
        // ====================================================

        this._runSelectors();

        return true;
    }

    // ========================================================
    // SET SINGLE VALUE
    // ========================================================

    set(key, value) {

        if (!key) {
            return false;
        }

        const nextState = {

            ...this.state,

            [key]: deepClone(value)
        };

        return this._commit(nextState);
    }

    // ========================================================
    // MERGE PAYLOAD
    // ========================================================

    merge(payload = {}) {

        if (
            !payload ||
            typeof payload !== 'object'
        ) {
            return false;
        }

        const nextState =
            deepMerge(
                this.state,
                payload
            );

        return this._commit(nextState);
    }

    // ========================================================
    // SOCKET SNAPSHOT
    // ========================================================

    setSnapshot(snapshot = {}) {

        return this.merge(snapshot);
    }

    // ========================================================
    // RESET
    // ========================================================

    reset() {

        this._commit(
            deepClone(DEFAULT_STATE)
        );
    }

    // ========================================================
    // SUBSCRIPTIONS
    // ========================================================

    on(key, callback) {

        return this.bus.on(
            `state:${key}`,
            callback
        );
    }

    onAll(callback) {

        return this.bus.on(
            'state:all',
            callback
        );
    }

    // ========================================================
    // CHANGED KEYS SUBSCRIPTION
    // ========================================================

    onChanged(callback) {

        return this.bus.on(
            'state:changed',
            callback
        );
    }

    // ========================================================
    // SELECTOR SUBSCRIPTIONS
    // ========================================================

    select(selectorFn, callback) {

        if (
            typeof selectorFn !== 'function' ||
            typeof callback !== 'function'
        ) {
            return () => {};
        }

        const id =
            Symbol('selector');

        const initialValue =
            selectorFn(this.state);

        this.selectors.set(id, {

            selectorFn,

            callback,

            lastValue:
                deepClone(initialValue)
        });

        return () => {

            this.selectors.delete(id);
        };
    }

    // ========================================================
    // RUN SELECTORS
    // ========================================================

    _runSelectors() {

        this.selectors.forEach((entry) => {

            try {

                const nextValue =
                    entry.selectorFn(
                        this.state
                    );

                if (
                    !shallowEqual(
                        nextValue,
                        entry.lastValue
                    )
                ) {

                    const previous =
                        entry.lastValue;

                    entry.lastValue =
                        deepClone(nextValue);

                    entry.callback(
                        nextValue,
                        previous
                    );
                }

            } catch (err) {

                console.error(
                    '[STATE SELECTOR ERROR]',
                    err
                );
            }
        });
    }

    // ========================================================
    // DESTROY
    // ========================================================

    destroy() {

        this.selectors.clear();

        this.bus.clear();

        this.state = {};

        this.previousState = {};
    }
}

// ============================================================
// SINGLETON
// ============================================================

const store = new StateStore();

export default store;