// =========================================================
// colors.js
// Centralized visual color intelligence system
// =========================================================

export const COLORS = {

    background: "#020617",

    surface: "#0f172a",

    border: "#1e293b",

    text: "#e5e7eb",

    muted: "#94a3b8",

    green: "#22c55e",

    red: "#ef4444",

    yellow: "#eab308",

    blue: "#3b82f6",

    purple: "#8b5cf6",

    cyan: "#06b6d4",

    orange: "#f97316",

    white: "#ffffff"
};

// =========================================================
// REGIME COLORS
// =========================================================

export function getRegimeColor(regime = "") {

    const r = regime.toUpperCase();

    if (r.includes("TREND")) return COLORS.green;

    if (r.includes("RANGE")) return COLORS.yellow;

    if (r.includes("VOLATILE")) return COLORS.orange;

    return COLORS.blue;
}

// =========================================================
// PNL COLORS
// =========================================================

export function getPnlColor(value = 0) {

    if (value > 0) return COLORS.green;

    if (value < 0) return COLORS.red;

    return COLORS.muted;
}

// =========================================================
// RISK COLORS
// =========================================================

export function getRiskColor(drawdown = 0) {

    if (drawdown >= 0.15) return COLORS.red;

    if (drawdown >= 0.08) return COLORS.orange;

    if (drawdown >= 0.04) return COLORS.yellow;

    return COLORS.green;
}

// =========================================================
// SIGNAL COLORS
// =========================================================

export function getSignalColor(signal = "") {

    const s = signal.toUpperCase();

    if (s.includes("BUY")) return COLORS.green;

    if (s.includes("SELL")) return COLORS.red;

    return COLORS.muted;
}

// =========================================================
// STATUS COLORS
// =========================================================

export function getStatusColor(status = "") {

    const s = status.toUpperCase();

    if (
        s.includes("RUNNING") ||
        s.includes("CONNECTED") ||
        s.includes("ACTIVE")
    ) {
        return COLORS.green;
    }

    if (
        s.includes("STOPPED") ||
        s.includes("ERROR") ||
        s.includes("DISCONNECTED")
    ) {
        return COLORS.red;
    }

    if (
        s.includes("WARNING") ||
        s.includes("COOLDOWN")
    ) {
        return COLORS.yellow;
    }

    return COLORS.blue;
}

// =========================================================
// HEX -> RGBA
// =========================================================

export function hexToRgba(hex, alpha = 1) {

    let h = hex.replace("#", "");

    if (h.length === 3) {
        h = h.split("").map(c => c + c).join("");
    }

    const bigint = parseInt(h, 16);

    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// =========================================================
// GLOW SHADOWS
// =========================================================

export function glow(color, strength = 0.4) {

    return `0 0 20px ${hexToRgba(color, strength)}`;
}

// =========================================================
// CHART GRADIENT
// =========================================================

export function createVerticalGradient(
    ctx,
    color,
    height = 300
) {

    const gradient = ctx.createLinearGradient(
        0,
        0,
        0,
        height
    );

    gradient.addColorStop(
        0,
        hexToRgba(color, 0.35)
    );

    gradient.addColorStop(
        1,
        hexToRgba(color, 0)
    );

    return gradient;
}

// =========================================================
// OPACITY HELPERS
// =========================================================

export function withOpacity(color, opacity = 1) {

    return hexToRgba(color, opacity);
}

// =========================================================
// BADGE STYLES
// =========================================================

export function badgeStyle(color) {

    return {
        background: hexToRgba(color, 0.15),
        border: `1px solid ${hexToRgba(color, 0.3)}`,
        color
    };
}

// =========================================================
// EXPORT DEFAULT
// =========================================================

export default {

    COLORS,

    getRegimeColor,

    getPnlColor,

    getRiskColor,

    getSignalColor,

    getStatusColor,

    hexToRgba,

    glow,

    createVerticalGradient,

    withOpacity,

    badgeStyle
};