const express = require("express");
const jwtChecker = require("../../../middleware/jwtChecker");
const {
    validateRolesAutocompleteQuery,
    validateSearchTemplatesQuery,
    validateListTemplatesQuery,
    validateTemplateIdParam
} = require("../validations/templates.validation");
const templatesController = require("../controllers/templates.controller");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: Resume Templates
 *     description: Browse and instantiate sample resume templates by profession
 */

/**
 * @openapi
 * /api/templates:
 *   get:
 *     summary: List all published resume templates across every canonical role, paginated. Same lightweight preview shape as /search.
 *     description: >
 *       Use this for a "browse all templates" view where the user hasn't picked a role yet.
 *       `q` matches against canonical role name only, same as /search. This is a fixed root
 *       path (no path segment), so it never collides with GET /api/templates/{id}.
 *     tags:
 *       - Resume Templates
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: pageSize
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 50
 *     responses:
 *       200:
 *         description: Templates fetched successfully
 *       400:
 *         description: Invalid query parameters
 */
router.get("/", validateListTemplatesQuery, templatesController.listTemplates);

/**
 * @openapi
 * /api/templates/roles:
 *   get:
 *     summary: Autocomplete canonical roles (e.g. "Java Developer") to power the template search box.
 *     tags:
 *       - Resume Templates
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Free-text filter over role name
 *         example: java
 *     responses:
 *       200:
 *         description: Roles fetched successfully
 *       400:
 *         description: Invalid query parameters
 */
router.get("/roles", validateRolesAutocompleteQuery, templatesController.getRoles);

/**
 * @openapi
 * /api/templates/search:
 *   get:
 *     summary: Search resume templates for a canonical role. Returns lightweight previews only (no full resume body).
 *     description: >
 *       `q` currently matches against the canonical role name only (not individual
 *       skill entries inside the template body) — this covers the primary
 *       "search by profession" flow. Results are sorted with fully-enriched
 *       templates first.
 *     tags:
 *       - Resume Templates
 *     parameters:
 *       - in: query
 *         name: role
 *         required: true
 *         schema:
 *           type: string
 *         description: CanonicalRole id or slug
 *         example: java-developer
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: pageSize
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 50
 *     responses:
 *       200:
 *         description: Templates fetched successfully
 *       400:
 *         description: Invalid query parameters
 *       404:
 *         description: Canonical role not found
 */
router.get("/search", validateSearchTemplatesQuery, templatesController.searchTemplates);

/**
 * @openapi
 * /api/templates/{id}:
 *   get:
 *     summary: Get the full body of a resume template, in the same shape our resume builder consumes.
 *     tags:
 *       - Resume Templates
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Template fetched successfully
 *       404:
 *         description: Template not found
 */
router.get("/:id", validateTemplateIdParam, templatesController.getTemplateById);

/**
 * @openapi
 * /api/templates/{id}/instantiate:
 *   post:
 *     summary: Copy a template into a new resume document owned by the authenticated user.
 *     tags:
 *       - Resume Templates
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       201:
 *         description: Resume created from template
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Template not found
 */
router.post("/:id/instantiate", jwtChecker, validateTemplateIdParam, templatesController.instantiateTemplate);

module.exports = router;
