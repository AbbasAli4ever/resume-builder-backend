# Socket.IO Real-Time Document Events

## Overview
The Resume App backend provides real-time document editing capabilities via WebSocket connections using Socket.IO. Users can collaborate on documents in real-time with live updates synchronized across all connected clients.

---

## Connection Requirements

### Authentication
All socket connections must be authenticated using a valid JWT token. The token can be provided in two ways:

1. **Handshake Auth Object**
   ```javascript
   const socket = io('http://localhost:4000', {
     auth: {
       token: 'your-jwt-token'
     }
   });
   ```

2. **Authorization Header**
   ```javascript
   const socket = io('http://localhost:4000', {
     extraHeaders: {
       Authorization: 'Bearer your-jwt-token'
     }
   });
   ```

### Connection Errors
- `socket:error` - Emitted if token is invalid, missing, or doesn't contain a user ID
- Socket will be automatically disconnected if authentication fails

---

## Socket Events

### 1. `joinDocument`

**Purpose**: Join a document room to receive real-time updates for that specific document.

**Client Emits**:
```javascript
socket.emit('joinDocument', {
  docId: 'document-id-123'
});
```

**Request Schema**:
- `docId` (string, required) - The unique identifier of the document to join

**Server Responses**:

✅ **Success** - `joined` event:
```javascript
socket.on('joined', (data) => {
  console.log('Successfully joined document:', data);
  // {
  //   docId: 'document-id-123',
  //   document: {
  //     id: 'document-id-123',
  //     name: 'Senior Software Engineer Resume',
  //     content: '...',
  //     userId: 'user-id-456',
  //     createdAt: '2026-05-14T10:30:00Z',
  //     updatedAt: '2026-05-14T10:30:00Z'
  //   }
  // }
});
```

❌ **Error** - `joinError` event:
```javascript
socket.on('joinError', (data) => {
  console.error('Failed to join:', data);
  // { error: 'docId required' }
  // { error: 'Document not found' }
  // { error: 'Forbidden' } - User doesn't own this document
  // { error: 'Unable to join document' }
});
```

**Authorization**: User must own the document (document.userId must match authenticated user's ID)

**Status Codes**:
- ✅ 200: Successfully joined document room
- ❌ 400: Missing or invalid docId
- ❌ 404: Document not found
- ❌ 403: Unauthorized (document doesn't belong to user)

---

### 2. `doc:update`

**Purpose**: Send document content updates that will be persisted to the database and broadcast to other connected clients in real-time.

**Client Emits**:
```javascript
socket.emit('doc:update', {
  docId: 'document-id-123',
  content: 'Updated document content here'
});
```

**Request Schema**:
- `docId` (string, required) - The unique identifier of the document
- `content` (string, required) - The new document content

**Server Responses**:

✅ **Success - Sender** - `doc:saved` event:
```javascript
socket.on('doc:saved', (data) => {
  console.log('Document saved:', data);
  // {
  //   docId: 'document-id-123',
  //   updatedAt: '2026-05-14T10:35:00Z'
  // }
});
```

✅ **Success - Other Users** - `doc:remoteChange` event (broadcast to all other connected clients in the room):
```javascript
socket.on('doc:remoteChange', (data) => {
  console.log('Document updated by another user:', data);
  // {
  //   docId: 'document-id-123',
  //   content: 'Updated document content here',
  //   updatedAt: '2026-05-14T10:35:00Z'
  // }
});
```

❌ **Error** - `socket:error` event:
```javascript
socket.on('socket:error', (message) => {
  console.error('Update failed:', message);
  // 'docId required'
  // 'Document not found'
  // 'Forbidden'
  // 'Unable to save document'
});
```

**Authorization**: User must own the document (document.userId must match authenticated user's ID)

**Status Codes**:
- ✅ 200: Document updated and persisted
- ❌ 400: Missing or invalid docId/content
- ❌ 404: Document not found
- ❌ 403: Unauthorized (document doesn't belong to user)

**Notes**:
- Updates are persisted to the database immediately
- Sender receives `doc:saved` confirmation
- All other connected clients in that document room receive `doc:remoteChange` event
- Updates are debounced/throttled at the client level for optimal performance

---

### 3. `leaveDocument`

**Purpose**: Leave a document room and stop receiving real-time updates for that document.

**Client Emits**:
```javascript
socket.emit('leaveDocument', {
  docId: 'document-id-123'
});
```

**Request Schema**:
- `docId` (string, required) - The unique identifier of the document to leave

**Server Response**: None (socket silently leaves the room)

**Notes**:
- No error handling required
- Client will automatically stop receiving `doc:remoteChange` events for this document
- Other connected users in the room will not be notified

---

### 4. Built-in Socket Events

#### `disconnect`
**Purpose**: Automatically triggered when the socket connection is closed.

```javascript
socket.on('disconnect', () => {
  console.log('Disconnected from server');
});
```

**Notes**:
- All documents are automatically left
- Unsaved changes are lost (all updates use `doc:update` for immediate persistence)
- Client must reconnect to resume real-time editing

---

## Error Events

### `socket:error`
**Purpose**: General error event emitted by the server in response to invalid requests.

**Possible Messages**:
- `'Invalid or missing token'` - Connection failed due to auth error
- `'Token missing user id'` - Token doesn't contain user ID
- `'docId required'` - Missing docId in event payload
- `'Document not found'` - Document doesn't exist in database
- `'Forbidden'` - User doesn't own the document
- `'Unable to join document'` - Server error during join
- `'Unable to save document'` - Server error during save

```javascript
socket.on('socket:error', (message) => {
  console.error('Socket error:', message);
});
```

---

## Usage Example

### Basic Real-Time Editing

```javascript
import io from 'socket.io-client';

// Connect with authentication
const socket = io('http://localhost:4000', {
  auth: {
    token: 'your-jwt-token'
  }
});

socket.on('connect', () => {
  console.log('Connected to server');
  
  // Join a document
  socket.emit('joinDocument', { docId: 'doc-123' });
});

// Listen for successful join
socket.on('joined', ({ docId, document }) => {
  console.log('Joined document:', docId);
  console.log('Current content:', document.content);
});

// Listen for updates from other users
socket.on('doc:remoteChange', ({ docId, content, updatedAt }) => {
  console.log('Document updated:', content);
  updateEditorContent(content); // Update your editor UI
});

// Send updates as user types
function handleContentChange(newContent) {
  socket.emit('doc:update', {
    docId: 'doc-123',
    content: newContent
  });
}

// Listen for save confirmation
socket.on('doc:saved', ({ docId, updatedAt }) => {
  console.log('Changes saved at:', updatedAt);
  showSaveIndicator(); // Show visual feedback
});

// Handle errors
socket.on('socket:error', (error) => {
  console.error('Error:', error);
  showErrorNotification(error);
});

// Leave document when user closes editor
function closeDocument(docId) {
  socket.emit('leaveDocument', { docId });
}

socket.on('disconnect', () => {
  console.log('Disconnected from server');
});
```

---

## Real-Time Collaboration Flow

```
User A (Connected)           |  User B (Connected)
         |                   |        |
         +-> joinDocument ---+        |
              (docId-123)             |
                 |                    |
         receives: joined             |
              (document content)      |
                 |                    |
                 |                +-> joinDocument
                 |                     (docId-123)
                 |                receives: joined
                 |                     |
   User A types  |                     |
   doc:update ---|-> Database          |
        |        |     (saves)         |
   receives:     |        |            |
   doc:saved     |        +-> doc:remoteChange
                 |             (receives update)
                 |             (updates their editor)
```

---

## Performance Considerations

1. **Debouncing**: Client-side debouncing is recommended to prevent sending too many updates (e.g., debounce by 300ms)
2. **Batch Updates**: For large content changes, consider batching multiple updates into one emission
3. **Connection Management**: Use exponential backoff for reconnection attempts
4. **Room Management**: Each connected client joins document-specific rooms for efficient broadcasting

---

## Security Notes

1. **Authentication Required**: All socket connections must have valid JWT tokens
2. **Authorization Checks**: Server verifies document ownership on every operation
3. **Input Validation**: All required fields are validated before processing
4. **Database Persistence**: All updates are immediately saved to database (no offline-only changes)
