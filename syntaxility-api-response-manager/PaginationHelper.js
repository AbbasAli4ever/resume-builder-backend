class PaginationHelper {
    static getPaginationParams(req) {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 100;
        const skip = (page - 1) * limit;
        return { page, limit, skip };
    }

    static buildPaginationResponse(metadata, total, page, limit) {
        return {
            metadata,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasNextPage: page * limit < total,
                hasPrevPage: page > 1,
            },
        };
    }
}

module.exports = PaginationHelper;
