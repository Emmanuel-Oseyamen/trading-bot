// ============================================================
// frontend/js/core/socket.js
// Institutional-Grade Socket Engine
// Resilient + Observable + Diff-Aware
// ============================================================

import {
    mapSnapshot,
    snapshotDiff
} from '../telemetry/snapshot_mapper.js';
import store from './state.js';
import { CONFIG } from './config.js';

// ============================================================
// HELPERS
// ============================================================

function safeClone(obj) {

    try {

        return structuredClone(obj);

    } catch {

        return JSON.parse(
            JSON.stringify(obj)
        );
    }
}

function sleep(ms) {

    return new Promise((resolve) => {

        setTimeout(resolve, ms);
    });
}

// ============================================================
// SOCKET ENGINE
// ============================================================

export class SocketManager {

    constructor(
        store,
        bus,
        options = {}
    ) {

        this.store = store;
        this.bus = bus;

        // ====================================================
        // CONFIG
        // ====================================================

        this.url =
            options.url ||
            CONFIG.SOCKET_URL ||
            'http://127.0.0.1:5000';

        this.autoReconnect =
            options.autoReconnect ?? true;

        this.baseReconnectDelay =
            options.reconnectInterval || 2000;

        this.maxReconnectDelay =
            options.maxReconnectDelay || 30000;

        this.maxReconnectAttempts =
            options.maxReconnectAttempts || Infinity;

        this.heartbeatTimeout =
            options.heartbeatTimeout || 15000;

        this.snapshotThrottleMs =
            options.snapshotThrottleMs || 0;

        // ====================================================
        // INTERNAL
        // ====================================================

        this.socket = null;

        this.connected = false;

        this.connecting = false;

        this.destroyed = false;

        this.reconnectAttempts = 0;

        this.lastHeartbeat = 0;

        this.previousSnapshot = null;

        this.lastSnapshotTs = 0;

        this.heartbeatMonitor = null;

        this.reconnectTimer = null;

        // ====================================================
        // METRICS
        // ====================================================

        this.metrics = {

            packets: 0,

            snapshots: 0,

            reconnects: 0,

            disconnects: 0,

            validationErrors: 0,

            socketErrors: 0,

            staleEvents: 0,

            duplicateSnapshots: 0,

            lastPacketTs: 0
        };

        // ====================================================
        // EVENT REGISTRY
        // ====================================================

        this.boundHandlers = {};
    }

    // ========================================================
    // CONNECT
    // ========================================================

    async connect() {

        if (
            this.connected ||
            this.connecting
        ) {

            return;
        }

        this.connecting = true;

        return new Promise((resolve, reject) => {

            try {

                console.log(
                    '[SOCKET] Connecting...',
                    this.url
                );

                this.socket = io(this.url, {

                    transports: [
                        'websocket',
                        'polling'
                    ],

                    reconnection: false,

                    timeout: 10000,

                    forceNew: true
                });

                // =================================================
                // CONNECT
                // =================================================

                this.boundHandlers.connect = () => {

                    this.connected = true;

                    this.connecting = false;

                    this.reconnectAttempts = 0;

                    this.lastHeartbeat =
                        Date.now();

                    console.log(
                        '[SOCKET] Connected'
                    );

                    this.bus.emit(
                        'socket:connected'
                    );

                    this._startHeartbeatMonitor();

                    resolve();
                };

                // =================================================
                // DISCONNECT
                // =================================================

                this.boundHandlers.disconnect =
                    (reason) => {

                        console.warn(
                            '[SOCKET] Disconnected:',
                            reason
                        );

                        this.connected = false;

                        this.metrics.disconnects++;

                        this.bus.emit(
                            'socket:disconnected',
                            reason
                        );

                        this._stopHeartbeatMonitor();

                        if (
                            this.autoReconnect &&
                            !this.destroyed
                        ) {

                            this._reconnect();
                        }
                    };

                // =================================================
                // CONNECT ERROR
                // =================================================

                this.boundHandlers.connect_error =
                    (err) => {

                        this.connected = false;

                        this.connecting = false;

                        this.metrics.socketErrors++;

                        console.error(
                            '[SOCKET ERROR]',
                            err
                        );

                        this.bus.emit(
                            'socket:error',
                            err
                        );

                        reject(err);
                    };

                // =================================================
                // STATE SNAPSHOT
                // =================================================

                this.boundHandlers.update_state =
                    (payload) => {

                        this.metrics.snapshots++;

                        this._handleState(
                            payload
                        );
                    };

                // =================================================
                // TRADE EVENT
                // =================================================

                this.boundHandlers.trade_event =
                    (data) => {

                        this._touchPacket();

                        this.bus.emit(
                            'trade:event',
                            data
                        );
                    };

                // =================================================
                // LOG EVENT
                // =================================================

                this.boundHandlers.log =
                    (data) => {

                        this._touchPacket();

                        this.bus.emit(
                            'log:event',
                            data
                        );
                    };

                // =================================================
                // RISK EVENT
                // =================================================

                this.boundHandlers.risk_update =
                    (data) => {

                        this._touchPacket();

                        this.bus.emit(
                            'risk:update',
                            data
                        );
                    };

                // =================================================
                // HEARTBEAT
                // =================================================

                this.boundHandlers.heartbeat =
                    (data) => {

                        this.lastHeartbeat =
                            Date.now();

                        this._touchPacket();

                        this.bus.emit(
                            'heartbeat',
                            data
                        );
                    };

                // =================================================
                // REGISTER EVENTS
                // =================================================

                Object.entries(
                    this.boundHandlers
                ).forEach(([event, handler]) => {

                    this.socket.on(
                        event,
                        handler
                    );
                });

            } catch (err) {

                this.connecting = false;

                console.error(
                    '[SOCKET INIT ERROR]',
                    err
                );

                reject(err);
            }
        });
    }

    // ========================================================
    // HANDLE SNAPSHOT
    // ========================================================

    _handleState(rawSnapshot) {

        if (!rawSnapshot) {
            return;
        }

        // ====================================================
        // THROTTLE
        // ====================================================

        if (
            this.snapshotThrottleMs > 0 &&
            Date.now() - this.lastSnapshotTs <
            this.snapshotThrottleMs
        ) {

            return;
        }

        this.lastSnapshotTs =
            Date.now();

        try {

            // =================================================
            // MAP SNAPSHOT
            // =================================================
            const normalized = mapSnapshot(rawSnapshot);

            const snapshot = structuredClone({
                ...normalized,

                // HARD GUARANTEE CONTRACT
                market: normalized.market || {
                    price: normalized.price?.price ?? 0,
                    candles: normalized.candles || []
                },

                system: {
                    ...normalized.system,
                    heartbeat_age: this.connected ? 0 : 9999
                },

                ws_status: this.connected
            });

            // =================================================
            // WS STATUS
            // =================================================

            snapshot.ws_status =
                this.connected;

            snapshot.ws_connected =
                this.connected;

            // =================================================
            // HEARTBEAT FALLBACK
            // =================================================

            if (
                !snapshot.last_heartbeat
            ) {

                snapshot.last_heartbeat =
                    this.lastHeartbeat / 1000;
            }

            // =================================================
            // DIFF ENGINE
            // =================================================

            const diff =
                snapshotDiff(
                    this.previousSnapshot || {},
                    snapshot
                );

            // =================================================
            // DUPLICATE SUPPRESSION
            // =================================================

            // Only skip if literally identical snapshot
            if (
                this.previousSnapshot &&
                JSON.stringify(this.previousSnapshot.price) === JSON.stringify(snapshot.price) &&
                Object.keys(diff).length === 0
            ) {
                this.metrics.duplicateSnapshots++;
                return;
            }

            // =================================================
            // STORE UPDATE
            // =================================================
            this.store.setSnapshot(
                snapshot
            );

            // =================================================
            // EVENTS
            // =================================================

            this.bus.emit(
                'state:update',
                snapshot
            );

            this.bus.emit(
                'state:diff',
                diff
            );

            // =================================================
            // HEALTH WARNING
            // =================================================

            if (!snapshot.healthy) {

                this.metrics.staleEvents++;

                this.bus.emit(
                    'system:warning',
                    {
                        type: 'heartbeat',
                        severity: 'warning',
                        message:
                            'Heartbeat stale'
                    }
                );
            }

            // =================================================
            // VALIDATION
            // =================================================

            if (
                snapshot.validation?.errors
                    ?.length
            ) {

                this.metrics.validationErrors++;

               

                this.bus.emit(
                    'snapshot:validation_error',
                    snapshot.validation
                );
            }

            // =================================================
            // CACHE
            // =================================================

            this.previousSnapshot =
                safeClone(snapshot);

            this._touchPacket();

        } catch (err) {

            console.error(
                '[SNAPSHOT PARSE ERROR]',
                err
            );

            this.bus.emit(
                'snapshot:error',
                err
            );
        }
    }

    // ========================================================
    // HEARTBEAT MONITOR
    // ========================================================

    _startHeartbeatMonitor() {

        this._stopHeartbeatMonitor();

        this.heartbeatMonitor =
            setInterval(() => {

                if (!this.connected) {
                    return;
                }

                const alive =
                    this.isAlive(
                        this.heartbeatTimeout
                    );

                if (!alive) {

                    console.warn(
                        '[SOCKET] Heartbeat timeout'
                    );

                    this.bus.emit(
                        'socket:stale'
                    );

                    if (this.socket) {

                        this.socket.disconnect();
                    }
                }

            }, 5000);
    }

    _stopHeartbeatMonitor() {

        if (this.heartbeatMonitor) {

            clearInterval(
                this.heartbeatMonitor
            );

            this.heartbeatMonitor = null;
        }
    }

    // ========================================================
    // RECONNECT
    // ========================================================

    async _reconnect() {

        if (
            this.reconnectAttempts >=
            this.maxReconnectAttempts
        ) {

            console.error(
                '[SOCKET] Max reconnect attempts reached'
            );

            return;
        }

        this.reconnectAttempts++;

        this.metrics.reconnects++;

        // ====================================================
        // EXPONENTIAL BACKOFF
        // ====================================================

        const delay = Math.min(

            this.baseReconnectDelay *
            Math.pow(
                2,
                this.reconnectAttempts - 1
            ),

            this.maxReconnectDelay
        );

        // ====================================================
        // JITTER
        // ====================================================

        const jitter =
            Math.random() * 1000;

        const finalDelay =
            delay + jitter;

        console.log(
            `[SOCKET] Reconnecting in ${Math.round(finalDelay)}ms`
        );

        await sleep(finalDelay);

        if (
            this.connected ||
            this.destroyed
        ) {

            return;
        }

        try {

            await this.connect();

        } catch {

            this._reconnect();
        }
    }

    // ========================================================
    // EMIT
    // ========================================================

    emit(
        event,
        payload = {}
    ) {

        if (
            !this.socket ||
            !this.connected
        ) {

            console.warn(
                '[SOCKET] Emit blocked:',
                event
            );

            return false;
        }

        try {

            this.socket.emit(
                event,
                payload
            );

            return true;

        } catch (err) {

            console.error(
                '[SOCKET EMIT ERROR]',
                err
            );

            return false;
        }
    }

    // ========================================================
    // PACKET TRACKER
    // ========================================================

    _touchPacket() {

        this.metrics.packets++;

        this.metrics.lastPacketTs =
            Date.now();
    }

    // ========================================================
    // HEARTBEAT STATUS
    // ========================================================

    isAlive(timeout = 10000) {

        return (

            Date.now() -
            this.lastHeartbeat

        ) < timeout;
    }

    // ========================================================
    // METRICS
    // ========================================================

    getMetrics() {

        return {

            ...this.metrics,

            connected:
                this.connected,

            reconnectAttempts:
                this.reconnectAttempts,

            heartbeatAge:
                Date.now() -
                this.lastHeartbeat
        };
    }

    // ========================================================
    // DISCONNECT
    // ========================================================

    disconnect() {

        this.autoReconnect = false;

        this.destroyed = true;

        this._stopHeartbeatMonitor();

        if (this.socket) {

            Object.entries(
                this.boundHandlers
            ).forEach(([event, handler]) => {

                this.socket.off(
                    event,
                    handler
                );
            });

            this.socket.disconnect();

            this.socket = null;
        }

        this.connected = false;

        console.log(
            '[SOCKET] Disconnected cleanly'
        );
    }

    // ========================================================
    // STATE CALLBACK
    // ========================================================

    onStateUpdate(callback) {

        return this.bus.on(
            'state:update',
            callback
        );
    }
}

export default SocketManager;