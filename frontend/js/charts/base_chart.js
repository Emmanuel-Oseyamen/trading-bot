// frontend/js/charts/base_chart.js
// ======================================================
// Institutional Base Chart Engine
// Dynamic-card compatible
// ======================================================

export default class BaseChart {

    constructor(target, config = {}) {

        // ==================================================
        // TARGET RESOLUTION
        // ==================================================

        this.canvas =
            typeof target === "string"
                ? document.getElementById(target)
                : target;

        // ==================================================
        // AUTO-CANVAS CREATION
        // ==================================================

        if (
            this.canvas &&
            this.canvas.tagName !== "CANVAS"
        ) {

            const existing =
                this.canvas.querySelector("canvas");

            if (existing) {

                this.canvas = existing;

            } else {

                const canvas =
                    document.createElement("canvas");

                canvas.className =
                    "dashboard-chart-canvas";

                this.canvas.appendChild(canvas);

                this.canvas = canvas;
            }
        }

        // ==================================================
        // VALIDATION
        // ==================================================

        if (!this.canvas) {

            console.warn(
                `[BaseChart] Target not found: ${target}`
            );

            return;
        }

        this.ctx =
            this.canvas.getContext("2d");

        if (!this.ctx) {

            console.error(
                "[BaseChart] Failed to get 2D context"
            );

            return;
        }

        this.chart = null;

        // ==================================================
        // CONFIG
        // ==================================================

        this.config = {

            type:
                config.type || "line",

            maxPoints:
                config.maxPoints || 200,

            tension:
                config.tension ?? 0.35,

            fill:
                config.fill ?? false,

            responsive: true,

            maintainAspectRatio: false,

            animate:
                config.animate ?? true,

            showLegend:
                config.showLegend ?? false,

            yGrid:
                config.yGrid ?? true,

            xGrid:
                config.xGrid ?? false,

            yTicks:
                config.yTicks ?? true,

            xTicks:
                config.xTicks ?? false,

            tooltip:
                config.tooltip ?? true,

            gradient:
                config.gradient ?? false,

            pointRadius:
                config.pointRadius ?? 0,

            borderWidth:
                config.borderWidth ?? 2,

            labels:
                config.labels || [],

            datasets:
                config.datasets || []
        };

        // ==================================================
        // RESIZE OBSERVER
        // ==================================================

        this.resizeObserver = null;

        this.create();
        this.observeResize();
    }

    // ======================================================
    // CREATE CHART
    // ======================================================

    create() {

        if (!window.Chart) {

            console.error(
                "[BaseChart] Chart.js missing"
            );

            return;
        }

        // ==================================================
        // DESTROY EXISTING
        // ==================================================

        if (this.chart) {

            this.chart.destroy();
        }

        // ==================================================
        // DATASETS
        // ==================================================

        const datasets =
            (this.config.datasets || []).map(ds => ({

                label:
                    ds.label || "",

                data:
                    ds.data || [],

                borderColor:
                    ds.borderColor || "#22c55e",

                backgroundColor:
                    this.config.gradient
                        ? this.buildGradient(
                            ds.borderColor || "#22c55e"
                        )
                        : (
                            ds.backgroundColor ||
                            "transparent"
                        ),

                tension:
                    this.config.tension,

                fill:
                    this.config.fill,

                borderWidth:
                    this.config.borderWidth,

                pointRadius:
                    this.config.pointRadius,

                pointHoverRadius: 4,

                cubicInterpolationMode:
                    "monotone"
            }));

        // ==================================================
        // CREATE
        // ==================================================

        try {

            this.chart =
                new window.Chart(
                    this.ctx,
                    {
                        type:
                            this.config.type,

                        data: {

                            labels:
                                this.config.labels,

                            datasets
                        },

                        options: {

                            responsive: true,

                            maintainAspectRatio: false,

                            resizeDelay: 100,

                            animation:
                                this.config.animate
                                    ? {
                                        duration: 450,
                                        easing:
                                            "easeOutQuart"
                                    }
                                    : false,

                            interaction: {
                                intersect: false,
                                mode: "index"
                            },

                            plugins: {

                                legend: {
                                    display:
                                        this.config.showLegend
                                },

                                tooltip: {

                                    enabled:
                                        this.config.tooltip,

                                    backgroundColor:
                                        "#020617",

                                    borderColor:
                                        "#1e293b",

                                    borderWidth: 1,

                                    titleColor:
                                        "#e2e8f0",

                                    bodyColor:
                                        "#cbd5e1",

                                    padding: 10,

                                    displayColors: false
                                }
                            },

                            scales: {

                                x: {

                                    display:
                                        this.config.xTicks,

                                    grid: {

                                        display:
                                            this.config.xGrid,

                                        color:
                                            "rgba(148,163,184,0.08)"
                                    },

                                    ticks: {
                                        color:
                                            "#94a3b8"
                                    }
                                },

                                y: {

                                    display:
                                        this.config.yTicks,

                                    grid: {

                                        display:
                                            this.config.yGrid,

                                        color:
                                            "rgba(148,163,184,0.08)"
                                    },

                                    ticks: {
                                        color:
                                            "#94a3b8"
                                    }
                                }
                            }
                        }
                    }
                );

            console.log(
                `[BaseChart] Created: ${this.canvas.id || "dynamic-canvas"}`
            );

        } catch (err) {

            console.error(
                "[BaseChart] Creation failed",
                err
            );
        }
    }

    // ======================================================
    // UPDATE
    // ======================================================

    update(labels, datasets) {

        if (!this.chart) return;

        this.chart.data.labels = labels;

        datasets.forEach((set, i) => {

            if (!this.chart.data.datasets[i]) {
                return;
            }

            this.chart.data.datasets[i].data =
                set.data;

            if (set.borderColor) {

                this.chart.data.datasets[i]
                    .borderColor =
                        set.borderColor;

                if (this.config.gradient) {

                    this.chart.data.datasets[i]
                        .backgroundColor =
                            this.buildGradient(
                                set.borderColor
                            );
                }
            }
        });

        this.chart.update("none");
    }

    // ======================================================
    // PUSH
    // ======================================================

    push(label, values = []) {

        if (!this.chart) return;

        this.chart.data.labels.push(label);

        values.forEach((v, i) => {

            const ds =
                this.chart.data.datasets[i];

            if (!ds) return;

            ds.data.push(v);

            if (
                ds.data.length >
                this.config.maxPoints
            ) {

                ds.data.shift();
            }
        });

        if (
            this.chart.data.labels.length >
            this.config.maxPoints
        ) {

            this.chart.data.labels.shift();
        }

        this.chart.update("none");
    }

    // ======================================================
    // CLEAR
    // ======================================================

    clear() {

        if (!this.chart) return;

        this.chart.data.labels = [];

        this.chart.data.datasets.forEach(ds => {
            ds.data = [];
        });

        this.chart.update("none");
    }

    // ======================================================
    // RESIZE OBSERVER
    // ======================================================

    observeResize() {

        if (!window.ResizeObserver) {
            return;
        }

        let resizeFrame = null;

        this.resizeObserver =
            new ResizeObserver(() => {

                if (!this.chart) {
                    return;
                }

                cancelAnimationFrame(
                    resizeFrame
                );

                resizeFrame =
                    requestAnimationFrame(() => {

                        try {

                            this.chart.resize();

                        } catch (err) {

                            console.error(
                                "[BaseChart] Resize failed",
                                err
                            );
                        }
                    });
            });

        // =========================================
        // OBSERVE WRAPPER, NOT CANVAS PARENT LOOP
        // =========================================

        const wrapper =
            this.canvas.closest(
                ".chart-container"
            ) ||
            this.canvas.parentElement;

        if (wrapper) {

            this.resizeObserver.observe(
                wrapper
            );
        }

        }


    // ======================================================
    // DESTROY
    // ======================================================

    destroy() {

        if (this.resizeObserver) {

            this.resizeObserver.disconnect();
        }

        if (this.chart) {

            this.chart.destroy();
        }

        this.chart = null;
    }

    // ======================================================
    // GRADIENT
    // ======================================================

    buildGradient(color) {

        const gradient =
            this.ctx.createLinearGradient(
                0,
                0,
                0,
                this.canvas.height
            );

        gradient.addColorStop(
            0,
            this.hexToRGBA(color, 0.35)
        );

        gradient.addColorStop(
            1,
            this.hexToRGBA(color, 0)
        );

        return gradient;
    }

    // ======================================================
    // HEX → RGBA
    // ======================================================

    hexToRGBA(hex, alpha = 1) {

        const bigint =
            parseInt(
                hex.replace("#", ""),
                16
            );

        const r =
            (bigint >> 16) & 255;

        const g =
            (bigint >> 8) & 255;

        const b =
            bigint & 255;

        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
}