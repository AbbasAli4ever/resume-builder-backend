const prisma = require('../prismaClient');

exports.getDashboard = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized.' });
    const [sectionsFromDb, docs] = await Promise.all([
      prisma.section.findMany({ where: { userId } }),
      prisma.document.findMany({ where: { userId }, include: { section: true } }),
    ]);

    const resumes = docs.filter((d) => d.documentType === 'RESUME');
    const coverLetters = docs.filter((d) => d.documentType === 'COVER_LETTER');
    const resignationLetters = docs.filter((d) => d.documentType === 'RESIGNATION_LETTER');

    const sectionMap = {};
    sectionsFromDb.forEach((s) => {
      sectionMap[s.id] = { id: s.id, name: s.name, documents: [] };
    });

    docs.forEach((d) => {
      const sid = d.sectionId || (d.section && d.section.id);
      if (sid) {
        if (!sectionMap[sid]) {
          sectionMap[sid] = { id: sid, name: d.section ? d.section.name : 'Unknown', documents: [] };
        }
        sectionMap[sid].documents.push(d);
      }
    });

    const sections = Object.values(sectionMap);

    return res.status(200).json({ resumes, coverLetters, resignationLetters, sections });
  } catch (err) {
    console.error('getDashboard error:', err);
    return res.status(500).json({ error: 'Unable to build dashboard.' });
  }
};
