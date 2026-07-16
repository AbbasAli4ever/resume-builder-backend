const createError = require("../validations/get-errors");
const { requestWithRetry } = require("./httpClient");

// Confirmed against the live API: JSearch's classic "/search" endpoint is not
// registered on this subscription — "/search-v2" is the real, active endpoint.
const JSEARCH_SEARCH_PATH = "/search-v2";

// JSearch returns results in batches of ~10 per underlying "page" and has no
// direct random-access page param on /search-v2 (it's cursor-based). We fake
// our own page/pageSize contract by requesting enough batches (num_pages) to
// cover the requested page, then slicing locally in the service.
const JSEARCH_RESULTS_PER_BATCH = 10;

// Cap how many batches we ever ask JSearch to concatenate. Upstream latency
// grows with num_pages, so this bounds the worst-case request time; deep
// pagination beyond it simply reports no further pages. 7 covers page 1 at the
// max pageSize (50 → 5 batches) plus the hasNextPage headroom batch.
const MAX_NUM_PAGES = 7;

// The upstream timeout MUST scale with num_pages: JSearch fetches num_pages
// concatenated batches server-side, so a timeout that's fine for 1 batch falsely
// times out at 5+. Budget a base plus a per-extra-batch allowance, capped. Paired
// with retry-on-timeout being disabled (httpClient.js) so a slow request gets one
// attempt with enough budget rather than two with too little.
// Sized from observed live latency (num_pages=5 ≈ 21s, num_pages=7 ≈ 33s) plus
// ~30-50% headroom for JSearch's variability, so a single attempt reliably fits.
const BASE_TIMEOUT_MS = 12000;
const PER_BATCH_TIMEOUT_MS = 5000;
const MAX_TIMEOUT_MS = 50000;

const EMPLOYMENT_TYPE_MAP = {
    FULLTIME: "FULLTIME",
    PARTTIME: "PARTTIME",
    CONTRACTOR: "CONTRACTOR",
    INTERN: "INTERN"
};

function computeNumPages(page, pageSize) {

    const minimalPages = Math.ceil((page * pageSize) / JSEARCH_RESULTS_PER_BATCH);

    // Fetch one extra batch of headroom so the service can honestly derive
    // hasNextPage instead of guessing at the boundary.
    return Math.min(minimalPages + 1, MAX_NUM_PAGES);

}

// Scale the request timeout to the number of batches JSearch will concatenate.
function computeTimeout(numPages) {
    return Math.min(
        BASE_TIMEOUT_MS + (numPages - 1) * PER_BATCH_TIMEOUT_MS,
        MAX_TIMEOUT_MS
    );
}

function buildHeaders() {

    const apiKey = process.env.RAPIDAPI_KEY;
    const apiHost = process.env.RAPIDAPI_HOST;

    if (!apiKey || !apiHost) {
        throw createError(503, "Job search is temporarily unavailable.");
    }

    return {
        "X-RapidAPI-Key": apiKey,
        "X-RapidAPI-Host": apiHost
    };

}

function buildBaseUrl() {
    return `https://${process.env.RAPIDAPI_HOST}${JSEARCH_SEARCH_PATH}`;
}

function buildQueryParams(params) {

    const {
        query,
        location,
        employmentType,
        remote,
        experience,
        page,
        pageSize
    } = params;

    const jsearchParams = {
        query: location ? `${query} in ${location}` : query,
        num_pages: computeNumPages(page, pageSize)
    };

    if (employmentType && EMPLOYMENT_TYPE_MAP[employmentType]) {
        jsearchParams.employment_types = EMPLOYMENT_TYPE_MAP[employmentType];
    }

    if (remote === true) {
        jsearchParams.work_from_home = true;
    }

    if (experience) {
        jsearchParams.job_requirements = experience;
    }

    return jsearchParams;

}

function translateError(error) {

    const status = error.response?.status;

    if (status === 401 || status === 403) {
        return createError(503, "Job search is temporarily unavailable.");
    }

    if (status === 429) {
        return createError(429, "Job search provider rate limit reached. Please try again shortly.");
    }

    if (status >= 500) {
        return createError(502, "Job search provider is currently unavailable.");
    }

    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        return createError(504, "Job search request timed out.");
    }

    return createError(502, "Unable to fetch job search results at this time.");

}

async function searchJobs(params) {

    const headers = buildHeaders();
    const queryParams = buildQueryParams(params);

    let response;

    try {
        response = await requestWithRetry(
            {
                method: "GET",
                url: buildBaseUrl(),
                headers,
                params: queryParams
            },
            {
                // Timeout scales with how many batches JSearch will concatenate.
                timeoutMs: computeTimeout(queryParams.num_pages),
                retries: 1
            }
        );
    } catch (error) {
        console.error("JSearch provider request failed:", {
            status: error.response?.status,
            code: error.code
        });
        throw translateError(error);
    }

    const jobs = response?.data?.data?.jobs;

    if (!Array.isArray(jobs)) {
        throw createError(502, "Unexpected response from job search provider.");
    }

    return jobs;

}

module.exports = {
    searchJobs
};
