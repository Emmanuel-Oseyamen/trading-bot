// ============================================================
// frontend/js/telemetry/validators.js
// ENTERPRISE-GRADE TELEMETRY VALIDATION ENGINE
// Fast • Extensible • Fault-Tolerant
// ============================================================

const WARNING = "warning";
const ERROR = "error";

// ============================================================
// HELPERS
// ============================================================

function createIssue(type, message, meta = {}) {

    return {
        type,
        message,
        timestamp: Date.now(),
        ...meta
    };
}

function isFiniteNumber(v) {

    return (
        typeof v === "number" &&
        Number.isFinite(v)
    );
}

function normalizeRuleResult(result) {

    if (!result) {
        return [];
    }

    if (Array.isArray(result)) {
        return result.filter(Boolean);
    }

    return [result];
}

// ============================================================
// SNAPSHOT VALIDATOR
// ============================================================

export class SnapshotValidator {

    constructor(options = {}) {

        this.rules = [];

        this.maxIssues =
            options.maxIssues || 100;

        this.enableConsoleWarnings =
            options.enableConsoleWarnings ?? false;

        this._registerCoreRules();
    }

    // ========================================================
    // VALIDATE
    // ========================================================

    validate(snapshot = {}) {

        const errors = [];
        const warnings = [];

        const started =
            performance.now();

        for (const rule of this.rules) {

            try {

                const results =
                    normalizeRuleResult(
                        rule(snapshot)
                    );

                for (const result of results) {

                    if (!result) {
                        continue;
                    }

                    if (
                        result.type === ERROR
                    ) {

                        errors.push(
                            result.message
                        );
                    }

                    else if (
                        result.type === WARNING
                    ) {

                        warnings.push(
                            result.message
                        );
                    }

                    if (
                        errors.length +
                        warnings.length >=
                        this.maxIssues
                    ) {
                        break;
                    }
                }

            } catch (err) {

                errors.push(
                    `[VALIDATOR FAILURE] ${err.message}`
                );
            }
        }

        const duration =
            performance.now() - started;

        const result = {

            valid:
                errors.length === 0,

            errors,

            warnings,

            stats: {

                total_rules:
                    this.rules.length,

                errors:
                    errors.length,

                warnings:
                    warnings.length,

                duration_ms:
                    Number(
                        duration.toFixed(3)
                    )
            }
        };

        if (
            this.enableConsoleWarnings &&
            !result.valid
        ) {

            console.warn(
                "[VALIDATION]",
                result
            );
        }

        return result;
    }

    // ========================================================
    // RULE MANAGEMENT
    // ========================================================

    addRule(fn) {

        if (
            typeof fn !== "function"
        ) {

            console.warn(
                "[Validator] Invalid rule"
            );

            return;
        }

        this.rules.push(fn);
    }

    clearRules() {

        this.rules = [];
    }

    // ========================================================
    // CORE RULES
    // ========================================================

    _registerCoreRules() {

        // ----------------------------------------------------
        // SNAPSHOT EXISTENCE
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                !s ||
                typeof s !== "object"
            ) {

                return createIssue(
                    ERROR,
                    "Snapshot missing or invalid"
                );
            }
        });

        // ----------------------------------------------------
        // HEARTBEAT FRESHNESS
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                !isFiniteNumber(
                    s.last_heartbeat
                )
            ) {
                return;
            }

            const age =
                (
                    Date.now() / 1000
                ) - s.last_heartbeat;

            if (age > 30) {

                return createIssue(
                    WARNING,
                    `Heartbeat stale (${age.toFixed(1)}s)`,
                    { age }
                );
            }
        });

        // ----------------------------------------------------
        // BALANCE
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                isFiniteNumber(
                    s.balance
                ) &&
                s.balance < 0
            ) {

                return createIssue(
                    ERROR,
                    "Negative balance detected"
                );
            }
        });

        // ----------------------------------------------------
        // EQUITY
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                isFiniteNumber(
                    s.equity
                ) &&
                s.equity < 0
            ) {

                return createIssue(
                    ERROR,
                    "Negative equity detected"
                );
            }
        });

        // ----------------------------------------------------
        // PRICE VALIDATION
        // ----------------------------------------------------

        this.addRule((s) => {

            const price =
                s.price?.price ??
                s.price;

            if (
                !isFiniteNumber(price)
            ) {

                return createIssue(
                    ERROR,
                    "Invalid BTC price"
                );
            }

            if (price <= 0) {

                return createIssue(
                    ERROR,
                    "BTC price must be positive"
                );
            }

            if (price > 10000000) {

                return createIssue(
                    WARNING,
                    `Suspicious BTC price (${price})`
                );
            }
        });

        // ----------------------------------------------------
        // EXPOSURE BOUNDS
        // ----------------------------------------------------

        this.addRule((s) => {

            const exposure =
                Number(
                    s.open_exposure ?? 0
                );

            if (
                !Number.isFinite(
                    exposure
                )
            ) {

                return createIssue(
                    WARNING,
                    "Exposure invalid"
                );
            }

            if (
                exposure < 0 ||
                exposure > 1.5
            ) {

                return createIssue(
                    WARNING,
                    `Exposure abnormal (${exposure})`
                );
            }
        });

        // ----------------------------------------------------
        // DRAWDOWN SANITY
        // ----------------------------------------------------

        this.addRule((s) => {

            const dd =
                s.risk?.drawdown ??
                s.daily_dd;

            if (
                dd == null
            ) {
                return;
            }

            if (
                !isFiniteNumber(dd)
            ) {

                return createIssue(
                    WARNING,
                    "Drawdown invalid"
                );
            }

            if (
                dd < 0 ||
                dd > 1
            ) {

                return createIssue(
                    WARNING,
                    `Invalid drawdown value (${dd})`
                );
            }
        });

        // ----------------------------------------------------
        // ACTIVE TRADE
        // ----------------------------------------------------

        this.addRule((s) => {

            const trade =
                s.open_trade;

            if (
                !trade?.active
            ) {
                return;
            }

            if (
                !trade.details
            ) {

                return createIssue(
                    WARNING,
                    "Active trade missing details"
                );
            }

            const t =
                trade.details;

            const issues = [];

            if (
                !isFiniteNumber(
                    t.entry
                )
            ) {

                issues.push(
                    createIssue(
                        WARNING,
                        "Trade entry invalid"
                    )
                );
            }

            if (
                !isFiniteNumber(
                    t.sl
                )
            ) {

                issues.push(
                    createIssue(
                        WARNING,
                        "Trade SL invalid"
                    )
                );
            }

            if (
                t.side &&
                ![
                    "buy",
                    "sell",
                    "long",
                    "short"
                ].includes(
                    String(
                        t.side
                    ).toLowerCase()
                )
            ) {

                issues.push(
                    createIssue(
                        WARNING,
                        `Unknown trade side (${t.side})`
                    )
                );
            }

            return issues;
        });

        // ----------------------------------------------------
        // RISK ENGINE CONSISTENCY
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                s.trading_enabled === false &&
                !s.disable_reason
            ) {

                return createIssue(
                    WARNING,
                    "Trading disabled without reason"
                );
            }
        });

        // ----------------------------------------------------
        // SIGNAL VALIDATION
        // ----------------------------------------------------

        this.addRule((s) => {

            const sig =
                s.last_signal;

            if (!sig) {
                return;
            }

            const validSides = [
                "buy",
                "sell",
                "long",
                "short"
            ];

            if (
                sig.side &&
                !validSides.includes(
                    String(
                        sig.side
                    ).toLowerCase()
                )
            ) {

                return createIssue(
                    WARNING,
                    `Unknown signal side (${sig.side})`
                );
            }
        });

        // ----------------------------------------------------
        // PERFORMANCE STRUCTURE
        // ----------------------------------------------------

        this.addRule((s) => {

            const perf =
                s.performance;

            if (
                perf &&
                typeof perf !== "object"
            ) {

                return createIssue(
                    WARNING,
                    "Performance payload malformed"
                );
            }
        });

        // ----------------------------------------------------
        // WS CONSISTENCY
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                s.ws_connected === false &&
                s.trading_enabled === true
            ) {

                return createIssue(
                    WARNING,
                    "Trading enabled while WS disconnected"
                );
            }
        });

        // ----------------------------------------------------
        // EQUITY VS BALANCE
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                isFiniteNumber(
                    s.balance
                ) &&
                isFiniteNumber(
                    s.equity
                )
            ) {

                const diff =
                    Math.abs(
                        s.equity -
                        s.balance
                    );

                if (
                    diff > 100000000
                ) {

                    return createIssue(
                        WARNING,
                        "Equity deviation suspicious"
                    );
                }
            }
        });

        // ----------------------------------------------------
        // PNL SANITY
        // ----------------------------------------------------

        this.addRule((s) => {

            if (
                isFiniteNumber(
                    s.pnl_pct
                ) &&
                Math.abs(
                    s.pnl_pct
                ) > 1000
            ) {

                return createIssue(
                    WARNING,
                    `Extreme PnL% (${s.pnl_pct.toFixed(2)}%)`
                );
            }
        });

        // ----------------------------------------------------
        // TELEMETRY ARRAYS
        // ----------------------------------------------------

        this.addRule((s) => {

            const fields = [
                "commentary",
                "decisions",
                "logs",
                "equity_curve"
            ];

            const issues = [];

            for (const field of fields) {

                if (
                    s[field] &&
                    !Array.isArray(
                        s[field]
                    )
                ) {

                    issues.push(
                        createIssue(
                            WARNING,
                            `${field} should be array`
                        )
                    );
                }
            }

            return issues;
        });
    }
}

// ============================================================
// FIELD VALIDATORS
// ============================================================

export const FieldValidators = {

    isNumber(value) {

        return (
            typeof value === "number" &&
            Number.isFinite(value)
        );
    },

    isPositive(value) {

        return (
            this.isNumber(value) &&
            value > 0
        );
    },

    isPercentage(value) {

        return (
            this.isNumber(value) &&
            value >= 0 &&
            value <= 1
        );
    },

    isString(value) {

        return (
            typeof value === "string"
        );
    },

    exists(value) {

        return (
            value !== undefined &&
            value !== null
        );
    },

    isArray(value) {

        return Array.isArray(value);
    },

    isObject(value) {

        return (
            typeof value === "object" &&
            value !== null &&
            !Array.isArray(value)
        );
    }
};

// ============================================================
// TELEMETRY HEALTH CHECK
// ============================================================

export function telemetryHealth(
    snapshot = {}
) {

    const now =
        Date.now() / 1000;

    const heartbeatAge =
        snapshot.last_heartbeat
            ? (
                now -
                snapshot.last_heartbeat
              )
            : Infinity;

    const websocketAlive =
        heartbeatAge < 15;

    const healthy =
        websocketAlive &&
        (
            snapshot.price?.price > 0
        );

    return {

        healthy,

        heartbeatAge,

        websocketAlive,

        tradingEnabled:
            snapshot.trading_enabled !== false,

        connected:
            snapshot.ws_connected === true
    };
}

// ============================================================
// SINGLETON VALIDATOR
// ============================================================

const validator =
    new SnapshotValidator({

        enableConsoleWarnings: false
    });

// ============================================================
// VALIDATION PIPELINE
// ============================================================

export function validateSnapshot(
    snapshot
) {

    return validator.validate(
        snapshot
    );
}

export default validator;