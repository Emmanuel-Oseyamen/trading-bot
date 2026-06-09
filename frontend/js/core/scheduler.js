// frontend/js/core/scheduler.js
// ==============================================
// Advanced Scheduler
// Allows repeated or delayed tasks with pause/resume
// ==============================================

class Scheduler {
    constructor() {
        this.tasks = new Map();
    }

    /**
     * Add a repeating task
     * @param {string} id
     * @param {Function} callback
     * @param {number} intervalMs
     */
    add(id, callback, intervalMs) {
        if (this.tasks.has(id)) {
            this.remove(id);
        }

        let active = true;
        const run = async () => {
            while (active) {
                try {
                    await callback();
                } catch (err) {
                    console.error(`[Scheduler] Task "${id}" error:`, err);
                }
                await this.sleep(intervalMs);
            }
        };

        const taskPromise = run();
        this.tasks.set(id, { stop: () => (active = false), promise: taskPromise });
    }

    /**
     * Stop a scheduled task
     * @param {string} id
     */
    remove(id) {
        const task = this.tasks.get(id);
        if (task) {
            task.stop();
            this.tasks.delete(id);
        }
    }

    /**
     * Clear all tasks
     */
    clearAll() {
        for (const id of this.tasks.keys()) {
            this.remove(id);
        }
    }

    sleep(ms) {
        return new Promise((res) => setTimeout(res, ms));
    }
}

// Export singleton
export default new Scheduler();