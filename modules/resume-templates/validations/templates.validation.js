const Joi = require("joi");
const createError = require("./get-errors");

const rolesAutocompleteSchema = Joi.object({
    q: Joi.string().trim().max(100).allow("").optional()
});

const searchTemplatesSchema = Joi.object({
    role: Joi.string().trim().max(200).required(),
    q: Joi.string().trim().max(200).allow("").optional(),
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(50).default(20)
});

const listTemplatesSchema = Joi.object({
    q: Joi.string().trim().max(200).allow("").optional(),
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(50).default(20)
});

const templateIdParamSchema = Joi.object({
    id: Joi.string().uuid().required()
});

function validate(schema, source, targetKey) {
    return function (req, res, next) {
        const { error, value } = schema.validate(req[source], {
            abortEarly: false,
            stripUnknown: true,
            convert: true
        });

        if (error) {
            const message = error.details.map((detail) => detail.message).join("; ");
            return next(createError(400, message));
        }

        req[targetKey] = value;
        next();
    };
}

module.exports = {
    validateRolesAutocompleteQuery: validate(rolesAutocompleteSchema, "query", "validatedQuery"),
    validateSearchTemplatesQuery: validate(searchTemplatesSchema, "query", "validatedQuery"),
    validateListTemplatesQuery: validate(listTemplatesSchema, "query", "validatedQuery"),
    validateTemplateIdParam: validate(templateIdParamSchema, "params", "validatedParams")
};
