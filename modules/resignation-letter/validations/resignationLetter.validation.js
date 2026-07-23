const Joi = require("joi");
const createError = require("./get-errors");

const createResignationLetterSchema = Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    content: Joi.object().optional(),
    sectionId: Joi.string().uuid().optional()
});

function validateCreateResignationLetter(req, res, next) {

    const { error, value } = createResignationLetterSchema.validate(req.body, {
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
    createResignationLetterSchema,
    validateCreateResignationLetter
};
