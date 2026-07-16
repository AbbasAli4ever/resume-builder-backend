const DEFAULT_TTL_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 1000;

class JobsCache {

    constructor(defaultTtlMs = DEFAULT_TTL_MS, maxEntries = MAX_ENTRIES) {
        this.store = new Map();
        this.defaultTtlMs = defaultTtlMs;
        this.maxEntries = maxEntries;
    }

    async get(key) {

        const entry = this.store.get(key);

        if (!entry) {
            return undefined;
        }

        if (Date.now() > entry.expiresAt) {
            this.store.delete(key);
            return undefined;
        }

        return entry.value;

    }

    async set(key, value, ttlMs = this.defaultTtlMs) {

        if (this.store.size >= this.maxEntries && !this.store.has(key)) {
            const oldestKey = this.store.keys().next().value;
            this.store.delete(oldestKey);
        }

        this.store.set(key, {
            value,
            expiresAt: Date.now() + ttlMs
        });

    }

    async delete(key) {
        this.store.delete(key);
    }

    async clear() {
        this.store.clear();
    }

}

module.exports = new JobsCache();
module.exports.JobsCache = JobsCache;
