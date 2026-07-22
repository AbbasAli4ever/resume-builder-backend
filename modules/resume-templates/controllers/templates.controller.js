const templatesService = require("../services/templates.service");
const { SyntaxilitYAPIResponseManager } = require("../../../syntaxility-api-response-manager");
const documentController = require("../../../controllers/documentController");

exports.getRoles = async (req, res, next) => {
    try {

        const roles = await templatesService.autocompleteRoles(req.validatedQuery.q);
        return SyntaxilitYAPIResponseManager.HTTP_200_OK(res, roles, "Roles fetched successfully.");

    } catch (error) {
        next(error);
    }
};

exports.searchTemplates = async (req, res, next) => {
    try {

        const result = await templatesService.searchTemplates(req.validatedQuery);
        return SyntaxilitYAPIResponseManager.HTTP_200_OK(res, result, "Templates fetched successfully.");

    } catch (error) {
        next(error);
    }
};

exports.listTemplates = async (req, res, next) => {
    try {

        const result = await templatesService.listAllTemplates(req.validatedQuery);
        return SyntaxilitYAPIResponseManager.HTTP_200_OK(res, result, "Templates fetched successfully.");

    } catch (error) {
        next(error);
    }
};

exports.getTemplateById = async (req, res, next) => {
    try {

        const content = await templatesService.getTemplateContent(req.validatedParams.id);
        return SyntaxilitYAPIResponseManager.HTTP_200_OK(res, content, "Template fetched successfully.");

    } catch (error) {
        next(error);
    }
};

exports.instantiateTemplate = async (req, res, next) => {
    try {

        const userId = req.userId;
        const template = await templatesService.getTemplateForInstantiate(req.validatedParams.id);

        const document = await documentController.createDocumentForUser(userId, {
            name: `${template.canonicalRole.name} Resume`,
            content: template.content,
            documentType: "RESUME"
        });

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            { documentId: document.id, document },
            "Resume created from template."
        );

    } catch (error) {
        if (error && error.status && !error.statusCode) {
            error.statusCode = error.status;
        }
        next(error);
    }
};
