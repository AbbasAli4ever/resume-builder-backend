const documentController = require("../../../controllers/documentController");
const { SyntaxilitYAPIResponseManager } = require("../../../syntaxility-api-response-manager");

/*
|--------------------------------------------------------------------------
| Create Resignation Letter
|--------------------------------------------------------------------------
*/

exports.createResignationLetter = async (req, res, next) => {

    const userId = req.userId;

    try {

        const { name, content, sectionId } = req.validatedBody;

        const document = await documentController.createDocumentForUser(userId, {
            name,
            content: content || null,
            sectionId,
            documentType: "RESIGNATION_LETTER"
        });

        return SyntaxilitYAPIResponseManager.HTTP_201_CREATED(
            res,
            { documentId: document.id, document },
            "Resignation letter created successfully."
        );

    } catch (error) {
        if (error && error.status && !error.statusCode) {
            error.statusCode = error.status;
        }
        next(error);
    }

};
