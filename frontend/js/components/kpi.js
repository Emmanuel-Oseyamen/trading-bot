// frontend/js/components/kpi.js
// =====================================================
// Minimal KPI Engine
// Safe DOM-aware implementation
// =====================================================

import store from '../core/state.js';
import { animateValue } from '../utils/animations.js';

export class KPI {

    constructor() {

        // =================================================
        // OPTIONAL DOM REFERENCES
        // =================================================

        this.balanceEl =
            document.getElementById('kpi_balance');

        this.equityEl =
            document.getElementById('kpi_equity');

        this.pnlEl =
            document.getElementById('kpi_pnl');

        this.regimeEl =
            document.getElementById('kpi_regime');

        this.priceEl =
            document.getElementById('kpi_price');

        this.lastBalance = 0;

        // =================================================
        // NO KPI UI PRESENT
        // =================================================

        if (
            !this.balanceEl &&
            !this.equityEl &&
            !this.pnlEl &&
            !this.regimeEl &&
            !this.priceEl
        ) {

            console.warn(
                '[KPI] No KPI DOM elements found — running headless'
            );

            return;
        }

        this.bindStore();
    }

    // =====================================================
    // STORE BINDING
    // =====================================================

    bindStore() {

        store.onAll((state) => {

            try {

                const baseBalance =
                    state.initial_balance ??
                    state.balance ??
                    0;

                const equity =
                    state.equity ??
                    baseBalance;

                const pnl =
                    equity - baseBalance;

                const pnlPct =
                    baseBalance
                        ? (pnl / baseBalance) * 100
                        : 0;

                // =========================================
                // BALANCE
                // =========================================

                if (this.balanceEl) {

                    animateValue(
                        this.balanceEl,
                        this.lastBalance,
                        state.balance ?? 0
                    );

                    this.lastBalance =
                        state.balance ?? 0;
                }

                // =========================================
                // EQUITY
                // =========================================

                if (this.equityEl) {

                    this.equityEl.innerHTML = `
                        ${equity.toFixed(2)}
                        <br>
                        <small class="${
                            pnl >= 0
                                ? 'green'
                                : 'red'
                        }">
                            ${
                                pnl >= 0 ? '+' : ''
                            }${pnl.toFixed(2)}
                            (${pnlPct.toFixed(2)}%)
                        </small>
                    `;
                }

                // =========================================
                // PNL
                // =========================================

                if (this.pnlEl) {

                    this.pnlEl.innerHTML = `
                        <span class="${
                            pnl >= 0
                                ? 'green'
                                : 'red'
                        }">
                            ${
                                pnl >= 0 ? '+' : ''
                            }${pnl.toFixed(2)}
                        </span>

                        <br>

                        <small>
                            ${pnlPct.toFixed(2)}%
                        </small>
                    `;
                }

                // =========================================
                // REGIME
                // =========================================

                if (this.regimeEl) {

                    const regime =
                        state.strategy?.regime ??
                        state.regime ??
                        'NEUTRAL';

                    this.regimeEl.textContent =
                        regime;

                    this.regimeEl.className =
                        'badge ' +
                        (
                            regime === 'TREND'
                                ? 'trend'
                                : regime === 'RANGE'
                                    ? 'range'
                                    : 'neutral'
                        );
                }

                // =========================================
                // BTC PRICE
                // =========================================

                if (this.priceEl) {

                    const price =
                        state.price?.price;

                    this.priceEl.textContent =
                        price != null
                            ? Number(price).toFixed(2)
                            : '-';
                }

            } catch (err) {

                console.error(
                    '[KPI UPDATE ERROR]',
                    err
                );
            }
        });
    }
}

export default KPI;