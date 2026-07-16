const axios = require("axios");

// Fallback only. Callers that know their request size (e.g. the JSearch provider,
// whose latency scales with num_pages) should pass an explicit, scaled timeoutMs.
const DEFAULT_TIMEOUT_MS = 15000;

function isRetryable(error) {

    if (!error) {
        return false;
    }

    // Do NOT retry timeouts. A timeout means the request was already slow (for
    // JSearch, large num_pages concatenates many batches upstream); retrying just
    // doubles the wait. Slow requests are handled with a single, generously-scaled
    // timeout instead (see computeTimeout in jSearchProvider.js).
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        return false;
    }

    // Connection reset — transient, cheap to retry once.
    if (error.code === "ECONNRESET") {
        return true;
    }

    // No response received at all (other network-level failures).
    if (!error.response) {
        return true;
    }

    // Upstream server errors.
    return error.response.status >= 500;

}

async function requestWithRetry(config, { timeoutMs = DEFAULT_TIMEOUT_MS, retries = 1 } = {}) {

    let attempt = 0;
    let lastError;

    while (attempt <= retries) {

        try {
            return await axios({ ...config, timeout: timeoutMs });
        } catch (error) {

            lastError = error;

            if (attempt < retries && isRetryable(error)) {
                attempt += 1;
                continue;
            }

            throw error;

        }

    }

    throw lastError;

}

module.exports = {
    requestWithRetry,
    isRetryable,
    DEFAULT_TIMEOUT_MS
};
