# Resume Builder Backend

A Node.js / Express REST API for a resume-building application. It handles user
authentication with email OTP verification, organizes resumes/cover letters into
sections, and supports **real-time collaborative document editing** over
WebSockets (Socket.IO). Data is persisted to PostgreSQL through Prisma.

---

## Tech Stack

| Concern              | Library |
|----------------------|---------|
| HTTP server          | [Express](https://expressjs.com) |
| Database ORM         | [Prisma](https://www.prisma.io) (PostgreSQL) |
| Real-time editing    | [Socket.IO](https://socket.io) |
| Auth                 | [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken) (access + refresh) + [bcryptjs](https://github.com/dcodeIO/bcrypt.js) |
| Transactional email  | [Resend](https://resend.com) (via `axios`) |
| API docs             | [swagger-jsdoc](https://github.com/Surnet/swagger-jsdoc) + [swagger-ui-express](https://github.com/scottie1984/swagger-ui-express) |
| Config               | [dotenv](https://github.com/motdotla/dotenv) |

---

## Project Structure

```
.
├── server.js              # App entry: Express + CORS + Swagger + Socket.IO bootstrap
├── prismaClient.js        # Shared PrismaClient instance
├── prisma/
│   ├── schema.prisma      # Data models (User, Section, Document, Subscription, ...)
│   └── migrations/        # Generated SQL migrations
├── routes/                # Express routers (define endpoints + Swagger JSDoc)
│   ├── auth.js
│   ├── sections.js
│   ├── documents.js
│   └── me.js
├── controllers/           # Request handlers / business logic
│   ├── authController.js
│   ├── sectionController.js
│   ├── documentController.js
│   ├── dashboardController.js
│   └── socketController.js # Socket.IO real-time document editing
├── middleware/
│   ├── jwtChecker.js      # Verifies access token, attaches req.user
│   └── creditsChecker.js  # Enforces free-trial / subscription limits
├── utils/
│   ├── jwt.js             # Sign/verify access & refresh tokens
│   ├── email.js           # Send OTP emails via Resend
│   └── validators.js      # Input validation helpers
└── swagger/
    └── SOCKET_EVENTS.md   # WebSocket event reference
```

---

## How It Works

### 1. Request flow (REST)
`server.js` wires everything together:

1. **CORS** is applied first (before body parsing) so even error responses carry
   CORS headers. Allowed origins come from `CORS_ORIGIN` (comma-separated for
   multiple). Requests with no `Origin` header (curl, server-to-server) are allowed.
2. `express.json()` parses JSON bodies.
3. Routers are mounted under `/api/*`.
4. A catch-all returns `404 { error: "Route not found." }`.

A typical protected request passes through:
**`jwtChecker`** (validates the `Authorization: Bearer <token>` access token and
sets `req.user`) → optionally **`creditsChecker`** (blocks the action if the user
has no free trials left and no active subscription) → the **controller**.

### 2. Authentication
- **Signup** creates a user and emails a one-time code (OTP). The user is not
  active until verified.
- **Verify** checks the hashed OTP against `VerificationCode` and marks the user
  verified.
- **Resend OTP** is rate-limited via the `Resend` model (`tries` / `lastResendAt`).
- **Login** returns a short-lived **access token** and a **refresh token** (the
  refresh token is stored on the user record).
- Passwords are hashed with bcrypt.

### 3. Data model
- **User** – has many `Section`s and `Document`s; tracks `freeTrials`,
  `subscriptions`, and email verification.
- **Section** – a user-owned folder grouping documents.
- **Document** – a resume / cover letter / resignation letter (`documentType`).
  Holds editable `content` (JSON), a `downloadsLeft` counter, and may belong to a
  `Section`.
- **Subscription** – paid plan with a tries quota and expiry window.
- **VerificationCode / Resend** – support the email OTP flow.

### 4. Real-time editing (Socket.IO)
On connect, the socket must present a JWT (via `handshake.auth.token` or the
`Authorization` header) — otherwise it's disconnected. Then:

| Client emits      | Payload                | Server responds with |
|-------------------|------------------------|----------------------|
| `joinDocument`    | `{ docId }`            | `joined` / `joinError` |
| `doc:update`      | `{ docId, content }`   | `doc:saved` (to sender), `doc:remoteChange` (to others in room) |
| `leaveDocument`   | `{ docId }`            | — |

Each `doc:update` is **persisted immediately** to the database and broadcast to
everyone else in that document's room. Ownership is enforced — you can only join
or edit documents you own. See [swagger/SOCKET_EVENTS.md](swagger/SOCKET_EVENTS.md)
for the full event reference.

---

## API Endpoints

Base URL: `http://localhost:<PORT>` (default `4000`). Interactive docs at
**`/api/docs`** (Swagger UI). 🔒 = requires `Authorization: Bearer <accessToken>`.

### Auth — `/api/auth`
| Method | Path           | Description |
|--------|----------------|-------------|
| POST   | `/signup`      | Register; sends OTP email |
| POST   | `/verify-code` | Verify OTP code |
| POST   | `/resend-otp`  | Resend OTP (rate-limited) |
| POST   | `/login`       | Get access + refresh tokens |
| POST   | `/logout`      | Invalidate refresh token |

### Sections — `/api/sections` 🔒
| Method | Path    | Description |
|--------|---------|-------------|
| POST   | `/`     | Create a section |
| PUT    | `/`     | Rename a section |
| DELETE | `/:id`  | Delete a section |

### Documents — `/api/documents` 🔒
| Method | Path                | Description |
|--------|---------------------|-------------|
| POST   | `/`                 | Create document (consumes a credit via `creditsChecker`) |
| PUT    | `/`                 | Update document |
| GET    | `/:id`              | Get a document |
| DELETE | `/:id`              | Delete a document |
| GET    | `/:id/downloads`    | Get remaining downloads |
| PATCH  | `/:id/download`     | Download (decrements `downloadsLeft`) |
| PUT    | `/:id/section`      | Assign document to a section |
| DELETE | `/:id/section`      | Remove document from its section |

### Me — `/api/me` 🔒
| Method | Path         | Description |
|--------|--------------|-------------|
| GET    | `/dashboard` | Dashboard summary for the logged-in user |

---

## Getting Started

### Prerequisites
- Node.js 18+
- A PostgreSQL database
- A [Resend](https://resend.com) API key (for OTP emails)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
Create a `.env` file in the project root:

```dotenv
# Server
PORT=4000
NODE_ENV=development
API_BASE_URL=http://localhost:4000

# Database (PostgreSQL)
DATABASE_URL="postgresql://user:password@localhost:5432/resumedb"

# Auth — use long random strings
JWT_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_refresh_token_secret

# Email (Resend)
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM="Resume App <no-reply@yourdomain.com>"

# CORS — comma-separated for multiple origins
CORS_ORIGIN=http://localhost:3000
```

> The server exits on startup if `JWT_SECRET` or `JWT_REFRESH_SECRET` is missing.

### 3. Set up the database
```bash
npx prisma migrate deploy   # apply existing migrations
npx prisma generate         # generate the Prisma client
```
During development you can use `npx prisma migrate dev` to create new migrations.

### 4. Run the server
```bash
npm run dev    # development (auto-reload via nodemon)
npm start      # production
```

You should see:
```
Server listening on http://localhost:4000
Swagger docs available at http://localhost:4000/api/docs
```

---

## Scripts

| Command          | Description |
|------------------|-------------|
| `npm start`      | Run the server with Node |
| `npm run dev`    | Run with nodemon (auto-reload) |
| `npm run prisma` | Proxy to the Prisma CLI (e.g. `npm run prisma migrate dev`) |

---

## Notes
- Frontend integration details live in [`frontend integration .md`](frontend%20integration%20.md).
- `.env` and `node_modules/` are git-ignored.
