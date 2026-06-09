// =========================================================
// time.js
// Trading dashboard time utilities
// =========================================================

export function now() {

    return Math.floor(Date.now() / 1000);
}

export function uptime(startTs) {

    if (!startTs) return "-";

    const sec = now() - startTs;

    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;

    return `${h}h ${m}m ${s}s`;
}

export function timeAgo(ts) {

    if (!ts) return "-";

    const diff = now() - ts;

    if (diff < 5) return "just now";

    if (diff < 60) return `${diff}s ago`;

    if (diff < 3600) {
        return `${Math.floor(diff / 60)}m ago`;
    }

    if (diff < 86400) {
        return `${Math.floor(diff / 3600)}h ago`;
    }

    return `${Math.floor(diff / 86400)}d ago`;
}

export function isFresh(
    ts,
    threshold = 10
) {

    if (!ts) return false;

    return (now() - ts) <= threshold;
}

export function countdown(seconds) {

    if (seconds <= 0) return "Ready";

    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);

    return `${m}m ${s}s`;
}

// =========================================================
// FORMAT TIME
// =========================================================

export function formatTime(seconds = 0) {

    seconds = Math.max(
        0,
        Number(seconds) || 0
    );

    const h = Math.floor(
        seconds / 3600
    );

    const m = Math.floor(
        (seconds % 3600) / 60
    );

    const s = Math.floor(
        seconds % 60
    );

    // ----------------------------------------------------
    // HH:MM:SS
    // ----------------------------------------------------

    if (h > 0) {

        return `${h}:${
            String(m).padStart(2, "0")
        }:${
            String(s).padStart(2, "0")
        }`;
    }

    // ----------------------------------------------------
    // MM:SS
    // ----------------------------------------------------

    return `${m}:${
        String(s).padStart(2, "0")
    }`;
}

export function formatTimestamp(ts) {

    if (!ts) return "-";

    return new Date(ts * 1000)
        .toLocaleTimeString();
}

export function localTime() {

    return new Date()
        .toLocaleTimeString();
}

export function secondsSince(ts) {

    if (!ts) return 0;

    return now() - ts;
}

export function candleAge(candleTs) {

    return secondsSince(candleTs);
}

export default {

    now,

    uptime,

    timeAgo,

    isFresh,

    countdown,

    formatTime,

    formatTimestamp,

    localTime,

    secondsSince,

    candleAge
};