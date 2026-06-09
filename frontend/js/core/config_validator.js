import { CONFIG_CONTRACT } from "../../shared/config.contract.js";

export function validateConfig() {

    const issues = [];

    if (!CONFIG_CONTRACT.symbol) {
        issues.push("Missing symbol");
    }

    if (CONFIG_CONTRACT.candle_interval_seconds <= 0) {
        issues.push("Invalid candle interval");
    }

    if (!CONFIG_CONTRACT.supported_timeframes.includes(CONFIG_CONTRACT.default_timeframe)) {
        issues.push("Default timeframe not in supported list");
    }

    return {
        valid: issues.length === 0,
        issues
    };
}