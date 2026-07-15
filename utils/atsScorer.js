/**
 * Deterministic ATS scorer.
 *
 * scoreResumeText(text) is a PURE function: same input always yields the same
 * output. No randomness, no Date, no network, no external state. This guarantees
 * the required reproducibility ("68 stays 68 on re-check").
 *
 * Input: the resume's plain text / Markdown (Document.content.text).
 * Output: { atsScore, grammarScore, keywordScore, impactScore, recommendations, scoreVersion }
 * All scores are integers 0..100.
 *
 * Bump SCORE_VERSION whenever the rules/weights change so scores can be
 * recomputed and compared meaningfully.
 */

const SCORE_VERSION = 1;

// ---------------------------------------------------------------------------
// Fixed rule data (constant — do not randomize / reorder at runtime)
// ---------------------------------------------------------------------------

// Standard resume sections we expect. Each maps to keywords we look for.
const SECTIONS = [
  { key: 'summary', labels: ['summary', 'objective', 'profile', 'about'] },
  { key: 'experience', labels: ['experience', 'employment', 'work history', 'professional experience'] },
  { key: 'education', labels: ['education', 'academic'] },
  { key: 'skills', labels: ['skills', 'technical skills', 'competencies', 'technologies'] },
];

// Recognized skill/tech keywords (kept sorted for deterministic iteration).
const SKILL_KEYWORDS = [
  'agile', 'android', 'angular', 'ansible', 'api', 'aws', 'azure', 'bash',
  'c#', 'c++', 'ci/cd', 'cloud', 'css', 'django', 'docker', 'express',
  'figma', 'flask', 'gcp', 'git', 'go', 'golang', 'graphql', 'html', 'ios',
  'java', 'javascript', 'jenkins', 'jira', 'kotlin', 'kubernetes', 'linux',
  'microservices', 'mongodb', 'mysql', 'nestjs', 'next.js', 'node.js',
  'php', 'postgresql', 'python', 'react', 'react native', 'redis', 'redux',
  'rest', 'ruby', 'rust', 'scrum', 'spring', 'sql', 'swift', 'tailwind',
  'terraform', 'typescript', 'vue',
].slice().sort();

// Strong action verbs that signal impact (sorted, deterministic).
const ACTION_VERBS = [
  'achieved', 'automated', 'built', 'created', 'delivered', 'designed',
  'developed', 'drove', 'engineered', 'implemented', 'improved', 'increased',
  'launched', 'led', 'managed', 'migrated', 'optimized', 'reduced',
  'scaled', 'shipped', 'streamlined',
].slice().sort();

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
// Phone: 7+ digits allowing spaces, dashes, parens, leading +.
const PHONE_RE = /(\+?\d[\d\s().-]{6,}\d)/;

// Weights for the composite ATS score (must sum to 1.0).
const WEIGHTS = {
  sections: 0.30,
  keyword: 0.25,
  impact: 0.20,
  grammar: 0.15,
  contact: 0.10,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clampInt(n) {
  const v = Math.round(n);
  if (v < 0) return 0;
  if (v > 100) return 100;
  return v;
}

function bulletLines(lines) {
  // Lines that look like bullets: start with -, *, •, or a number.
  return lines.filter((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l) || /^\s*•/.test(l));
}

// ---------------------------------------------------------------------------
// Scorer
// ---------------------------------------------------------------------------

/**
 * @param {string} text resume text / markdown
 * @returns {{atsScore:number, grammarScore:number, keywordScore:number, impactScore:number, recommendations:string[], scoreVersion:number}}
 */
function scoreResumeText(text) {
  const safe = typeof text === 'string' ? text : '';
  const lower = safe.toLowerCase();
  const lines = safe.split('\n');
  const words = safe.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const recommendations = [];

  // --- Sections present ---------------------------------------------------
  const presentSections = SECTIONS.filter((s) =>
    s.labels.some((label) => lower.includes(label))
  );
  const sectionScore = clampInt((presentSections.length / SECTIONS.length) * 100);
  for (const s of SECTIONS) {
    if (!presentSections.includes(s)) {
      recommendations.push(`Add a ${s.key} section.`);
    }
  }

  // --- Contact / format ---------------------------------------------------
  const hasEmail = EMAIL_RE.test(safe);
  const hasPhone = PHONE_RE.test(safe);
  // Length band: too short (<150 words) or very long (>1200) is penalized.
  const lengthOk = wordCount >= 150 && wordCount <= 1200;
  let contactRaw = 0;
  if (hasEmail) contactRaw += 45;
  if (hasPhone) contactRaw += 35;
  if (lengthOk) contactRaw += 20;
  const contactScore = clampInt(contactRaw);
  if (!hasEmail) recommendations.push('Add a contact email address.');
  if (!hasPhone) recommendations.push('Add a contact phone number.');
  if (wordCount < 150) recommendations.push('Resume is short; add more detail to your experience.');
  if (wordCount > 1200) recommendations.push('Resume is long; tighten it toward one to two pages.');

  // --- Keyword coverage ---------------------------------------------------
  const foundKeywords = SKILL_KEYWORDS.filter((kw) => lower.includes(kw));
  // Normalize: ~12 distinct recognized skills => full marks.
  const keywordScore = clampInt((foundKeywords.length / 12) * 100);
  if (foundKeywords.length < 6) {
    recommendations.push('Include more relevant skills and technologies (keywords).');
  }

  // --- Impact (quantified achievements + action verbs) --------------------
  const bullets = bulletLines(lines);
  const quantifiedBullets = bullets.filter((l) => /(\d+%|\$\s?\d|\b\d{2,}\b|\d+\s*(x|times))/i.test(l));
  const verbBullets = bullets.filter((l) => {
    const ll = l.toLowerCase();
    return ACTION_VERBS.some((v) => ll.includes(v));
  });
  let impactRaw = 0;
  // Up to 60 pts for quantification density, up to 40 for action verbs.
  if (bullets.length > 0) {
    impactRaw += Math.min(quantifiedBullets.length / Math.max(bullets.length, 1), 1) * 60;
    impactRaw += Math.min(verbBullets.length / Math.max(bullets.length, 1), 1) * 40;
  } else {
    // No bullets at all: fall back to whole-text signals, capped low.
    if (/(\d+%|\$\s?\d)/.test(safe)) impactRaw += 25;
    if (ACTION_VERBS.some((v) => lower.includes(v))) impactRaw += 20;
  }
  const impactScore = clampInt(impactRaw);
  if (quantifiedBullets.length === 0) {
    recommendations.push('Quantify achievements with metrics (e.g. "reduced load time by 30%").');
  }
  if (verbBullets.length === 0 && bullets.length > 0) {
    recommendations.push('Start bullet points with strong action verbs.');
  }

  // --- Grammar (deterministic heuristics, not an LLM) ---------------------
  // Signals: sentences not excessively long, bullets capitalized, no obvious
  // doubled words. Each signal contributes; all are computed from the text.
  let grammarRaw = 100;
  const sentences = safe.split(/[.!?]\s/).filter((s) => s.trim().length > 0);
  const longSentences = sentences.filter((s) => s.split(/\s+/).filter(Boolean).length > 40);
  if (sentences.length > 0) {
    grammarRaw -= Math.min((longSentences.length / sentences.length) * 100, 40);
  }
  // Doubled words like "the the".
  const doubled = (lower.match(/\b(\w+)\s+\1\b/g) || []).length;
  grammarRaw -= Math.min(doubled * 5, 20);
  // Bullets should start capitalized (after the bullet marker).
  if (bullets.length > 0) {
    const uncapBullets = bullets.filter((l) => {
      const m = l.replace(/^\s*([-*•]|\d+[.)])\s+/, '');
      return m.length > 0 && m[0] === m[0].toLowerCase() && /[a-z]/.test(m[0]);
    });
    grammarRaw -= Math.min((uncapBullets.length / bullets.length) * 100, 20);
  }
  const grammarScore = clampInt(grammarRaw);
  if (longSentences.length > 0) {
    recommendations.push('Shorten long sentences for readability.');
  }
  if (doubled > 0) {
    recommendations.push('Remove repeated words (e.g. "the the").');
  }

  // --- Composite ATS score ------------------------------------------------
  const atsScore = clampInt(
    sectionScore * WEIGHTS.sections +
      keywordScore * WEIGHTS.keyword +
      impactScore * WEIGHTS.impact +
      grammarScore * WEIGHTS.grammar +
      contactScore * WEIGHTS.contact
  );

  return {
    atsScore,
    grammarScore,
    keywordScore,
    impactScore,
    recommendations, // built in a fixed, deterministic order
    scoreVersion: SCORE_VERSION,
  };
}

module.exports = { scoreResumeText, SCORE_VERSION };
