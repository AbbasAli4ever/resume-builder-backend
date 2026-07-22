const prisma = require("../../../prismaClient");
const createError = require("../validations/get-errors");

class TemplatesService {

    async autocompleteRoles(q) {

        const where = q ? { name: { contains: q, mode: "insensitive" } } : {};

        const roles = await prisma.canonicalRole.findMany({
            where,
            orderBy: { name: "asc" },
            take: 20,
            select: {
                id: true,
                name: true,
                slug: true,
                _count: { select: { templates: true } }
            }
        });

        return roles.map((role) => ({
            id: role.id,
            name: role.name,
            slug: role.slug,
            templateCount: role._count.templates
        }));

    }

    // `roleParam` may be a CanonicalRole slug or id — slug is tried first since
    // it's the human/URL-friendly form the frontend is expected to pass.
    async _resolveRole(roleParam) {

        let role = await prisma.canonicalRole.findUnique({ where: { slug: roleParam } });

        if (!role) {
            role = await prisma.canonicalRole.findUnique({ where: { id: roleParam } });
        }

        if (!role) {
            throw createError(404, "Canonical role not found.");
        }

        return role;

    }

    async searchTemplates({ role, q, page, pageSize }) {

        const roleRow = await this._resolveRole(role);
        return this._listTemplates({ canonicalRoleId: roleRow.id, q, page, pageSize });

    }

    // GET /api/templates — same shape/sort as searchTemplates, but across every
    // role (no canonicalRoleId filter) for a "browse all templates" view.
    async listAllTemplates({ q, page, pageSize }) {

        return this._listTemplates({ q, page, pageSize });

    }

    async _listTemplates({ canonicalRoleId, q, page, pageSize }) {

        const where = {
            status: "published",
            ...(canonicalRoleId ? { canonicalRoleId } : {}),
            ...(q
                ? { canonicalRole: { name: { contains: q, mode: "insensitive" } } }
                : {})
        };

        const [total, rows] = await Promise.all([
            prisma.resumeTemplate.count({ where }),
            prisma.resumeTemplate.findMany({
                where,
                orderBy: [
                    { isEnriched: "desc" },
                    { qualityScore: "desc" },
                    { id: "asc" }
                ],
                skip: (page - 1) * pageSize,
                take: pageSize,
                select: {
                    id: true,
                    isEnriched: true,
                    content: true,
                    canonicalRole: { select: { name: true, slug: true } }
                }
            })
        ]);

        const data = rows.map((row) => ({
            id: row.id,
            role: row.canonicalRole.name,
            roleSlug: row.canonicalRole.slug,
            isEnriched: row.isEnriched,
            snippet: this._buildSnippet(row.content)
        }));

        return {
            data,
            pagination: {
                page,
                pageSize,
                total,
                hasNextPage: page * pageSize < total
            }
        };

    }

    // Derives a short "{title} @ {company}" preview from the most recent
    // experience entry. Dates in the source data are inconsistent free text
    // (e.g. "2013/", "01/2006", "Present"), so this never parses/sorts by
    // date — experiences[0] is trusted as already being the most recent.
    _buildSnippet(content) {

        const exp = content && Array.isArray(content.experiences) ? content.experiences[0] : null;
        if (!exp || (!exp.title && !exp.company)) return null;
        if (exp.title && exp.company) return `${exp.title} @ ${exp.company}`;
        return exp.title || exp.company;

    }

    async getTemplateContent(id) {

        const template = await prisma.resumeTemplate.findUnique({
            where: { id },
            select: { content: true, status: true }
        });

        if (!template || template.status !== "published") {
            throw createError(404, "Template not found.");
        }

        return template.content;

    }

    async getTemplateForInstantiate(id) {

        const template = await prisma.resumeTemplate.findUnique({
            where: { id },
            select: {
                content: true,
                status: true,
                canonicalRole: { select: { name: true } }
            }
        });

        if (!template || template.status !== "published") {
            throw createError(404, "Template not found.");
        }

        return template;

    }

}

module.exports = new TemplatesService();
module.exports.TemplatesService = TemplatesService;
