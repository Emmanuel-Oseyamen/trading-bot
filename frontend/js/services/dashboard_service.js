// ============================================================
// frontend/js/services/dashboard_service.js
// Production-Grade Dashboard Service Layer
// ============================================================

import store from "../core/store.js";
import eventBus from "../core/event_bus.js";

import {
    mapSnapshot,
    snapshotDiff,
    summarizeSnapshot
} from "../telemetry/snapshot_mapper.js";

// ============================================================
// DASHBOARD SERVICE
// ============================================================

class DashboardService {

    constructor() {

        this.initialized = false;

        this.lastSnapshot = null;

        this.lastSummary = null;

        this.updateCount = 0;

        this.lastUpdateTs = 0;
    }

    // ========================================================
    // INIT
    // ========================================================

    init() {

        if (this.initialized) return;

        this.initialized = true;

        // ----------------------------------------------------
        // Socket events
        // ----------------------------------------------------

        eventBus.on(
            "socket:snapshot",
            (payload) => {
                this.handleSnapshot(payload);
            }
        );

        eventBus.on(
            "socket:connected",
            () => {
                store.set(
                    "system.connected",
                    true
                );
            }
        );

        eventBus.on(
            "socket:disconnected",
            () => {
                store.set(
                    "system.connected",
                    false
                );
            }
        );

        console.info(
            "[DASHBOARD SERVICE] Initialized"
        );
    }

    // ========================================================
    // SNAPSHOT PIPELINE
    // ========================================================

    handleSnapshot(payload = {}) {

        try {

            const raw =
                payload.snapshot || payload;

            // ------------------------------------------------
            // Normalize + validate
            // ------------------------------------------------

            const snapshot =
                mapSnapshot(raw);

            // ------------------------------------------------
            // Diff engine
            // ------------------------------------------------

            const diff =
                snapshotDiff(
                    this.lastSnapshot || {},
                    snapshot
                );

            // ------------------------------------------------
            // Summary
            // ------------------------------------------------

            const summary =
                summarizeSnapshot(snapshot);

            // ------------------------------------------------
            // Store updates
            // ------------------------------------------------

            store.set(
                "snapshot",
                snapshot
            );

            store.set(
                "summary",
                summary
            );

            store.set(
                "validation",
                snapshot.validation
            );

            store.set(
                "last_diff",
                diff
            );

            // ------------------------------------------------
            // Metrics
            // ------------------------------------------------

            this.updateCount++;

            this.lastUpdateTs =
                Date.now();

            // ------------------------------------------------
            // Emit lifecycle events
            // ------------------------------------------------

            eventBus.emit(
                "dashboard:snapshot",
                snapshot
            );

            eventBus.emit(
                "dashboard:diff",
                diff
            );

            eventBus.emit(
                "dashboard:summary",
                summary
            );

            // ------------------------------------------------
            // Commentary
            // ------------------------------------------------

            if (payload.commentary) {

                eventBus.emit(
                    "dashboard:commentary",
                    payload.commentary
                );
            }

            // ------------------------------------------------
            // Decisions
            // ------------------------------------------------

            if (payload.decisions) {

                eventBus.emit(
                    "dashboard:decisions",
                    payload.decisions
                );
            }

            // ------------------------------------------------
            // Equity history
            // ------------------------------------------------

            if (payload.equity) {

                eventBus.emit(
                    "dashboard:equity",
                    payload.equity
                );
            }

            // ------------------------------------------------
            // Health warnings
            // ------------------------------------------------

            this._processWarnings(
                snapshot
            );

            // ------------------------------------------------
            // Persist
            // ------------------------------------------------

            this.lastSnapshot =
                snapshot;

            this.lastSummary =
                summary;

        } catch (err) {

            console.error(
                "[DASHBOARD SERVICE]",
                err
            );

            eventBus.emit(
                "dashboard:error",
                err
            );
        }
    }

    // ========================================================
    // HEALTH ENGINE
    // ========================================================

    _processWarnings(snapshot) {

        const validation =
            snapshot.validation;

        if (!validation) return;

        // ----------------------------------------------------
        // Errors
        // ----------------------------------------------------

        if (
            validation.errors &&
            validation.errors.length
        ) {

            validation.errors.forEach(
                (msg) => {

                    eventBus.emit(
                        "alert:error",
                        {
                            message: msg,
                            ts: Date.now()
                        }
                    );
                }
            );
        }

        // ----------------------------------------------------
        // Warnings
        // ----------------------------------------------------

        if (
            validation.warnings &&
            validation.warnings.length
        ) {

            validation.warnings.forEach(
                (msg) => {

                    eventBus.emit(
                        "alert:warning",
                        {
                            message: msg,
                            ts: Date.now()
                        }
                    );
                }
            );
        }

        // ----------------------------------------------------
        // Feed stale
        // ----------------------------------------------------

        if (
            snapshot.heartbeat_age > 20
        ) {

            eventBus.emit(
                "alert:warning",
                {
                    message:
                        "Telemetry heartbeat stale",
                    ts: Date.now()
                }
            );
        }

        // ----------------------------------------------------
        // Trading disabled
        // ----------------------------------------------------

        if (
            snapshot.trading_enabled === false
        ) {

            eventBus.emit(
                "alert:warning",
                {
                    message:
                        snapshot.disable_reason ||
                        "Trading disabled",
                    ts: Date.now()
                }
            );
        }
    }

    // ========================================================
    // ACCESSORS
    // ========================================================

    getSnapshot() {
        return this.lastSnapshot;
    }

    getSummary() {
        return this.lastSummary;
    }

    getUpdateCount() {
        return this.updateCount;
    }

    getLastUpdateTs() {
        return this.lastUpdateTs;
    }

    isHealthy() {

        if (!this.lastSnapshot) {
            return false;
        }

        return (
            this.lastSnapshot.healthy === true
        );
    }

    // ========================================================
    // METRICS
    // ========================================================

    getMetrics() {

        return {

            updates:
                this.updateCount,

            lastUpdate:
                this.lastUpdateTs,

            healthy:
                this.isHealthy(),

            connected:
                store.get(
                    "system.connected"
                ),

            validation:
                this.lastSnapshot
                    ?.validation
        };
    }

    // ========================================================
    // RESET
    // ========================================================

    reset() {

        this.lastSnapshot = null;

        this.lastSummary = null;

        this.updateCount = 0;

        this.lastUpdateTs = 0;

        console.warn(
            "[DASHBOARD SERVICE] Reset"
        );
    }
}

// ============================================================
// SINGLETON
// ============================================================

const dashboardService =
    new DashboardService();

export default dashboardService;