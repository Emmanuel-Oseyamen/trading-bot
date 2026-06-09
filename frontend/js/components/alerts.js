// frontend/js/components/alerts.js
// ==============================================
// Alerts Component
// Displays system-level warnings, kill switches, and risk alerts
// ==============================================

import store from '../core/store.js';

class Alerts {
    constructor() {
        this.alertBarEl = document.getElementById('alert_bar');
        this.killSwitchEl = document.getElementById('kill_switch');
        this.riskStatusEl = document.getElementById('risk_status');

        this.bindStore();
    }

    bindStore() {
        store.onAll((state) => {
            // 🔴 Trading Disabled Alerts
            const tradingEnabled = state.trading_enabled ?? true;
            const disableReason = state.disable_reason ?? 'Trading disabled';

            if (!tradingEnabled) {
                this.alertBarEl.style.display = 'block';
                this.alertBarEl.textContent = `🚨 ${disableReason}`;
            } else {
                this.alertBarEl.style.display = 'none';
            }

            // ⚠️ Kill Switch
            const killSwitchActive = state.risk?.enabled ?? false;
            this.killSwitchEl.textContent = killSwitchActive ? 'OFF' : 'ON';
            this.killSwitchEl.className = killSwitchActive ? 'green' : 'red';

            // 🛡 Risk Engine Status
            const riskActive = state.risk?.enabled ?? false;
            this.riskStatusEl.textContent = riskActive ? 'ACTIVE' : 'STOPPED';
            this.riskStatusEl.className = riskActive ? 'green' : 'red';
        });
    }
}

// Export singleton
export default new Alerts();