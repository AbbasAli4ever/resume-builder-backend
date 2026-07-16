function normalize(value) {

    if (value === undefined || value === null || value === "") {
        return "";
    }

    return String(value).trim().toLowerCase();

}

function buildCacheKey({
    query,
    location,
    employmentType,
    remote,
    experience,
    page,
    pageSize
}) {

    return [
        normalize(query),
        normalize(location),
        normalize(employmentType),
        remote === undefined ? "" : String(Boolean(remote)),
        normalize(experience),
        page,
        pageSize
    ].join("|");

}

module.exports = { buildCacheKey };
