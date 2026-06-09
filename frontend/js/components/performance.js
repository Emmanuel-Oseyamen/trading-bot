// ============================================================
// frontend/js/components/performance.js
// Institutional Performance Intelligence Card v3
// ============================================================

export class PerformanceCard {

    constructor(containerId, store, bus) {

        this.container =
            document.getElementById(containerId);

        this.store = store;
        this.bus = bus;

        this.render();
        this.bindEvents();
    }

    bindEvents() {

        this.bus.on("state:update", () => this.update());
        this.bus.on("dashboard:refresh", () => this.update());
    }

    render() {

        if (!this.container) return;

        this.container.innerHTML = `

            <div class="card performance-card institutional-performance">

                <!-- HEADER -->
                <div class="card-header">

                    <div class="card-title-group">

                        <div class="card-title">
                            <span class="status-dot green"></span>
                            Performance Matrix
                        </div>

                        <div class="card-subtitle">
                            Execution analytics • Tier profitability • System efficiency
                        </div>

                    </div>

                    <div id="performance-health" class="badge green">
                        OPTIMAL
                    </div>

                </div>

                <!-- HERO COMMAND CENTER -->
                <div class="performance-hero">

                    <div class="performance-hero-main">

                        <div class="performance-hero-label">
                            NET PORTFOLIO PnL
                        </div>

                        <div id="performance-total-pnl" class="performance-hero-value green">
                            +0.00
                        </div>

                        <div id="performance-summary" class="performance-hero-summary">
                            Awaiting execution flow
                        </div>

                    </div>

                    <div class="performance-hero-side">

                        <div class="performance-winrate-box">

                            <div id="performance-winrate" class="performance-winrate-value">
                                0%
                            </div>

                            <div class="performance-winrate-label">
                                WIN RATE
                            </div>

                        </div>

                    </div>

                </div>

                <!-- MINI STATS -->
                <div class="mini-stat-grid performance-mini-grid">

                    <div class="mini-stat">
                        <div class="mini-stat-label">Total Trades</div>
                        <div id="performance-total-trades" class="mini-stat-value">0</div>
                    </div>

                    <div class="mini-stat">
                        <div class="mini-stat-label">Winning Tiers</div>
                        <div id="performance-winning-tiers" class="mini-stat-value green">0</div>
                    </div>

                    <div class="mini-stat">
                        <div class="mini-stat-label">Best Tier</div>
                        <div id="performance-best-tier" class="mini-stat-value">---</div>
                    </div>

                    <div class="mini-stat">
                        <div class="mini-stat-label">Efficiency</div>
                        <div id="performance-efficiency" class="mini-stat-value">Stable</div>
                    </div>

                </div>

                <!-- TABLE -->
                <div class="card-body performance-body">

                    <div class="table-wrapper performance-wrapper">

                        <table class="performance-table">

                            <thead>
                                <tr>
                                    <th>Tier</th>
                                    <th>Trades</th>
                                    <th>Winrate</th>
                                    <th>PnL</th>
                                </tr>
                            </thead>

                            <tbody id="performance-table-body"></tbody>

                        </table>

                    </div>

                </div>

            </div>
        `;

        this.container.style.height = "520px";
        this.container.style.overflow = "hidden";

        this.tableBody =
            this.container.querySelector("#performance-table-body");

        this.totalPnlEl =
            this.container.querySelector("#performance-total-pnl");

        this.summaryEl =
            this.container.querySelector("#performance-summary");

        this.winrateEl =
            this.container.querySelector("#performance-winrate");

        this.totalTradesEl =
            this.container.querySelector("#performance-total-trades");

        this.winningTiersEl =
            this.container.querySelector("#performance-winning-tiers");

        this.bestTierEl =
            this.container.querySelector("#performance-best-tier");

        this.efficiencyEl =
            this.container.querySelector("#performance-efficiency");

        this.healthEl =
            this.container.querySelector("#performance-health");

        this.update();
    }

    update() {

        if (!this.tableBody) return;

        const snapshot = this.store.getSnapshot();
        const performance = snapshot.performance || {};
        const entries = Object.entries(performance);

        let html = "";

        let totalTrades = 0;
        let totalWins = 0;
        let totalPnl = 0;

        let winningTiers = 0;
        let bestTier = "---";
        let bestTierPnl = -Infinity;

        if (!entries.length) {

            this.tableBody.innerHTML = `
                <tr>
                    <td colspan="4">
                        <div class="chart-empty">
                            <div class="chart-empty-icon">📊</div>
                            <div class="chart-empty-text">
                                Performance will appear once execution begins
                            </div>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        entries.forEach(([tier, data]) => {

            const trades = Number(data.trades || 0);
            const wins = Number(data.wins || 0);
            const pnl = Number(data.pnl || 0);

            const winrate =
                trades > 0
                    ? ((wins / trades) * 100)
                    : 0;

            totalTrades += trades;
            totalWins += wins;
            totalPnl += pnl;

            if (pnl > 0) winningTiers++;

            if (pnl > bestTierPnl) {
                bestTierPnl = pnl;
                bestTier = tier;
            }

            const pnlClass = pnl >= 0 ? "green" : "red";
            const rowClass = pnl >= 0 ? "tier-positive" : "tier-negative";

            html += `
                <tr class="${rowClass}">
                    <td>
                        <div class="tier-cell">
                            <span class="status-dot ${pnl >= 0 ? "green" : "red"}"></span>
                            ${tier}
                        </div>
                    </td>

                    <td>${trades}</td>

                    <td>
                        <span class="badge ${winrate >= 50 ? "green" : "red"}">
                            ${winrate.toFixed(1)}%
                        </span>
                    </td>

                    <td class="${pnlClass}">
                        ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}
                    </td>
                </tr>
            `;
        });

        this.tableBody.innerHTML = html;

        const overallWinrate =
            totalTrades > 0
                ? (totalWins / totalTrades) * 100
                : 0;

        if (this.totalPnlEl) {

            this.totalPnlEl.textContent =
                `${totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)}`;

            this.totalPnlEl.className =
                `performance-hero-value ${totalPnl >= 0 ? "green" : "red"}`;
        }

        if (this.winrateEl) {
            this.winrateEl.textContent =
                `${overallWinrate.toFixed(0)}%`;
        }

        if (this.summaryEl) {

            this.summaryEl.textContent =
                overallWinrate >= 70
                    ? "Exceptional execution consistency"
                    : overallWinrate >= 55
                        ? "Strong institutional edge detected"
                        : overallWinrate >= 45
                            ? "Balanced performance regime"
                            : "Execution efficiency under pressure";
        }

        if (this.totalTradesEl)
            this.totalTradesEl.textContent = totalTrades;

        if (this.winningTiersEl)
            this.winningTiersEl.textContent = winningTiers;

        if (this.bestTierEl)
            this.bestTierEl.textContent = bestTier;

        if (this.efficiencyEl) {

            this.efficiencyEl.textContent =
                overallWinrate >= 70
                    ? "Elite"
                    : overallWinrate >= 55
                        ? "Strong"
                        : overallWinrate >= 45
                            ? "Balanced"
                            : "Weak";
        }

        if (this.healthEl) {

            if (overallWinrate >= 70) {
                this.healthEl.textContent = "OPTIMAL";
                this.healthEl.className = "badge green";
            } else if (overallWinrate >= 50) {
                this.healthEl.textContent = "STABLE";
                this.healthEl.className = "badge yellow";
            } else {
                this.healthEl.textContent = "DEGRADED";
                this.healthEl.className = "badge red";
            }
        }
    }
}

export default PerformanceCard;