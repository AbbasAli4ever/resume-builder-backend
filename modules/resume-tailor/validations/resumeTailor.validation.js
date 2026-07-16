const Joi = require("joi");
const createError = require("./get-errors");

const createResumeTargetSchema = Joi.object({
    documentId: Joi.string().uuid().required(),
    jobTitle: Joi.string().trim().min(1).max(200).required(),
    companyName: Joi.string().trim().max(200).optional(),
    jobDescription: Joi.string().trim().min(30).max(20000).required(),
    resumeName: Joi.string().trim().max(200).optional()
});

function validateCreateResumeTarget(req, res, next) {

    const { error, value } = createResumeTargetSchema.validate(req.body, {
        abortEarly: false,
        stripUnknown: true,
        convert: true
    });

    if (error) {
        const message = error.details.map((detail) => detail.message).join("; ");
        return next(createError(400, message));
    }

    req.validatedBody = value;
    next();

}

module.exports = {
    createResumeTargetSchema,
    validateCreateResumeTarget
};
