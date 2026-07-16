const crypto = require("crypto");

function buildFallbackId(raw) {

    const seed = `${raw.job_title || ""}|${raw.employer_name || ""}|${raw.job_apply_link || ""}`;

    return crypto.createHash("sha1").update(seed).digest("hex");

}

function buildLocation(raw) {

    const parts = [raw.job_city, raw.job_state, raw.job_country].filter(Boolean);

    return parts.length ? parts.join(", ") : null;

}

function mapJSearchJob(raw) {

    if (!raw || typeof raw !== "object") {
        return null;
    }

    return {
        id: raw.job_id || buildFallbackId(raw),
        title: raw.job_title ?? null,
        company: raw.employer_name || "Unknown",
        location: buildLocation(raw),
        employmentType: raw.job_employment_type ?? null,
        salary: {
            min: raw.job_min_salary ?? null,
            max: raw.job_max_salary ?? null
        },
        salaryCurrency: raw.job_salary_currency ?? null,
        salaryPeriod: raw.job_salary_period ?? null,
        description: raw.job_description ?? "",
        applyUrl: raw.job_apply_link ?? null,
        companyLogo: raw.employer_logo ?? null,
        postedAt: raw.job_posted_at_datetime_utc ?? null,
        remote: Boolean(raw.job_is_remote),
        source: "jsearch"
    };

}

function mapJSearchJobs(rawJobs) {

    if (!Array.isArray(rawJobs)) {
        return [];
    }

    return rawJobs
        .map(mapJSearchJob)
        .filter(Boolean);

}

module.exports = {
    mapJSearchJob,
    mapJSearchJobs
};
