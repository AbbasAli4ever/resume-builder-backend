const defaultProvider = require("../providers/jSearchProvider");
const defaultCache = require("../cache/jobsCache");
const { buildCacheKey } = require("../cache/cacheKey");
const { mapJSearchJobs } = require("../mappers/jobMapper");

class JobSearchService {

    constructor(provider = defaultProvider, cache = defaultCache) {
        this.provider = provider;
        this.cache = cache;
    }

    async searchJobs(params) {

        const startedAt = Date.now();
        const cacheKey = buildCacheKey(params);

        const cached = await this.cache.get(cacheKey);

        if (cached) {
            console.log("Job search cache hit:", {
                query: params.query,
                location: params.location || null,
                executionTimeMs: Date.now() - startedAt
            });
            return cached;
        }

        const rawJobs = await this.provider.searchJobs(params);
        const allJobs = mapJSearchJobs(rawJobs);

        // The provider over-fetches by one extra batch of headroom (see
        // jSearchProvider.computeNumPages) so hasNextPage can be derived from
        // whether anything exists past this page's slice, not guessed at.
        const start = (params.page - 1) * params.pageSize;
        const end = start + params.pageSize;
        const jobs = allJobs.slice(start, end);

        const result = {
            data: jobs,
            pagination: {
                page: params.page,
                pageSize: params.pageSize,
                total: null,
                hasNextPage: allJobs.length > end
            }
        };

        await this.cache.set(cacheKey, result);

        console.log("Job search cache miss:", {
            query: params.query,
            location: params.location || null,
            executionTimeMs: Date.now() - startedAt
        });

        return result;

    }

}

module.exports = new JobSearchService();
module.exports.JobSearchService = JobSearchService;
