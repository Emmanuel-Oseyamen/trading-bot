// ============================================================
// frontend/js/core/event_bus.js
// ENTERPRISE EVENT BUS
// ============================================================

class EventBus {

    constructor() {

        this.events = new Map();

        this.maxListeners = 50;

        this.debug = false;

        this.eventHistory = [];
    }

    // ========================================================
    // ON
    // ========================================================

    on(event, callback) {

        if (
            !event ||
            typeof callback !== 'function'
        ) {

            console.warn(
                '[EventBus] Invalid listener'
            );

            return () => {};
        }

        if (!this.events.has(event)) {

            this.events.set(
                event,
                new Set()
            );
        }

        const listeners =
            this.events.get(event);

        // Prevent duplicate listeners
        if (listeners.has(callback)) {

            return () => this.off(
                event,
                callback
            );
        }

        listeners.add(callback);

        // Leak warning
        if (
            listeners.size >
            this.maxListeners
        ) {

            console.warn(
                `[EventBus] Possible listener leak on "${event}"`
            );
        }

        return () => {

            this.off(
                event,
                callback
            );
        };
    }

    // ========================================================
    // ONCE
    // ========================================================

    once(event, callback) {

        const wrapper = (payload) => {

            this.off(
                event,
                wrapper
            );

            callback(payload);
        };

        return this.on(
            event,
            wrapper
        );
    }

    // ========================================================
    // OFF
    // ========================================================

    off(event, callback) {

        const listeners =
            this.events.get(event);

        if (!listeners) {
            return;
        }

        listeners.delete(callback);

        if (listeners.size === 0) {

            this.events.delete(event);
        }
    }

    // ========================================================
    // EMIT
    // ========================================================

    emit(event, payload = null) {

        const started =
            performance.now();

        const listeners =
            this.events.get(event);

        if (!listeners) {
            return;
        }

        // Debug history
        this.eventHistory.push({

            event,
            ts: Date.now(),
            payload
        });

        // Prevent infinite growth
        if (
            this.eventHistory.length > 500
        ) {

            this.eventHistory.shift();
        }

        listeners.forEach((callback) => {

            try {

                callback(payload);

            } catch (err) {

                console.error(
                    `[EVENT ERROR] ${event}`,
                    err
                );
            }
        });

        // Wildcard listeners
        const wildcard =
            this.events.get('*');

        if (wildcard) {

            wildcard.forEach((callback) => {

                try {

                    callback({
                        event,
                        payload
                    });

                } catch (err) {

                    console.error(
                        '[WILDCARD ERROR]',
                        err
                    );
                }
            });
        }

        // Performance debug
        if (this.debug) {

            const ms =
                (
                    performance.now() -
                    started
                ).toFixed(2);

            console.log(
                `[BUS] ${event} (${ms}ms)`
            );
        }
    }

    // ========================================================
    // EMIT ASYNC
    // ========================================================

    async emitAsync(
        event,
        payload = null
    ) {

        const listeners =
            this.events.get(event);

        if (!listeners) {
            return;
        }

        await Promise.allSettled(

            [...listeners].map(
                async (callback) => {

                    try {

                        await callback(payload);

                    } catch (err) {

                        console.error(
                            `[ASYNC EVENT ERROR] ${event}`,
                            err
                        );
                    }
                }
            )
        );
    }

    // ========================================================
    // CLEAR
    // ========================================================

    clear(event = null) {

        if (event) {

            this.events.delete(event);

            return;
        }

        this.events.clear();
    }

    // ========================================================
    // DESTROY
    // ========================================================

    destroy() {

        this.clear();

        this.eventHistory = [];
    }

    // ========================================================
    // INFO
    // ========================================================

    listenerCount(event) {

        return this.events.get(event)
            ?.size || 0;
    }

    getEvents() {

        return [...this.events.keys()];
    }

    getHistory() {

        return this.eventHistory;
    }

    // ========================================================
    // DEBUG
    // ========================================================

    setDebug(enabled = true) {

        this.debug = enabled;
    }
}

// ============================================================
// EXPORTS
// ============================================================

export { EventBus };

export default EventBus;