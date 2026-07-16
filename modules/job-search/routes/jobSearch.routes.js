const express = require("express");

const jwtChecker = require("../../../middleware/jwtChecker");
const { validateSearchJobsQuery } = require("../validations/jobSearch.validation");
const jobSearchController = require("../controllers/jobSearch.controller");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: Job Search
 *     description: Search for jobs via an external job data provider
 */

/**
 * @openapi
 * /api/jobs/search:
 *   get:
 *     summary: Search for jobs
 *     description: >
 *       Searches for jobs matching the given keyword and filters. Results are
 *       normalized into a stable shape regardless of the underlying job data
 *       provider, and are cached for 30 minutes per unique search.
 *     tags:
 *       - Job Search
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *         description: Job title / search keyword
 *         example: Backend Engineer
 *       - in: query
 *         name: location
 *         schema:
 *           type: string
 *         example: Lahore
 *       - in: query
 *         name: employmentType
 *         schema:
 *           type: string
 *           enum: [FULLTIME, PARTTIME, CONTRACTOR, INTERN]
 *       - in: query
 *         name: remote
 *         schema:
 *           type: boolean
 *         description: Return only work-from-home / remote jobs
 *         example: false
 *       - in: query
 *         name: experience
 *         schema:
 *           type: string
 *           enum: [under_3_years_experience, more_than_3_years_experience, no_experience, no_degree]
 *         description: Required experience level filter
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
 *         description: Jobs fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: integer
 *                   example: 200
 *                 code:
 *                   type: string
 *                   example: HTTP_200_OK
 *                 message:
 *                   type: string
 *                   example: Jobs fetched successfully.
 *                 data:
 *                   type: object
 *                   properties:
 *                     data:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           title:
 *                             type: string
 *                           company:
 *                             type: string
 *                           location:
 *                             type: string
 *                             nullable: true
 *                           employmentType:
 *                             type: string
 *                             nullable: true
 *                           salary:
 *                             type: object
 *                             properties:
 *                               min:
 *                                 type: integer
 *                                 nullable: true
 *                               max:
 *                                 type: integer
 *                                 nullable: true
 *                           salaryCurrency:
 *                             type: string
 *                             nullable: true
 *                           salaryPeriod:
 *                             type: string
 *                             nullable: true
 *                           description:
 *                             type: string
 *                           applyUrl:
 *                             type: string
 *                             nullable: true
 *                           companyLogo:
 *                             type: string
 *                             nullable: true
 *                           postedAt:
 *                             type: string
 *                             nullable: true
 *                           remote:
 *                             type: boolean
 *                           source:
 *                             type: string
 *                             example: jsearch
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         pageSize:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                           nullable: true
 *                         hasNextPage:
 *                           type: boolean
 *       400:
 *         description: Invalid query parameters
 *       401:
 *         description: Unauthorized
 *       429:
 *         description: Job search provider rate limit reached
 *       503:
 *         description: Job search temporarily unavailable
 */
router.get(
    "/search",
    jwtChecker,
    validateSearchJobsQuery,
    jobSearchController.searchJobs
);

module.exports = router;
