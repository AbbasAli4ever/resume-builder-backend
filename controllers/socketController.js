const { verifyAccessToken } = require('../utils/jwt');
const prisma = require('../prismaClient');

/**
 * Attach Socket.IO handlers for document real-time editing.
 * - Connection must include a valid JWT (handshake.auth.token or Authorization header)
 * - Client must emit `joinDocument` with `{ docId }` to join a document room
 * - Client emits `doc:update` with `{ docId, content }` to persist changes
 */
module.exports = function attachSockets(io) {
  io.on('connection', (socket) => {
    // Authenticate socket using token provided in handshake
    const auth = socket.handshake.auth || {};
    let token = auth.token || socket.handshake.headers && socket.handshake.headers.authorization;
    if (typeof token === 'string' && token.toLowerCase().startsWith('bearer ')) {
      token = token.split(' ')[1];
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      socket.emit('socket:error', 'Invalid or missing token');
      socket.disconnect(true);
      return;
    }

    const userId = payload.userId || payload.id;
    if (!userId) {
      socket.emit('socket:error', 'Token missing user id');
      socket.disconnect(true);
      return;
    }
    socket.data.userId = userId;

    socket.on('joinDocument', async (data) => {
      try {
        const docId = data && data.docId;
        if (!docId) return socket.emit('joinError', { error: 'docId required' });

        const document = await prisma.document.findUnique({ where: { id: docId } });
        if (!document) return socket.emit('joinError', { error: 'Document not found' });
        if (document.userId !== userId) return socket.emit('joinError', { error: 'Forbidden' });

        socket.join(docId);
        socket.emit('joined', { docId, document });
      } catch (err) {
        console.error('joinDocument error:', err);
        socket.emit('joinError', { error: 'Unable to join document' });
      }
    });

    // Receive continuous updates from the client and persist them.
    socket.on('doc:update', async (payload) => {
      try {
        const { docId, content } = payload || {};
        if (!docId) return socket.emit('socket:error', 'docId required');

        const document = await prisma.document.findUnique({ where: { id: docId } });
        if (!document) return socket.emit('socket:error', 'Document not found');
        if (document.userId !== socket.data.userId) return socket.emit('socket:error', 'Forbidden');

        const updated = await prisma.document.update({ where: { id: docId }, data: { content } });

        // Notify other clients in the same room (if any)
        socket.to(docId).emit('doc:remoteChange', { docId, content: updated.content, updatedAt: updated.updatedAt });
        socket.emit('doc:saved', { docId, updatedAt: updated.updatedAt });
      } catch (err) {
        console.error('doc:update error:', err);
        socket.emit('socket:error', 'Unable to save document');
      }
    });

    socket.on('leaveDocument', (data) => {
      const docId = data && data.docId;
      if (docId) socket.leave(docId);
    });

    socket.on('disconnect', () => {
      // No-op: changes are saved on each `doc:update` event.
    });
  });
};
