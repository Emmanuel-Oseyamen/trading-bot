// ============================================================
// frontend/js/components/logs.js
// Institutional AI Intelligence Feed v4
// Command-Grade Commentary Engine
// ============================================================

export class LogsCard {

    constructor(containerId, store, bus) {

        this.container =
            document.getElementById(containerId);

        this.store = store;
        this.bus = bus;

        this.maxLogs = 5;
        this.logsBuffer = [];
        this.commentaryInterval = null;
        this.lastGeneratedMessage = null;

        this.currentBias = "neutral";
        this.typingSpeed = 14;

        this.logId = 0;

        if (!this.container) {
            console.error("[LogsCard] Container missing");
            return;
        }

        this.render();
        this.bindEvents();
        this.startAICommentaryEngine();
    }

    bindEvents() {

        this.bus.on("state:update", (snapshot) => {
            this.processSnapshot(snapshot);
        });

        this.bus.on("log:event", (log) => {
            this.updateLogs([log]);
        });
    }

    // ========================================================
    // AI ENGINE
    // ========================================================

    startAICommentaryEngine() {

        this.generateAndPushCommentary();

        this.commentaryInterval =
            setInterval(() => {
                this.generateAndPushCommentary();
            }, 7000);
    }

    generateAndPushCommentary() {

        const snapshot =
            this.store?.getSnapshot?.() || {};

        const commentary =
            this.generateAICommentary(snapshot);

        if (!commentary) return;

        if (commentary.message === this.lastGeneratedMessage) return;

        this.lastGeneratedMessage = commentary.message;

        this.updateLogs([commentary]);
    }

    generateAICommentary(state = {}) {

        const strategy = state.strategy || {};
        const risk = state.risk || {};

        const signal = String(strategy.signal_side || "").toUpperCase();
        const regime = String(strategy.regime || "").toUpperCase();

        const adx = Number(strategy.adx || 0);
        const volatility = Number(strategy.volatility || 0);
        const exposure = Number(risk.open_exposure || 0);

        const sweep = Boolean(strategy.sweep);
        const displacement = Boolean(strategy.displacement);

        if (signal === "LONG" && sweep && displacement && adx >= 25) {

            return {
                type: "bullish",
                message:
                    "Bullish displacement confirmed after liquidity sweep. Institutional long continuation probability rising."
            };
        }

        if (signal === "SHORT" && displacement && adx >= 25) {

            return {
                type: "bearish",
                message:
                    "Bearish expansion detected as downside liquidity accelerates under structural displacement."
            };
        }

        if (volatility < 0.8) {

            return {
                type: "neutral",
                message:
                    "Volatility compression detected. Waiting for expansion + displacement confirmation."
            };
        }

        if (exposure >= 0.75) {

            return {
                type: "risk",
                message:
                    "Exposure elevated. Risk engine tightening execution constraints."
            };
        }

        if (regime === "TREND") {

            return {
                type: "info",
                message:
                    "Trend regime stable. Momentum structure remains intact."
            };
        }

        if (regime === "RANGE") {

            return {
                type: "neutral",
                message:
                    "Range conditions active. Execution system prioritizing patience."
            };
        }

        return {
            type: "info",
            message:
                "Monitoring liquidity structure for high-confidence setups."
        };
    }

    // ========================================================
    // RENDER
    // ========================================================

    render() {

        this.container.innerHTML = `

            <div class="card logs-card institutional-logs">

                <!-- HEADER -->
                <div class="card-header">

                    <div class="card-title-group">

                        <div class="card-title">
                            <span class="status-dot green"></span>
                            Intelligence Feed
                        </div>

                        <div class="card-subtitle">
                            Autonomous institutional commentary stream
                        </div>

                    </div>

                    <div id="logs-feed-status" class="badge green">
                        LIVE STREAM
                    </div>

                </div>

                <!-- HERO (UPGRADED COMMAND CORE) -->
                <div class="logs-hero-core">

                    <div class="logs-core-left">

                        <div class="logs-core-label">
                            AI COMMENTARY ENGINE
                        </div>

                        <div class="logs-core-title">
                            Institutional Market Intelligence
                        </div>               

                    </div>

                    <div class="logs-core-right">

                        <div class="logs-core-pulse">
                            <div class="pulse-dot"></div>
                        </div>

                    </div>

                </div>

                <!-- MINI STATS -->
                <div class="mini-stat-grid logs-mini-grid">

                    <div class="mini-stat">
                        <div class="mini-stat-label">Active Logs</div>
                        <div id="logs-count" class="mini-stat-value">0</div>
                    </div>

                    <div class="mini-stat">
                        <div class="mini-stat-label">Market Bias</div>
                        <div id="logs-market-bias" class="mini-stat-value green">Neutral</div>
                    </div>

                    <div class="mini-stat">
                        <div class="mini-stat-label">Last Signal</div>
                        <div id="logs-last-signal" class="mini-stat-value">---</div>
                    </div>

                    <div class="mini-stat">
                        <div class="mini-stat-label">Engine Status</div>
                        <div id="logs-engine-status" class="mini-stat-value green">Active</div>
                    </div>

                </div>

                <!-- FEED -->
                <div id="logs-feed" class="logs-feed"></div>

            </div>
        `;

        this.logsEl =
            this.container.querySelector("#logs-feed");

        this.logsCountEl =
            this.container.querySelector("#logs-count");

        this.logsSummaryEl =
            this.container.querySelector("#logs-hero-summary");
    }

    updateLogs(newLogs = []) {

        const normalized =
            newLogs.map(l =>
                typeof l === "string"
                    ? { type: "info", message: l }
                    : l
            );

        normalized.forEach(log => {

            this.logsBuffer.push(log);

            if (this.logsBuffer.length > this.maxLogs) {
                this.logsBuffer.shift();
            }
        });

        this.renderLogs();
    }

    typeText(
        element,
        text
    ) {

        let i = 0;

        element.textContent = "";

        const interval =
            setInterval(() => {

                element.textContent +=
                    text.charAt(i);

                i++;

                if (i >= text.length) {

                    clearInterval(
                        interval
                    );
                }

            }, this.typingSpeed);
    }

    renderLogs() {

        if (!this.logsEl) {
            return;
        }

        this.logsEl.innerHTML = "";

        // ============================================
        // CLUSTER LOGS
        // ============================================

        const groups = {};

        this.logsBuffer.forEach(log => {

            if (!groups[log.type]) {

                groups[log.type] = [];
            }

            groups[log.type].push(log);
        });

        Object.entries(groups)
            .reverse()
            .forEach(([type, logs]) => {

                const cluster =
                    document.createElement(
                        "div"
                    );

                cluster.className =
                    `log-cluster ${type}`;

                let title =
                    "INFO";

                if (type === "bullish")
                    title = "BULLISH";

                if (type === "bearish")
                    title = "BEARISH";

                if (type === "risk")
                    title = "RISK";

                if (type === "neutral")
                    title = "NEUTRAL";

                cluster.innerHTML = `

                    <div class="cluster-header">

                        <div class="cluster-title">

                            ${title}

                        </div>

                        <div class="cluster-count">

                            ${logs.length}

                        </div>

                    </div>

                `;

                logs
                    .slice()
                    .reverse()
                    .forEach(log => {

                        const div =
                            document.createElement(
                                "div"
                            );

                        let icon = "📡";
                        let accent = "log-info";

                        if (log.type === "bullish") {

                            icon = "🟢";
                            accent = "log-bullish";
                        }

                        if (log.type === "bearish") {

                            icon = "🔴";
                            accent = "log-bearish";
                        }

                        if (log.type === "risk") {

                            icon = "🛡";
                            accent = "log-risk";
                        }

                        if (log.type === "neutral") {

                            icon = "🟡";
                            accent = "log-neutral";
                        }

                        div.className =
                            `log-entry ${accent}`;

                        const time =
                            new Date()
                                .toLocaleTimeString();

                        div.innerHTML = `

                            <div class="tick-feed"></div>

                            <div class="log-icon">

                                ${icon}

                            </div>

                            <div class="log-body">

                                <div class="log-top">

                                    <div class="log-title">

                                        AI Signal

                                    </div>

                                    <div class="log-time">

                                        ${time}

                                    </div>

                                </div>

                                <div class="log-message"></div>

                            </div>
                        `;

                        cluster.appendChild(
                            div
                        );

                        requestAnimationFrame(() => {

                            div.classList.add(
                                "log-visible"
                            );
                        });

                        const msg =
                            div.querySelector(
                                ".log-message"
                            );
    
                        this.typeText(
                            msg,
                            log.message
                        );
                    });

                this.logsEl.appendChild(
                    cluster
                );
            });

        // ============================================
        // METRICS
        // ============================================

        if (this.logsCountEl) {

            this.logsCountEl.textContent =
                this.logsBuffer.length;
        }

        if (
            this.logsSummaryEl &&
            this.logsBuffer.length
        ) {

            this.logsSummaryEl.textContent =
                this.logsBuffer[
                    this.logsBuffer.length - 1
                ].message;
        }

        this.logsEl.scrollTop =
            this.logsEl.scrollHeight;
    }

    processSnapshot(snapshot = {}) {

        const strategy = snapshot.strategy || {};
        const signal = strategy.signal_side || "---";

        const biasEl =
            this.container.querySelector(
                "#logs-market-bias"
            );

        const signalEl =
            this.container.querySelector(
                "#logs-last-signal"
            );

        const hero =
            this.container.querySelector(
                ".logs-hero-core"
            );

        const s =
            String(signal).toUpperCase();

        // ============================================
        // BIAS
        // ============================================

        let bias = "Neutral";
        let cls = "yellow";
        let glow = "neutral";

        if (s === "LONG") {
 
            bias = "Bullish";
            cls = "green";
            glow = "bullish";
        }

        else if (s === "SHORT") {

            bias = "Bearish";
            cls = "red";
            glow = "bearish";
        }

        this.currentBias = glow;

        if (biasEl) {
 
            biasEl.textContent =
                bias;

            biasEl.className =
                `mini-stat-value ${cls}`;
        }

        if (signalEl) {

            signalEl.textContent =
                signal;
        }

        // ============================================
        // DYNAMIC GLOW
        // ============================================

        if (hero) {

            hero.classList.remove(
                "bias-bullish",
                "bias-bearish",
                "bias-neutral"
            );

            hero.classList.add(
                `bias-${glow}`
            );
        }
    }

    destroy() {

        if (this.commentaryInterval) {
            clearInterval(this.commentaryInterval);
        }
    }
}

export default LogsCard;