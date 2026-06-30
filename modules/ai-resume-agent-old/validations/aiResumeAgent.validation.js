const Joi = require("joi");

exports.createAgentSchema = Joi.object({
    title: Joi.string().required(),
    prompt: Joi.string().allow("")
});

exports.chatSchema = Joi.object({
    message: Joi.string().required()
});