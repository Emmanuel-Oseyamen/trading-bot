import { CONFIG_CONTRACT } from "../../shared/config.contract.js";

const UI_CONFIG = {

    SYMBOL: CONFIG_CONTRACT.symbol,

    TIMEFRAMES: CONFIG_CONTRACT.supported_timeframes,

    DEFAULT_TIMEFRAME: CONFIG_CONTRACT.default_timeframe,

    EQUITY_CHART_OPTIONS: {
        type: 'line',
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { display: false },
                y: {
                    grid: { color: '#1e293b' },
                    ticks: { color: '#94a3b8' }
                }
            }
        }
    },

    EXPOSURE_CHART_OPTIONS: {
        type: 'doughnut',
        options: {
            responsive: true,
            plugins: {
                legend: { display: false }
            }
        }
    },

    MAX_LOGS: 200,
    MAX_DECISIONS: 50,
    MAX_COMMENTARY_LINES: 100,

    ANIMATION_ENABLED: true,
    DARK_MODE: true,
    GRID_OPACITY: 0.03
};

export default UI_CONFIG;