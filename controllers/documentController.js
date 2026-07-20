const prisma = require('../prismaClient');
const { persistAtsScore } = require('../utils/persistAtsScore');

// Creates a document for a given user directly (no req/res) so other flows
// (e.g. instantiating a resume template) can reuse this without duplicating
// the create logic or making an internal HTTP call. Mirrors the throw shape
// of exports.deleteDocumentById below.
exports.createDocumentForUser = async (userId, { name, experience, sectionId, content, documentType } = {}) => {
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    throw { status: 400, message: 'Document name is required.' };
  }
  if (!userId) throw { status: 401, message: 'Unauthorized.' };

  let section = null;
  if (sectionId) {
    section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section || section.userId !== userId) {
      throw { status: 400, message: 'Invalid section id.' };
    }
  }

  const docData = {
    userId,
    name: name.trim(),
    experience: typeof experience === 'number' ? experience : null,
    sectionId: section ? section.id : null,
    content: content || null,
    documentType: documentType || 'RESUME',
  };

  const document = await prisma.document.create({ data: docData });

  // Deterministic ATS scoring for resumes (best-effort; never fails the create).
  if (document.documentType === 'RESUME') {
    try {
      await persistAtsScore(document.id, document.content);
    } catch (scoreErr) {
      console.error('createDocumentForUser ATS scoring error:', scoreErr);
    }
  }

  return document;
};

exports.createDocument = async (req, res) => {
  try {
    const { name, experience, sectionId, content, documentType } = req.body;
    const userId = req.userId;

    const document = await exports.createDocumentForUser(userId, { name, experience, sectionId, content, documentType });

    return res.status(201).json({ message: 'Document created.', document });
  } catch (err) {
    if (err && err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('createDocument error:', err);
    return res.status(500).json({ error: 'Unable to create document.' });
  }
};

  exports.updateDocument = async (req, res) => {
    try {
      const { id, name, newName, experience, sectionId, content, documentType } = req.body;

      if (!id && !name) {
        return res.status(400).json({ error: 'Provide document `id` or `name` to identify the document.' });
      }

      const userId = req.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

      let document = null;
      if (id) {
        document = await prisma.document.findUnique({ where: { id } });
      } else {
        document = await prisma.document.findFirst({ where: { userId, name } });
      }

      if (!document) return res.status(404).json({ error: 'Document not found.' });
      if (document.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

      const data = {};
      if (typeof newName === 'string' && newName.trim().length > 0) data.name = newName.trim();
      else if (typeof name === 'string' && id) data.name = name.trim();
      if (typeof experience === 'number') data.experience = experience;
      if (typeof content !== 'undefined') data.content = content;
      if (typeof documentType === 'string') data.documentType = documentType;

      if (typeof sectionId !== 'undefined') {
        if (sectionId === null) {
          data.sectionId = null;
        } else {
          const section = await prisma.section.findUnique({ where: { id: sectionId } });
          if (!section || section.userId !== userId) {
            return res.status(400).json({ error: 'Invalid section id.' });
          }
          data.sectionId = sectionId;
        }
      }

      if (Object.keys(data).length === 0) return res.status(400).json({ error: 'No updates provided.' });

      const updated = await prisma.document.update({ where: { id: document.id }, data });

      // Re-score when a resume's content changed (best-effort; never fails the update).
      if (updated.documentType === 'RESUME' && typeof content !== 'undefined') {
        try {
          await persistAtsScore(updated.id, updated.content);
        } catch (scoreErr) {
          console.error('updateDocument ATS scoring error:', scoreErr);
        }
      }

      return res.status(200).json({ message: 'Document updated.', document: updated });
    } catch (err) {
      console.error('updateDocument error:', err);
      return res.status(500).json({ error: 'Unable to update document.' });
    }
  };

  exports.getDocumentById = async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json({ error: 'Document id required.' });

      const userId = req.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

      const document = await prisma.document.findUnique({
        where: { id },
        include: { section: true, resumeAnalysis: true },
      });
      if (!document) return res.status(404).json({ error: 'Document not found.' });
      if (document.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

      // Flatten the one-per-document analysis relation into a single object (or null).
      const { resumeAnalysis, ...rest } = document;
      const responseDoc = {
        ...rest,
        resumeAnalysis: Array.isArray(resumeAnalysis) ? resumeAnalysis[0] || null : resumeAnalysis || null,
      };

      return res.status(200).json({ document: responseDoc });
    } catch (err) {
      console.error('getDocumentById error:', err);
      return res.status(500).json({ error: 'Unable to fetch document.' });
    }
  };

  exports.getAtsScore = async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json({ error: 'Document id required.' });

      const userId = req.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

      const document = await prisma.document.findUnique({
        where: { id },
        select: { id: true, userId: true },
      });
      if (!document) return res.status(404).json({ error: 'Document not found.' });
      if (document.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

      const analysis = await prisma.resumeAnalysis.findUnique({ where: { documentId: id } });

      // null when the resume has not been scored yet.
      return res.status(200).json({ documentId: id, atsScore: analysis });
    } catch (err) {
      console.error('getAtsScore error:', err);
      return res.status(500).json({ error: 'Unable to fetch ATS score.' });
    }
  };

  exports.getDocumentDownloadsLeft = async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json({ error: 'Document id required.' });

      const userId = req.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

      const document = await prisma.document.findFirst({
        where: { id, userId },
        select: { id: true, downloadsLeft: true },
      });

      if (!document) return res.status(404).json({ error: 'Document not found.' });

      return res.status(200).json({ documentId: document.id, downloadsLeft: document.downloadsLeft });
    } catch (err) {
      console.error('getDocumentDownloadsLeft error:', err);
      return res.status(500).json({ error: 'Unable to fetch document downloads.' });
    }
  };

  exports.downloadDocument = async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json({ error: 'Document id required.' });

      const userId = req.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

      const updatedCount = await prisma.document.updateMany({
        where: {
          id,
          userId,
          downloadsLeft: { gt: 0 },
        },
        data: {
          downloadsLeft: { decrement: 1 },
        },
      });

      if (updatedCount.count === 0) {
        const document = await prisma.document.findFirst({
          where: { id, userId },
          select: { id: true, downloadsLeft: true },
        });

        if (!document) return res.status(404).json({ error: 'Document not found.' });
        return res.status(200).json({ message: 'No downloads left.', documentId: document.id, downloadsLeft: document.downloadsLeft });
      }

      const document = await prisma.document.findFirst({
        where: { id, userId },
        select: { id: true, downloadsLeft: true },
      });

      return res.status(200).json({ message: 'Download recorded.', documentId: document.id, downloadsLeft: document.downloadsLeft });
    } catch (err) {
      console.error('downloadDocument error:', err);
      return res.status(500).json({ error: 'Unable to process download.' });
    }
  };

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

    exports.deleteDocumentById = async (userId, docId) => {
      if (!userId) throw { status: 401, message: 'Unauthorized.' };
      if (!docId) throw { status: 400, message: 'Document id required.' };

      const document = await prisma.document.findUnique({ where: { id: docId } });
      if (!document) throw { status: 404, message: 'Document not found.' };
      if (document.userId !== userId) throw { status: 403, message: 'Forbidden.' };

      const deleted = await prisma.document.delete({ where: { id: docId } });
      return deleted;
    };

    exports.deleteDocument = async (req, res) => {
      try {
        const { id } = req.params;
        const userId = req.userId;

        const deleted = await exports.deleteDocumentById(userId, id);
        return res.status(200).json({ message: 'Document deleted.', document: deleted });
      } catch (err) {
        console.error('deleteDocument error:', err);
        const status = err && err.status ? err.status : 500;
        const message = err && (err.message || err.error) ? (err.message || err.error) : 'Unable to delete document.';
        return res.status(status).json({ error: message });
      }
    };

  exports.assignDocumentToSection = async (req, res) => {
    try {
      const { id } = req.params;
      const { sectionId } = req.body;

      if (!id) return res.status(400).json({ error: 'Document id required.' });
      if (!sectionId) return res.status(400).json({ error: 'Section id required.' });

      const userId = req.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

      const document = await prisma.document.findUnique({ where: { id } });
      if (!document) return res.status(404).json({ error: 'Document not found.' });
      if (document.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

      const section = await prisma.section.findUnique({ where: { id: sectionId } });
      if (!section) return res.status(404).json({ error: 'Section not found.' });
      if (section.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

      const updated = await prisma.document.update({ where: { id }, data: { sectionId } });
      return res.status(200).json({ message: 'Document assigned to section.', document: updated });
    } catch (err) {
      console.error('assignDocumentToSection error:', err);
      return res.status(500).json({ error: 'Unable to assign document to section.' });
    }
  };

  exports.removeDocumentFromSection = async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) return res.status(400).json({ error: 'Document id required.' });

      const userId = req.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

      const document = await prisma.document.findUnique({ where: { id } });
      if (!document) return res.status(404).json({ error: 'Document not found.' });
      if (document.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

      const updated = await prisma.document.update({ where: { id }, data: { sectionId: null } });
      return res.status(200).json({ message: 'Document removed from section.', document: updated });
    } catch (err) {
      console.error('removeDocumentFromSection error:', err);
      return res.status(500).json({ error: 'Unable to remove document from section.' });
    }
  };
