const axios = require("axios");

// JSearch's real-world latency (especially for num_pages > 1, which fetches
// multiple concatenated batches server-side) regularly runs close to 8s, so a
// tighter timeout caused false-positive 504s during live testing.
const DEFAULT_TIMEOUT_MS = 15000;

function isRetryable(error) {

    if (!error) {
        return false;
    }

    if (["ECONNABORTED", "ETIMEDOUT", "ECONNRESET"].includes(error.code)) {
        return true;
    }

    if (!error.response) {
        return true;
    }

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
