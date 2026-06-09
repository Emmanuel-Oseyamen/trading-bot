// ======================================================
// EXCHANGE-STYLE BTC PRICE CHART
// MULTI-TIMEFRAME VERSION
// ======================================================

import store from '../core/state.js';

export class PriceChart {

    constructor(containerId = 'price-card') {

        this.container =
            document.getElementById(containerId);

        if (!this.container) {
            console.error('[PriceChart] Container missing');
            return;
        }

        // ==================================================
        // STATE
        // ==================================================

        this.currentTf = '1m';

        this.tfMap = {
            '1m': 1,
            '5m': 5,
            '15m': 15,
            '1h': 60
        };

        this.rawCandles = [];

        // ==================================================
        // UI
        // ==================================================

        this.container.innerHTML = `

            <div class="exchange-chart-card">

                <!-- TOP INFO -->

                <div class="exchange-header">

                    <div class="price-section">

                        <div
                            id="live-price"
                            class="exchange-price"
                        >
                            $0.00
                        </div>

                        <div
                            id="signal-strength"
                            class="signal-strength"
                        >
                            Strength 0%
                        </div>

                        <div
                            id="live-change"
                            class="exchange-change green"
                        >
                            +0.00%
                        </div>

                        <div
                            id="session-range"
                            class="session-range"
                        >
                            H: -- | L: --
                        </div>

                    </div>

                    <div class="price-header-right">

                        <div
                            id="candle-countdown"
                            class="countdown-badge"
                        >
                            00:00
                        </div>

                        <div
                            id="ma-signal"
                            class="signal-badge neutral"
                        >
                            NEUTRAL
                        </div>

                    </div>

                </div>

                <!-- TIMEFRAME BAR -->

                <div class="timeframe-bar">

                    <button
                        class="tf-btn active"
                        data-tf="1m"
                    >
                        1M
                    </button>

                    <button
                        class="tf-btn"
                        data-tf="5m"
                    >
                        5M
                    </button>

                    <button
                        class="tf-btn"
                        data-tf="15m"
                    >
                        15M
                    </button>

                    <button
                        class="tf-btn"
                        data-tf="1h"
                    >
                        1H
                    </button>

                </div>

                <!-- INDICATOR BAR -->

                <div class="indicator-bar">

                    <div
                        id="trend-ribbon"
                        class="trend-ribbon neutral"
                    >
                        NEUTRAL
                    </div>

                    <span class="indicator-tag">
                        MA9
                    </span>

                    <span class="indicator-tag">
                        MA21
                    </span>

                </div>

                <!-- CHART -->

                <!-- OHLC PANEL -->

                <div
                    id="ohlc-panel"
                    class="ohlc-panel"
                >
                    O: -- H: -- L: -- C: --
                </div>

                <!-- CHART -->

                <div
                    id="tv-chart"
                    class="tv-chart"
                ></div>

            </div>
        `;

        this.chartContainer =
            document.getElementById('tv-chart');

        // ==================================================
        // CHART
        // ==================================================

        this.chart =
            LightweightCharts.createChart(
                this.chartContainer,
                {

                    width:
                        this.chartContainer.clientWidth,

                    height: 520,

                    layout: {

                        background: {
                            color: '#0b1120'
                        },

                        textColor: '#64748b',

                        fontSize: 11,

                        fontFamily:
                            'Inter, Arial'
                    },

                    grid: {

                        vertLines: {
                            color:
                                'rgba(255,255,255,0.025)'
                        },

                        horzLines: {
                            color:
                                'rgba(255,255,255,0.025)'
                        }
                    },

                    rightPriceScale: {

                        borderVisible: false,

                        scaleMargins: {

                            top: 0.08,
                            bottom: 0.08
                        }
                    },

                    timeScale: {

                        borderVisible: false,

                        timeVisible: true,

                        secondsVisible: false,

                        rightOffset: 6,

                        barSpacing: 14
                    },

                    crosshair: {

                        vertLine: {

                            color:
                                'rgba(255,255,255,0.15)',

                            width: 1,

                            style: 2
                        },

                        horzLine: {

                            color:
                                'rgba(255,255,255,0.15)',

                            width: 1,

                            style: 2
                        }
                    }
                }
            );

        this.chart.subscribeCrosshairMove(
            (param) => {

                if (
                    !param ||
                    !param.time ||
                    !this.ohlcEl
                ) {
                    return;
                }

                const candle =
                    param.seriesData.get(
                        this.candleSeries
                    );

                if (!candle) {
                    return;
                }

                this.ohlcEl.innerHTML = `

                    O:
                    ${candle.open.toFixed(2)}

                    H:
                    ${candle.high.toFixed(2)}

                    L:
                    ${candle.low.toFixed(2)}

                    C:
                    ${candle.close.toFixed(2)}
                `;
            }
        );

        // ==================================================
        // CANDLES
        // ==================================================

        this.candleSeries =
            this.chart.addSeries(
                LightweightCharts.CandlestickSeries,
                {

                    upColor: '#22c55e',
                    downColor: '#ef4444',

                    borderVisible: false,

                    wickUpColor: '#22c55e',
                    wickDownColor: '#ef4444',

                    priceLineVisible: true,

                    lastValueVisible: true,

                    priceLineColor: '#60a5fa',

                    priceLineWidth: 1,

                    priceLineStyle: 2
                }
            );

        // ==================================================
        // MA FAST
        // ==================================================

        this.maFast =
            this.chart.addSeries(
                LightweightCharts.LineSeries,
                {

                    color:
                        'rgba(96,165,250,0.9)',

                    lineWidth: 1.5,

                    priceLineVisible: false,

                    lastValueVisible: false
                }
            );

        // ==================================================
        // MA SLOW
        // ==================================================

        this.maSlow =
            this.chart.addSeries(
                LightweightCharts.LineSeries,
                {

                    color:
                        'rgba(253,224,71,0.6)',

                    lineWidth: 1.5,

                    priceLineVisible: false,

                    lastValueVisible: false
                }
            );

        // ==================================================
        // TIMEFRAME BUTTONS
        // ==================================================

        this.bindTimeframes();

        this.priceEl =
            document.getElementById(
                "live-price"
            );

        this.strengthEl =
            document.getElementById(
                "signal-strength"
            );

        this.changeEl =
            document.getElementById(
                "live-change"
            );

        this.rangeEl =
            document.getElementById(
                "session-range"
            );

        this.trendEl =
            document.getElementById(
                "trend-ribbon"
            );

        this.countdownEl =
            document.getElementById(
                "candle-countdown"
            );

        this.signalEl =
            document.getElementById(
                "ma-signal"
            );

        this.startCandleTimer();
 
        this.ohlcEl =
            document.getElementById(
                "ohlc-panel"
            );
        
        // ==================================================
        // RESIZE
        // ==================================================

        window.addEventListener(
            'resize',
            () => {

                this.chart.applyOptions({

                    width:
                        this.chartContainer.clientWidth
                });
            }
        );

        this.bindStore();

        console.log('[PriceChart] Ready');
    }

    // ======================================================
    // TIMEFRAME BUTTONS
    // ======================================================

    bindTimeframes() {

        const buttons =
            this.container.querySelectorAll('.tf-btn');

        buttons.forEach(btn => {

            btn.addEventListener(
                'click',
                () => {

                    buttons.forEach(b =>
                        b.classList.remove('active')
                    );

                    btn.classList.add('active');

                    this.currentTf =
                        btn.dataset.tf;

                    this.renderChart();
                }
            );
        });
    }

    // ======================================================
    // CANDLE COUNTDOWN
    // ======================================================

    startCandleTimer() {

        if (this._candleTimer) {
            clearInterval(this._candleTimer);
        }

        this._candleTimer = setInterval(() => {

            if (!this.countdownEl) {
                return;
            }

            const now = Math.floor(Date.now() / 1000);

            const tfSeconds = (this.tfMap?.[this.currentTf] || 1) * 60;

            const nextClose = Math.ceil(now / tfSeconds) * tfSeconds;

            const remaining = nextClose - now;

            const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
            const secs = String(remaining % 60).padStart(2, "0");

            this.countdownEl.textContent = `${mins}:${secs}`;

        }, 1000);
    }

    // ======================================================
    // MA SIGNAL
    // ======================================================

    updateMASignal(data) {

        if (!data || data.length < 25 || !this.signalEl) {
            return;
        }

        const fast = this.calculateMA(data, 9);
        const slow = this.calculateMA(data, 21);

        const lastFast = fast[fast.length - 1]?.value;
        const lastSlow = slow[slow.length - 1]?.value;

        if (lastFast > lastSlow) {

            this.signalEl.textContent = "BULL CROSS";
            this.signalEl.className = "signal-badge bullish";

        } else if (lastFast < lastSlow) {

            this.signalEl.textContent = "BEAR CROSS";
            this.signalEl.className = "signal-badge bearish";

        } else {

            this.signalEl.textContent = "NEUTRAL";
            this.signalEl.className = "signal-badge neutral";
        }

        this.trendEl.textContent =
            "BULLISH";

        this.trendEl.className =
            "trend-ribbon bullish";

        this.trendEl.textContent =
            "BEARISH";

        this.trendEl.className =
            "trend-ribbon bearish";

        this.trendEl.textContent =
            "NEUTRAL";

        this.trendEl.className =
            "trend-ribbon neutral";

        const strength = Math.min(
            100,
            Math.abs(
                (
                    (lastFast - lastSlow)
                    / lastSlow
                ) * 1000
            )
        );

        if (this.strengthEl) {

            this.strengthEl.textContent =
                `Strength ${strength.toFixed(0)}%`;
        }
    }

    flashPrice(direction) {

        if (!this.priceEl) {
            return;
        }

        this.priceEl.classList.remove(
            "flash-up",
            "flash-down"
        );

        void this.priceEl.offsetWidth;

        this.priceEl.classList.add(
            direction > 0
                ? "flash-up"
                : "flash-down"
        );
    }

    // ======================================================
    // AGGREGATE CANDLES
    // ======================================================

    aggregateCandles(data, multiplier) {

        if (multiplier === 1) {
            return data;
        }

        const grouped = [];

        for (
            let i = 0;
            i < data.length;
            i += multiplier
        ) {

            const slice =
                data.slice(
                    i,
                    i + multiplier
                );

            if (!slice.length) {
                continue;
            }

            grouped.push({

                time: slice[0].time,

                open: slice[0].open,

                high: Math.max(
                    ...slice.map(c => c.high)
                ),

                low: Math.min(
                    ...slice.map(c => c.low)
                ),

                close:
                    slice[slice.length - 1].close,
            });
        }

        return grouped;
    }

    // ======================================================
    // MOVING AVERAGE
    // ======================================================

    calculateMA(data, period) {

        return data.map(
            (candle, i, arr) => {

                const start =
                    Math.max(
                        0,
                        i - period + 1
                    );

                const slice =
                    arr.slice(
                        start,
                        i + 1
                    );

                const avg =
                    slice.reduce(
                        (sum, item) =>
                            sum + item.close,
                        0
                    ) / slice.length;

                return {

                    time: candle.time,

                    value: avg
                };
            }
        );
    }

    generateTradeMarkers(data) {

        const markers = [];

        for (
            let i = 21;
            i < data.length;
            i++
        ) {

            const prev =
                data[i - 1];

            const current =
                data[i];

            if (

                current.high >
                prev.high &&

                current.close <
                prev.high

            ) {

                markers.push({

                    time:
                        current.time,

                    position:
                        'belowBar',

                    color:
                        '#22c55e',

                    shape:
                        'arrowUp',

                    text: 'SWEEP ↑'
                });
            }

            if (

                current.low <
                prev.low &&

                current.close >
                prev.low

            ) {

                markers.push({

                    time:
                        current.time,

                    position:
                        'aboveBar',

                    color:
                        '#ef4444',

                    shape:
                        'arrowDown',

                    text: 'SWEEP ↓'
                });
            }
        }

        return markers;
    }

    // ======================================================
    // RENDER CHART
    // ======================================================

    renderChart() {

        if (!this.rawCandles.length) {
            return;
        }

        const multiplier =
            this.tfMap[this.currentTf];

        const aggregated =
            this.aggregateCandles(
                this.rawCandles,
                multiplier
            );

        const high =
            Math.max(
                ...aggregated.map(
                    c => c.high
                )
            );

        const low =
            Math.min(
                ...aggregated.map(
                    c => c.low
                )
            );

        if (this.rangeEl) {

            this.rangeEl.textContent =
                `H: ${high.toFixed(0)} | L: ${low.toFixed(0)}`;
        }

        this.candleSeries.setData(
            aggregated
        );

        this.maFast.setData(
            this.calculateMA(
                aggregated,
                9
            )
        );

        this.maSlow.setData(
            this.calculateMA(
                aggregated,
                21
            )
        );

        this.chart.timeScale()
            .fitContent();

        this.updateMASignal(
            aggregated
        );
    }

    // ======================================================
    // STORE
    // ======================================================

    bindStore() {

        store.onAll((state) => {

            try {

                const candles =
                    state?.candles ||
                    state?.market?.candles ||
                    [];

                const price =
                    state?.market?.price;

                // ==========================================
                // CANDLES
                // ==========================================

                if (
                    candles &&
                    candles.length > 0
                ) {

                    this.rawCandles = candles.map(c => {

                        const t = Number(c.time);

                        // if timestamp is in ms → convert
                        const time =
                            t > 10_000_000_000 ? Math.floor(t / 1000) : t;

                        return {
                            time,
                            open: Number(c.open),
                            high: Number(c.high),
                            low: Number(c.low),
                            close: Number(c.close)
                        };
                    });

                    this.renderChart();
                }

                // ==========================================
                // LIVE PRICE
                // ==========================================

                if (
                    price &&
                    this.rawCandles.length
                ) {

                    const priceEl =
                        document.getElementById(
                            'live-price'
                        );

                    if (priceEl) {

                        priceEl.textContent =
                            '$' +
                            Number(price)
                                .toLocaleString();
                    }

                    const last =
                        this.rawCandles[
                            this.rawCandles.length - 1
                        ];

                    const previous =
                        this.rawCandles[
                            this.rawCandles.length - 2
                        ];

                    if (
                        last &&
                        previous &&
                        this.changeEl
                    ) {

                        const diff =
                            last.close -
                            previous.close;

                        this.flashPrice(diff);

                        const pct =
                            (
                                diff /
                                previous.close
                            ) * 100;

                        const sign =
                            diff >= 0 ? "+" : "";

                        this.changeEl.textContent =
                            `${sign}${pct.toFixed(2)}%`;

                        this.changeEl.className =
                            pct >= 0
                                ? "exchange-change green"
                                : "exchange-change red";
                    }
                }

            } catch (err) {

                console.error(
                    '[PriceChart ERROR]',
                    err
                );
            }
        });
    }
}

export default PriceChart;