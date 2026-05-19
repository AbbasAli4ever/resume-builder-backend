const prisma = require('../prismaClient');
const documentController = require('./documentController');

exports.createSection = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'Section name is required.' });
    }

    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

    const section = await prisma.section.create({ data: { userId, name: name.trim() } });

    return res.status(201).json({ message: 'Section created.', section });
  } catch (err) {
    console.error('createSection error:', err);
    return res.status(500).json({ error: 'Unable to create section.' });
  }
};

exports.deleteSection = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'Section id required.' });

    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

    const section = await prisma.section.findUnique({ where: { id } });
    if (!section) return res.status(404).json({ error: 'Section not found.' });
    if (section.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

    // Find documents that are in this section and belong to the user
    const documents = await prisma.document.findMany({ where: { sectionId: id, userId } });

    // Delete each document using the documentController helper to preserve logic
    for (const doc of documents) {
      await documentController.deleteDocumentById(userId, doc.id);
    }

    await prisma.section.delete({ where: { id } });

    return res.status(200).json({ message: 'Section and its documents deleted.' });
  } catch (err) {
    console.error('deleteSection error:', err);
    const status = err && err.status ? err.status : 500;
    const message = err && (err.message || err.error) ? (err.message || err.error) : 'Unable to delete section.';
    return res.status(status).json({ error: message });
  }
};

exports.updateSection = async (req, res) => {
  try {
    const { id, name, newName } = req.body;

    if (!id && !name) {
      return res.status(400).json({ error: 'Provide section `id` or `name` to identify the section.' });
    }

    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized.' });

    let section = null;
    if (id) {
      section = await prisma.section.findUnique({ where: { id } });
    } else {
      section = await prisma.section.findFirst({ where: { userId, name } });
    }

    if (!section) return res.status(404).json({ error: 'Section not found.' });
    if (section.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

    const data = {};
    if (typeof newName === 'string' && newName.trim().length > 0) data.name = newName.trim();
    else if (typeof name === 'string' && id) data.name = name.trim();

    if (Object.keys(data).length === 0) return res.status(400).json({ error: 'No updates provided.' });

    const updated = await prisma.section.update({ where: { id: section.id }, data });
    return res.status(200).json({ message: 'Section updated.', section: updated });
  } catch (err) {
    console.error('updateSection error:', err);
    return res.status(500).json({ error: 'Unable to update section.' });
  }
};
