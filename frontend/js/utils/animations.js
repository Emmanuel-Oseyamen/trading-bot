// =========================================================
// animations.js
// High-performance realtime dashboard animations
// =========================================================

import { clamp } from "./math.js";

export function animateValue(
    element,
    start,
    end,
    duration = 1000,
    formatter = null
) {

    if (!element) {
        return;
    }

    start = Number(start) || 0;
    end = Number(end) || 0;

    const startTime = performance.now();

    function update(now) {

        const progress = Math.min(
            (now - startTime) / duration,
            1
        );

        const value =
            start +
            (end - start) * progress;

        element.textContent =
            formatter
                ? formatter(value)
                : value.toFixed(2);

        if (progress < 1) {

            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

// ============================================================
// FADE IN
// ============================================================

export function fadeIn(
    element,
    duration = 300
) {

    if (!element) {
        return;
    }

    element.style.opacity = 0;

    element.style.transition =
        `opacity ${duration}ms ease`;

    requestAnimationFrame(() => {

        element.style.opacity = 1;
    });
}

// ============================================================
// FADE OUT
// ============================================================

export function fadeOut(
    element,
    duration = 300
) {

    if (!element) {
        return;
    }

    element.style.transition =
        `opacity ${duration}ms ease`;

    element.style.opacity = 0;
}

// ============================================================
// PULSE
// ============================================================

export function pulse(element) {

    if (!element) {
        return;
    }

    element.classList.remove("pulse");

    void element.offsetWidth;

    element.classList.add("pulse");
}

// =========================================================
// FLASH
// =========================================================

export function flash(
    element,
    color = "rgba(239,68,68,0.25)",
    duration = 700
) {

    if (!element) return;

    const original = element.style.background;

    element.style.transition =
        `background ${duration}ms ease`;

    element.style.background = color;

    setTimeout(() => {
        element.style.background = original;
    }, duration);
}

// =========================================================
// SHAKE
// =========================================================

export function shake(
    element,
    duration = 400
) {

    if (!element) return;

    element.animate(
        [
            { transform: "translateX(0)" },
            { transform: "translateX(-6px)" },
            { transform: "translateX(6px)" },
            { transform: "translateX(-4px)" },
            { transform: "translateX(4px)" },
            { transform: "translateX(0)" }
        ],
        {
            duration,
            easing: "ease-in-out"
        }
    );
}

// =========================================================
// STAGGER CHILDREN
// =========================================================

export function staggerChildren(
    container,
    delay = 80
) {

    if (!container) return;

    [...container.children].forEach(
        (child, index) => {

            child.style.opacity = 0;
            child.style.transform =
                "translateY(8px)";

            setTimeout(() => {

                child.style.transition =
                    "all 400ms ease";

                child.style.opacity = 1;

                child.style.transform =
                    "translateY(0px)";

            }, index * delay);
        }
    );
}

// =========================================================
// EASING
// =========================================================

export function easeOutCubic(x) {

    return 1 - Math.pow(1 - x, 3);
}

// =========================================================
// EXPORT DEFAULT
// =========================================================

export default {

    animateValue,

    fadeIn,

    fadeOut,

    pulse,

    flash,

    shake,

    staggerChildren,

    easeOutCubic
};