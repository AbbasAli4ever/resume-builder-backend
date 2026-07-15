const prisma = require('../prismaClient');
const { scoreResumeText } = require('./atsScorer');

/**
 * Extract the resume text from a Document.content value.
 * Content is stored as { text: "..." } for resumes; tolerate a raw string too.
 */
function extractText(content) {
  if (!content) return '';
  if (typeof content === 'string') return content;
  if (typeof content === 'object' && typeof content.text === 'string') return content.text;
  return '';
}

/**
 * Compute the deterministic ATS score for a resume's content and upsert a single
 * ResumeAnalysis row (one per document, keyed by documentId).
 *
 * Best-effort: callers should not let a scoring failure break document create/
 * update — wrap the call in try/catch and continue on error.
 *
 * @param {string} documentId
 * @param {*} content the Document.content value ({ text } or string)
 * @returns {Promise<object|null>} the upserted ResumeAnalysis row, or null if no text
 */
async function persistAtsScore(documentId, content) {
  const text = extractText(content);
  if (!documentId || !text.trim()) return null;

  const { atsScore, grammarScore, keywordScore, impactScore, recommendations, scoreVersion } =
    scoreResumeText(text);

  const data = {
    atsScore,
    grammarScore,
    keywordScore,
    impactScore,
    recommendations,
    scoreVersion,
  };

  return prisma.resumeAnalysis.upsert({
    where: { documentId },
    create: { documentId, ...data },
    update: data,
  });
}

module.exports = { persistAtsScore, extractText };
