// =========================================================
// math.js
// Advanced mathematical utilities for trading dashboard
// =========================================================

// =========================================================
// CLAMP
// =========================================================

export function clamp(value, min, max) {

    return Math.min(
        Math.max(value, min),
        max
    );
}

// =========================================================
// LINEAR INTERPOLATION
// =========================================================

export function lerp(start, end, factor) {

    return start + (
        (end - start) * factor
    );
}

// =========================================================
// NORMALIZE
// =========================================================

export function normalize(
    value,
    min,
    max
) {

    if (max - min === 0) {
        return 0;
    }

    return (
        (value - min) /
        (max - min)
    );
}

// =========================================================
// PERCENT
// =========================================================

export function percent(
    part,
    whole
) {

    if (!whole) return 0;

    return (part / whole) * 100;
}

// =========================================================
// ROUND
// =========================================================

export function round(
    value,
    decimals = 2
) {

    const factor = 10 ** decimals;

    return Math.round(
        value * factor
    ) / factor;
}

// =========================================================
// AVERAGE
// =========================================================

export function average(values = []) {

    if (!values.length) return 0;

    return (
        values.reduce(
            (a, b) => a + b,
            0
        ) / values.length
    );
}

// =========================================================
// MEDIAN
// =========================================================

export function median(values = []) {

    if (!values.length) return 0;

    const sorted = [...values]
        .sort((a, b) => a - b);

    const middle =
        Math.floor(sorted.length / 2);

    if (sorted.length % 2 === 0) {

        return (
            sorted[middle - 1] +
            sorted[middle]
        ) / 2;
    }

    return sorted[middle];
}

// =========================================================
// SUM
// =========================================================

export function sum(values = []) {

    return values.reduce(
        (a, b) => a + b,
        0
    );
}

// =========================================================
// MIN
// =========================================================

export function min(values = []) {

    if (!values.length) return 0;

    return Math.min(...values);
}

// =========================================================
// MAX
// =========================================================

export function max(values = []) {

    if (!values.length) return 0;

    return Math.max(...values);
}

// =========================================================
// STANDARD DEVIATION
// =========================================================

export function standardDeviation(
    values = []
) {

    if (!values.length) return 0;

    const avg = average(values);

    const variance = average(
        values.map(v =>
            Math.pow(v - avg, 2)
        )
    );

    return Math.sqrt(variance);
}

// =========================================================
// MOVING AVERAGE
// =========================================================

export function movingAverage(
    values = [],
    period = 14
) {

    if (values.length < period) {
        return [];
    }

    const result = [];

    for (
        let i = 0;
        i <= values.length - period;
        i++
    ) {

        const slice =
            values.slice(i, i + period);

        result.push(
            average(slice)
        );
    }

    return result;
}

// =========================================================
// EMA
// =========================================================

export function exponentialMovingAverage(
    values = [],
    period = 14
) {

    if (!values.length) return [];

    const multiplier =
        2 / (period + 1);

    const ema = [values[0]];

    for (
        let i = 1;
        i < values.length;
        i++
    ) {

        ema.push(
            (
                (
                    values[i] -
                    ema[i - 1]
                ) * multiplier
            ) + ema[i - 1]
        );
    }

    return ema;
}

// =========================================================
// VARIANCE
// =========================================================

export function variance(values = []) {

    if (!values.length) return 0;

    const avg = average(values);

    return average(
        values.map(v =>
            Math.pow(v - avg, 2)
        )
    );
}

// =========================================================
// DRAWDOWN
// =========================================================

export function calculateDrawdown(
    equityCurve = []
) {

    if (!equityCurve.length) {

        return {
            maxDrawdown: 0,
            peak: 0,
            trough: 0
        };
    }

    let peak = equityCurve[0];
    let trough = peak;
    let maxDrawdown = 0;

    for (const equity of equityCurve) {

        if (equity > peak) {
            peak = equity;
        }

        const dd =
            (peak - equity) / peak;

        if (dd > maxDrawdown) {

            maxDrawdown = dd;
            trough = equity;
        }
    }

    return {
        maxDrawdown,
        peak,
        trough
    };
}

// =========================================================
// SHARPE RATIO
// =========================================================

export function sharpeRatio(
    returns = [],
    riskFreeRate = 0
) {

    if (!returns.length) return 0;

    const avg =
        average(returns);

    const std =
        standardDeviation(returns);

    if (std === 0) return 0;

    return (
        avg - riskFreeRate
    ) / std;
}

// =========================================================
// WIN RATE
// =========================================================

export function winRate(
    wins = 0,
    total = 0
) {

    if (!total) return 0;

    return (
        wins / total
    ) * 100;
}

// =========================================================
// EXPECTANCY
// =========================================================

export function expectancy(
    avgWin,
    avgLoss,
    winrate
) {

    const lossRate =
        1 - winrate;

    return (
        (avgWin * winrate) -
        (avgLoss * lossRate)
    );
}

// =========================================================
// RISK : REWARD
// =========================================================

export function riskReward(
    entry,
    stop,
    target
) {

    const risk =
        Math.abs(entry - stop);

    const reward =
        Math.abs(target - entry);

    if (risk === 0) return 0;

    return reward / risk;
}

// =========================================================
// SCALE
// =========================================================

export function scale(
    value,
    inMin,
    inMax,
    outMin,
    outMax
) {

    if (inMax - inMin === 0) {
        return outMin;
    }

    return (
        (
            (value - inMin) *
            (outMax - outMin)
        ) /
        (inMax - inMin)
    ) + outMin;
}

// =========================================================
// RANDOM RANGE
// =========================================================

export function randomBetween(
    min,
    max
) {

    return (
        Math.random() *
        (max - min)
    ) + min;
}

// =========================================================
// NEAR CHECK
// =========================================================

export function isNear(
    a,
    b,
    tolerance = 0.0001
) {

    return (
        Math.abs(a - b)
        <= tolerance
    );
}

// =========================================================
// CANDLE DIRECTION
// =========================================================

export function candleDirection(
    open,
    close
) {

    if (close > open) {
        return "bullish";
    }

    if (close < open) {
        return "bearish";
    }

    return "neutral";
}

// =========================================================
// CUMULATIVE
// =========================================================

export function cumulative(
    values = []
) {

    let running = 0;

    return values.map(v => {

        running += v;

        return running;
    });
}

// =========================================================
// EXPORT DEFAULT
// =========================================================

export default {

    clamp,

    lerp,

    normalize,

    percent,

    round,

    average,

    median,

    sum,

    min,

    max,

    variance,

    standardDeviation,

    movingAverage,

    exponentialMovingAverage,

    calculateDrawdown,

    sharpeRatio,

    winRate,

    expectancy,

    riskReward,

    scale,

    randomBetween,

    isNear,

    candleDirection,

    cumulative
};