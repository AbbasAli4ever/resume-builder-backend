const express = require('express');
const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     JoinDocumentRequest:
 *       type: object
 *       required:
 *         - docId
 *       properties:
 *         docId:
 *           type: string
 *           example: "550e8400-e29b-41d4-a716-446655440000"
 *           description: The unique identifier of the document to join
 *     JoinDocumentResponse:
 *       type: object
 *       properties:
 *         docId:
 *           type: string
 *           example: "550e8400-e29b-41d4-a716-446655440000"
 *         document:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *             name:
 *               type: string
 *             content:
 *               type: string
 *             userId:
 *               type: string
 *             documentType:
 *               type: string
 *               enum: [RESUME, COVER_LETTER, RESIGNATION_LETTER]
 *             createdAt:
 *               type: string
 *               format: date-time
 *             updatedAt:
 *               type: string
 *               format: date-time
 *     DocUpdateRequest:
 *       type: object
 *       required:
 *         - docId
 *         - content
 *       properties:
 *         docId:
 *           type: string
 *           example: "550e8400-e29b-41d4-a716-446655440000"
 *           description: The unique identifier of the document
 *         content:
 *           type: string
 *           example: "Updated document content"
 *           description: The new document content
 *     DocUpdateResponse:
 *       type: object
 *       properties:
 *         docId:
 *           type: string
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     DocRemoteChangeEvent:
 *       type: object
 *       properties:
 *         docId:
 *           type: string
 *         content:
 *           type: string
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     LeaveDocumentRequest:
 *       type: object
 *       required:
 *         - docId
 *       properties:
 *         docId:
 *           type: string
 *           example: "550e8400-e29b-41d4-a716-446655440000"
 *           description: The unique identifier of the document to leave
 *     SocketErrorResponse:
 *       type: object
 *       properties:
 *         error:
 *           type: string
 *           enum:
 *             - "docId required"
 *             - "Document not found"
 *             - "Forbidden"
 *             - "Unable to join document"
 *             - "Unable to save document"
 *             - "Invalid or missing token"
 *             - "Token missing user id"
 */

/**
 * @openapi
 * /api/socket/joinDocument:
 *   post:
 *     summary: "[WebSocket] Join a document room for real-time editing"
 *     description: |
 *       **WebSocket Event Documentation** (Reference for Socket.IO clients)
 *       
 *       Client emits `joinDocument` event to join a specific document room and receive real-time updates.
 *       
 *       **Authentication**: Required - Must provide valid JWT token in socket handshake
 *       
 *       **Usage Example**:
 *       ```javascript
 *       socket.emit('joinDocument', { docId: 'document-id-123' });
 *       socket.on('joined', (data) => console.log('Joined:', data));
 *       socket.on('joinError', (error) => console.error('Join failed:', error));
 *       ```
 *     tags:
 *       - WebSocket Events
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/JoinDocumentRequest'
 *     responses:
 *       200:
 *         description: Successfully joined document room. Server emits `joined` event with document data.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/JoinDocumentResponse'
 *       400:
 *         description: Missing or invalid docId. Server emits `joinError` event.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SocketErrorResponse'
 *       403:
 *         description: Forbidden - User doesn't own this document. Server emits `joinError` event.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SocketErrorResponse'
 *       404:
 *         description: Document not found. Server emits `joinError` event.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SocketErrorResponse'
 */

/**
 * @openapi
 * /api/socket/doc:update:
 *   post:
 *     summary: "[WebSocket] Update document content (persists to database and broadcasts to other users)"
 *     description: |
 *       **WebSocket Event Documentation** (Reference for Socket.IO clients)
 *       
 *       Client emits `doc:update` event to send content changes. Updates are immediately persisted to the database 
 *       and broadcasted to all other connected clients in that document room.
 *       
 *       **Authentication**: Required - Must provide valid JWT token in socket handshake
 *       
 *       **Server Responses**:
 *       - Sender receives: `doc:saved` event with `{ docId, updatedAt }`
 *       - Other users receive: `doc:remoteChange` event with `{ docId, content, updatedAt }`
 *       
 *       **Usage Example**:
 *       ```javascript
 *       socket.emit('doc:update', { 
 *         docId: 'document-id-123', 
 *         content: 'Updated content here' 
 *       });
 *       
 *       socket.on('doc:saved', (data) => console.log('Saved:', data));
 *       socket.on('doc:remoteChange', (data) => updateEditor(data.content));
 *       socket.on('socket:error', (error) => console.error('Update failed:', error));
 *       ```
 *     tags:
 *       - WebSocket Events
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DocUpdateRequest'
 *     responses:
 *       200:
 *         description: Document updated successfully. Sender receives `doc:saved` event. Other users receive `doc:remoteChange` event.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DocUpdateResponse'
 *       400:
 *         description: Missing or invalid docId/content. Server emits `socket:error` event.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SocketErrorResponse'
 *       403:
 *         description: Forbidden - User doesn't own this document. Server emits `socket:error` event.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SocketErrorResponse'
 *       404:
 *         description: Document not found. Server emits `socket:error` event.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SocketErrorResponse'
 */

/**
 * @openapi
 * /api/socket/leaveDocument:
 *   post:
 *     summary: "[WebSocket] Leave a document room"
 *     description: |
 *       **WebSocket Event Documentation** (Reference for Socket.IO clients)
 *       
 *       Client emits `leaveDocument` event to leave a document room and stop receiving real-time updates.
 *       
 *       **Usage Example**:
 *       ```javascript
 *       socket.emit('leaveDocument', { docId: 'document-id-123' });
 *       ```
 *     tags:
 *       - WebSocket Events
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LeaveDocumentRequest'
 *     responses:
 *       200:
 *         description: Successfully left document room. Socket silently leaves with no response event.
 */

/**
 * @openapi
 * /api/socket/info:
 *   get:
 *     summary: "[WebSocket] General Socket.IO connection information"
 *     description: |
 *       **WebSocket Setup** - Complete guide for connecting to real-time document editing
 *       
 *       **Connection URL**: `ws://localhost:4000`
 *       
 *       **Authentication**: Provide JWT token in handshake auth object or Authorization header
 *       ```javascript
 *       // Method 1: Auth object
 *       const socket = io('http://localhost:4000', {
 *         auth: { token: 'your-jwt-token' }
 *       });
 *       
 *       // Method 2: Authorization header
 *       const socket = io('http://localhost:4000', {
 *         extraHeaders: { Authorization: 'Bearer your-jwt-token' }
 *       });
 *       ```
 *       
 *       **Available Events**:
 *       1. `joinDocument` - Join a document room
 *       2. `doc:update` - Send content updates (persisted to DB)
 *       3. `leaveDocument` - Leave a document room
 *       
 *       **Server Events You Listen To**:
 *       - `joined` - Successfully joined a document
 *       - `joinError` - Failed to join (error details included)
 *       - `doc:saved` - Your update was saved (sender only)
 *       - `doc:remoteChange` - Another user updated the document (other users only)
 *       - `socket:error` - General error event
 *       - `disconnect` - Connection closed
 *       
 *       **Real-Time Collaboration Flow**:
 *       ```
 *       1. Connect with valid JWT token
 *       2. Emit joinDocument with docId
 *       3. Receive joined event with document content
 *       4. Listen for doc:remoteChange events from other users
 *       5. Emit doc:update when user makes changes
 *       6. Receive doc:saved confirmation (and send success to UI)
 *       7. All other connected users receive doc:remoteChange event
 *       ```
 *       
 *       For complete documentation, see **SOCKET_EVENTS.md** in the swagger folder.
 *     tags:
 *       - WebSocket Events
 *     responses:
 *       200:
 *         description: WebSocket information returned successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 wsUrl:
 *                   type: string
 *                   example: "ws://localhost:4000"
 *                 documentation:
 *                   type: string
 *                   example: "See SOCKET_EVENTS.md for detailed WebSocket event documentation"
 *                 events:
 *                   type: array
 *                   items:
 *                     type: string
 *                   example: ["joinDocument", "doc:update", "leaveDocument"]
 */

module.exports = router;
