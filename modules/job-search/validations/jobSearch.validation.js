const Joi = require("joi");
const createError = require("./get-errors");

// Only filters JSearch's /search-v2 endpoint actually supports are accepted.
// (Salary range is intentionally omitted — JSearch has no salary filter on
// search; it silently drops salary_min/salary_max. Salary still appears in
// each result, we just can't filter by it.)
const EMPLOYMENT_TYPES = ["FULLTIME", "PARTTIME", "CONTRACTOR", "INTERN"];

// Valid values for JSearch's job_requirements filter.
const EXPERIENCE_LEVELS = [
    "under_3_years_experience",
    "more_than_3_years_experience",
    "no_experience",
    "no_degree"
];

const searchJobsSchema = Joi.object({
    query: Joi.string().trim().min(1).max(200).required(),
    location: Joi.string().trim().max(200).optional(),
    employmentType: Joi.string().trim().uppercase().valid(...EMPLOYMENT_TYPES).optional(),
    remote: Joi.boolean().truthy("true").falsy("false").optional(),
    experience: Joi.string().trim().lowercase().valid(...EXPERIENCE_LEVELS).optional(),
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(50).default(20)
});

function validateSearchJobsQuery(req, res, next) {

    const { error, value } = searchJobsSchema.validate(req.query, {
        abortEarly: false,
        stripUnknown: true,
        convert: true
    });

    if (error) {
        const message = error.details.map((detail) => detail.message).join("; ");
        return next(createError(400, message));
    }

    req.validatedQuery = value;
    next();

}

module.exports = {
    searchJobsSchema,
    validateSearchJobsQuery,
    EMPLOYMENT_TYPES,
    EXPERIENCE_LEVELS
};
