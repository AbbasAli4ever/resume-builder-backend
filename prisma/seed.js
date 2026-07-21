const fs = require('fs');
const path = require('path');
const prisma = require('../prismaClient');

// Add more source files here as new batches become available — missing files
// are skipped, not treated as errors. enriched_templates_200_final.json is the
// fully-enriched superset of the earlier partial batches (enriched_test_batch_22.json,
// transformed_resumes.json, enriched_templates_100.json), so it's the sole source now.
const SOURCE_FILES = [
  path.join(__dirname, '..', 'enriched_templates_200_final.json'),
];

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Two record shapes have shown up in source batches so far:
//   A) { data: { metadata: { canonicalRole, sourcePersonId, document: { content } } } }
//   B) { canonical_role, person_id, document }  — `document` IS the content object directly
function normalizeRecord(rec) {
  const metadata = rec && rec.data && rec.data.metadata;
  if (metadata) {
    return {
      canonicalRole: metadata.canonicalRole,
      sourcePersonId: metadata.sourcePersonId,
      content: metadata.document && metadata.document.content,
    };
  }

  if (rec && rec.document && (rec.canonical_role || rec.person_id != null)) {
    return {
      canonicalRole: rec.canonical_role,
      sourcePersonId: rec.person_id,
      content: rec.document,
    };
  }

  return null;
}

function loadRecords(filePaths) {
  const records = [];
  for (const filePath of filePaths) {
    if (!fs.existsSync(filePath)) {
      console.log(`Skipping (not found): ${filePath}`);
      continue;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    console.log(`Loaded ${parsed.length} record(s) from ${path.basename(filePath)}`);
    for (const rec of parsed) {
      const normalized = normalizeRecord(rec);
      if (!normalized) continue;
      records.push(normalized);
    }
  }
  return records;
}

function isEnrichedContent(content) {
  const firstSummary = content && Array.isArray(content.summaries) ? content.summaries[0] : null;
  return !!(firstSummary && typeof firstSummary.content === 'string' && firstSummary.content.trim().length > 0);
}

async function getOrCreateCanonicalRole(name, roleCache, counters) {
  if (roleCache.has(name)) return roleCache.get(name);

  let role = await prisma.canonicalRole.findUnique({ where: { name } });
  if (!role) {
    role = await prisma.canonicalRole.create({ data: { name, slug: slugify(name) } });
    counters.rolesCreated += 1;
  } else {
    counters.rolesFound += 1;
  }

  roleCache.set(name, role);
  return role;
}

async function main() {
  const records = loadRecords(SOURCE_FILES);
  const roleCache = new Map();
  const counters = { rolesCreated: 0, rolesFound: 0, templatesSeeded: 0, enriched: 0, notEnriched: 0 };

  for (const rec of records) {
    const { canonicalRole, sourcePersonId, content } = rec;
    if (!canonicalRole || sourcePersonId == null || !content) {
      console.warn('Skipping malformed record:', rec);
      continue;
    }

    const role = await getOrCreateCanonicalRole(canonicalRole, roleCache, counters);
    const enriched = isEnrichedContent(content);

    await prisma.resumeTemplate.upsert({
      where: {
        canonicalRoleId_sourcePersonId: {
          canonicalRoleId: role.id,
          sourcePersonId,
        },
      },
      update: { content, isEnriched: enriched },
      create: {
        canonicalRoleId: role.id,
        sourcePersonId,
        content,
        isEnriched: enriched,
      },
    });

    counters.templatesSeeded += 1;
    if (enriched) counters.enriched += 1;
    else counters.notEnriched += 1;
  }

  console.log('--- Seed summary ---');
  console.log(`Canonical roles: ${counters.rolesCreated} created, ${counters.rolesFound} already existed (${roleCache.size} total referenced)`);
  console.log(`Templates seeded/updated: ${counters.templatesSeeded} (enriched: ${counters.enriched}, not enriched: ${counters.notEnriched})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
