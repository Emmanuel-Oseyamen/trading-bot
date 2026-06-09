// ============================================================
// frontend/js/utils/formatters.js
// Dashboard Formatting Utilities
// ============================================================

// ============================================================
// PRICE
// ============================================================

export function formatPrice(
    value,
    decimals = 2
) {

    const n = Number(value);

    if (!Number.isFinite(n)) {
        return "0.00";
    }

    return n.toFixed(decimals);
}

// ============================================================
// CURRENCY
// ============================================================

export function formatCurrency(
    value,
    currency = "$"
) {

    const n = Number(value);

    if (!Number.isFinite(n)) {
        return `${currency}0.00`;
    }

    return `${currency}${n.toFixed(2)}`;
}

// ============================================================
// PERCENTAGE
// ============================================================

export function formatPercentage(
    value,
    decimals = 2
) {

    const n = Number(value);

    if (!Number.isFinite(n)) {
        return "0.00%";
    }

    return `${n.toFixed(decimals)}%`;
}

// ============================================================
// LARGE NUMBERS
// ============================================================

export function formatCompact(
    value
) {

    const n = Number(value);

    if (!Number.isFinite(n)) {
        return "0";
    }

    return Intl.NumberFormat(
        "en",
        {
            notation: "compact",
            maximumFractionDigits: 2
        }
    ).format(n);
}

// ============================================================
// PNL
// ============================================================

export function formatPnL(
    value
) {

    const n = Number(value);

    if (!Number.isFinite(n)) {
        return "0.00";
    }

    return n > 0
        ? `+${n.toFixed(2)}`
        : n.toFixed(2);
}

// ============================================================
// TIME
// ============================================================

export function formatTime(
    timestamp
) {

    if (!timestamp) {
        return "--";
    }

    return new Date(
        timestamp * (
            timestamp < 9999999999
                ? 1000
                : 1
        )
    ).toLocaleTimeString();
}

// ============================================================
// UPTIME
// ============================================================

export function formatUptime(
    seconds = 0
) {

    seconds = Number(seconds) || 0;

    const h =
        Math.floor(seconds / 3600);

    const m =
        Math.floor(
            (seconds % 3600) / 60
        );

    const s =
        Math.floor(seconds % 60);

    return `${h}h ${m}m ${s}s`;
}