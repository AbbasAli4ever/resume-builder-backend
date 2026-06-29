# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## Resume Builder Backend App

---

## 1. Cover Page

* **Project Name**: Resume Builder Backend (FutureNine)
* **Version**: 1.0.0
* **Prepared By**: Antigravity (Google DeepMind Advanced Agentic Coding Pair)
* **Date**: June 29, 2026
* **Status**: Approved / Current Implementation Baseline

---

## 2. Document History

| Version | Author | Description | Date |
| :--- | :--- | :--- | :--- |
| `0.1.0` | Antigravity | Initial codebase analysis & planning | June 29, 2026 |
| `1.0.0` | Antigravity | Complete SRS generation based on source code implementation | June 29, 2026 |

---

## 3. Introduction

### Purpose
This Software Requirements Specification (SRS) document details the complete functional, database, architecture, and security specifications of the **Resume Builder Backend** project. This document serves as the single source of truth for the implemented backend system, defining existing modules, Express REST routing structure, real-time WebSocket communication flows, and AI service integrations.

### Scope
The backend service comprises:
1. **User Authentication & OTP Verification**: A 6-digit email confirmation system, refresh token rotation, and strict lockout policies.
2. **Resume & Section Document Builder**: Hierarchical structure with user-controlled sections, files, and atomic download limits.
3. **AI Resume Agent**: An interactive chatbot, ATS scoring module, and keyword/grammar optimization engines using OpenAI's API.
4. **AI Resume Streaming (SSE)**: Server-Sent Events for real-time AI token streaming, PDF/DOCX file parsing, and resume optimization progress.
5. **AI Interview Module**: Structured session CRUD wrappers tracking resumes, job details, generated questions, order configurations, candidate answers, and overall scoring.
6. **Live Collaboration Support**: WebSockets using Socket.IO for document room operations and live text persistence.

### Business Objectives
* Enable users to write and structure resumes with an intuitive dashboard and drag-and-drop sectional layouts.
* Leverage state-of-the-art Large Language Models (LLMs) to automatically improve resume impact, evaluate mock interviews, and stream text updates.
* Limit server resource expenditure via a robust user trials/subscription-based credit control mechanism.

### Target Audience
* **Frontend Developers**: To integrate REST paths and Socket.IO messages correctly.
* **System Architects & DevOps**: To configure production deployments and database connections.
* **QA Engineers**: To design functional tests for token refresh, locking policies, and streaming.

### Definitions & Abbreviations
* **JWT**: JSON Web Token, used for session authentication.
* **OTP**: One-Time Password, the 6-digit verification code sent during signup or resend procedures.
* **SSE**: Server-Sent Events, used for one-way server-to-client streaming of AI completions.
* **ATS**: Applicant Tracking System, resume parsing software.
* **UUID**: Universally Unique Identifier.
* **Prisma**: Database ORM (Object Relational Mapping) tool.

### References
* Prisma Database Configuration: [schema.prisma](file:///Users/zaeemulhassan/Projects/resume-builder-backend/prisma/schema.prisma)
* Express Server entry point: [server.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/server.js)
* Frontend Integration Notes: [frontend integration .md](file:///Users/zaeemulhassan/Projects/resume-builder-backend/frontend%20integration%20.md)
* WebSocket Event documentation: [SOCKET_EVENTS.md](file:///Users/zaeemulhassan/Projects/resume-builder-backend/swagger/SOCKET_EVENTS.md)

---

## 4. Overall Description

### System Overview
The backend app is built on Express.js with a PostgreSQL database, managed via Prisma. It hosts core REST routes, a Swagger OpenAPI documentation interface, real-time collaboration via Socket.IO, and direct integration with OpenAI.

### Product Perspective
This backend manages state, user credentials, document structures, and credits. It interfaces with external SMTP/API services (such as Resend for transactional email) and LLMs (OpenAI).

### Product Functions
* JWT-secured user registration, OTP lockout on repeated retries, and token refresh verification.
* Sectional organization of resume documents, dashboard summary aggregates, and trackable download limits.
* Real-time multi-client document collaboration synchronization.
* Document text parsing for PDF and DOCX uploads using MAMMOTHand PDF-Parse.
* OpenAI-driven automated resume analysis, scores generation, optimization, and conversational chat.
* Interview mock setup (Draft, Selection, Started, Completed statuses) and progress tracking.

### User Classes
* **Anonymous Guest**: Can register, request OTPs, and verify accounts.
* **Verified Trial User**: Receives 3 free trials. Can create documents and use AI tools until trial counters hit zero.
* **Subscribed Premium User**: Receives attempts according to their active subscription tier expiration.

### Assumptions
* A PostgreSQL instance is active and accessible via the connection string in the environment configurations.
* A valid OpenAI API Key is provided to handle requests to target models (`gpt-4.1-mini` or `gpt-5.5`).
* The client application debounces text edits to prevent socket flooding.

### Dependencies
* **Email Provider**: Resend API.
* **AI Completions Provider**: OpenAI API.
* **Database Engine**: PostgreSQL.

### Constraints
* **Timeout-based Cleanups**: Ephemeral OTP codes expire in 60 seconds. A timeout scheduler handles best-effort database deletions.
* **Rate Limits**: Resend limits emails to 3 attempts. The 4th attempt activates a strict 24-hour lockout.
* **Synchronous Threading**: Parsing large PDF/Word files occurs in memory via stream-readers, introducing CPU boundaries.

---

## 5. System Architecture

### Architecture Diagram

```
                 +---------------------------------------------+
                 |                 Web Browser                 |
                 |       (React / Next.js SPA Client)          |
                 +----------+-----------------------+----------+
                            |                       |
                  HTTP/REST |                       | WebSockets
                  JSON / SSE|                       | Socket.IO
                            v                       v
                 +----------+-----------------------+----------+
                 |                                             |
                 |           Express.js API Gateway            |
                 |                  (Port 4000)                |
                 |                                             |
                 +----+-----------------+-----------------+----+
                      |                 |                 |
                      | JWT &           | Prisma Client   | OpenAI SDK
                      | Credits Checks  |                 | (Stream / JSON)
                      v                 v                 v
                 +----+----+      +-----+-----+     +-----+-----+
                 | Middleware |   |PostgreSQL |     | OpenAI    |
                 | & Helpers  |   |Database   |     | API       |
                 +------------+   +-----------+     +-----------+
```

### Architecture Pattern
The project uses a **Modular Layered Architecture**. The core application loads common routes, controllers, and middlewares, while complex AI logic is separated into standalone folders under `modules/` (namely `ai-resume-agent` and `ai-interview`). Each module contains its own routing mappings, controllers, business services, Joi validator files, and swagger specifications.

### Technology Stack
* **Runtime Environment**: Node.js (CommonJS)
* **Framework**: Express.js (`^4.18.4`)
* **Database ORM**: Prisma (`^5.15.0`)
* **Real-time Gateway**: Socket.IO (`^4.8.3`)
* **AI SDK**: OpenAI (`^6.44.0`)
* **File Processing**: Mammoth (`^1.12.0`), PDF-Parse (`^1.1.1`), Multer (`^2.2.0`)
* **Authentication**: BcryptJS (`^2.4.3`), JsonWebToken (`^9.0.2`)
* **Email Client**: Resend API (HTTP Fetch / Axios fallback)

### Deployment Architecture
The backend is designed for server-based deployments (AWS EC2, Heroku, or DigitalOcean) hosting the active HTTP server and Socket.IO mappings, alongside an RDS PostgreSQL cluster. Environment configuration dictates CORS origins, database endpoints, and production server hosts.

---

## 6. Database Design

The database schema is defined in [schema.prisma](file:///Users/zaeemulhassan/Projects/resume-builder-backend/prisma/schema.prisma). All keys are modeled as UUID Strings.

### Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Subscription : "has"
    User ||--o{ Section : "owns"
    User ||--o{ Document : "owns"
    User ||--o{ AIResumeAgent : "manages"
    User ||--o{ AIInterview : "conducts"
    
    Section ||--o{ Document : "contains"
    Document ||--o{ ResumeAnalysis : "analyzed-by"
    Document ||--o{ AIInterview : "used-in"
    
    AIResumeAgent ||--o{ AIConversation : "contains"
    
    AIInterview ||--|| AIInterviewJob : "references"
    AIInterview ||--o{ AIInterviewQuestion : "contains"
    AIInterview ||--o{ AIInterviewAnswer : "contains"
    AIInterview ||--|| AIInterviewResult : "scores"
    
    AIInterviewQuestion ||--o{ AIInterviewAnswer : "evaluated-by"
```

### Prisma Models Detail

#### Model: User
* **Purpose**: Stores core user credentials, trial states, and verification levels.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `fullName` (`String`)
  * `email` (`String`, Unique, Case-insensitive normalization index)
  * `password` (`String`, Nullable - allows alternative login mechanisms)
  * `is_verifyed` (`Boolean`, default `false`)
  * `refreshToken` (`String`, Nullable)
  * `freeTrials` (`Int`, default `3`)
  * `subscriptions` (`Boolean`, default `false`)
  * `createdAt` (`DateTime`, default `now()`)
  * `updatedAt` (`DateTime`, auto-updated)

#### Model: Resend
* **Purpose**: Implements a persistent rate-limiting register for Otp resends.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `email` (`String`, Unique)
  * `tries` (`Int`, default `0`)
  * `lastResendAt` (`DateTime`, Nullable)
  * `createdAt` (`DateTime`, default `now()`)
  * `updatedAt` (`DateTime`, auto-updated)

#### Model: VerificationCode
* **Purpose**: Holds hashed 6-digit verification codes for pending registrations.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `email` (`String`)
  * `codeHash` (`String`)
  * `createdAt` (`DateTime`, default `now()`)
  * `expiresAt` (`DateTime`, Nullable, expires in 60s)
* **Indexes**: `@@index([email])`

#### Model: Section
* **Purpose**: Creates custom groupings (e.g., "Work Experience", "Education") for documents.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `userId` (`String`)
  * `name` (`String`)
  * `createdAt` (`DateTime`)
  * `updatedAt` (`DateTime`)
* **Relationships**: Links to `User` (M:1) and `Document` (1:M). Cascaded deletions are handled in JS controller logic.

#### Model: Document
* **Purpose**: The main document schema representing resumes, cover letters, or resignation letters.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `sectionId` (`String`, Nullable)
  * `userId` (`String`, Nullable)
  * `name` (`String`)
  * `experience` (`Int`, Nullable)
  * `filterType` (`FilterType` Enum: `NAME`, `CREATED`, `EDITED`, default `NAME`)
  * `documentType` (`DocumentType` Enum: `RESUME`, `COVER_LETTER`, `RESIGNATION_LETTER`)
  * `downloadsLeft` (`Int`, default `3`)
  * `content` (`Json`, Nullable)
  * `sectionContent` (`String`, Nullable)
  * `createdAt` (`DateTime`)
  * `updatedAt` (`DateTime`)

#### Model: Subscription
* **Purpose**: Logs user-purchased credentials, usage allocations, and active expirations.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `userId` (`String`)
  * `noOfTries` (`Int`)
  * `expiryDate` (`DateTime`)
  * `startDate` (`DateTime`)
  * `type` (`String`)
  * `createdAt` (`DateTime`)
  * `updatedAt` (`DateTime`)

#### Model: AIResumeAgent
* **Purpose**: Holds system configs and templates for custom AI Chat Agents.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `userId` (`String`)
  * `title` (`String`)
  * `prompt` (`String`, Nullable)
  * `status` (`String`, default `"ACTIVE"`)
  * `createdAt` (`DateTime`)
  * `updatedAt` (`DateTime`)

#### Model: AIConversation
* **Purpose**: Persists historical non-streaming dialogue turns between the user and an agent.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `agentId` (`String`)
  * `role` (`String` - `"USER"` or `"ASSISTANT"`)
  * `content` (`Json`)
  * `createdAt` (`DateTime`, default `now()`)

#### Model: ResumeAnalysis
* **Purpose**: Saves OpenAI ATS keyword, grammar, and impact evaluation scores.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `documentId` (`String`)
  * `atsScore` (`Int`, Nullable)
  * `grammarScore` (`Int`, Nullable)
  * `keywordScore` (`Int`, Nullable)
  * `impactScore` (`Int`, Nullable)
  * `recommendations` (`Json`, Nullable)
  * `createdAt` (`DateTime`, default `now()`)

#### Model: ResumeTarget
* **Purpose**: Caches generated targeted JSON resume data mapped against job descriptions.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `documentId` (`String`)
  * `jobTitle` (`String`)
  * `companyName` (`String`, Nullable)
  * `jobDescription` (`String`)
  * `generatedData` (`Json`, Nullable)
  * `createdAt` (`DateTime`, default `now()`)

#### Model: AIInterview
* **Purpose**: Session state keeper for interactive mock interview flows.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `userId` (`String`)
  * `title` (`String`, Nullable)
  * `status` (`InterviewStatus` Enum: `DRAFT`, `RESUME_SELECTED`, `JOB_SELECTED`, `READY`, `STARTED`, `PAUSED`, `COMPLETED`, `CANCELLED`, default `DRAFT`)
  * `difficulty` (`InterviewDifficulty` Enum: `EASY`, `MEDIUM`, `HARD`, default `MEDIUM`)
  * `interviewType` (`InterviewType` Enum: `HR`, `TECHNICAL`, `BEHAVIORAL`, `MIXED`, default `MIXED`)
  * `duration` (`Int`, Nullable)
  * `totalQuestions` (`Int`, Nullable)
  * `resumeId` (`String`, Nullable)
  * `startedAt` (`DateTime`, Nullable)
  * `completedAt` (`DateTime`, Nullable)
  * `createdAt` (`DateTime`, default `now()`)
  * `updatedAt` (`DateTime`, auto-updated)

#### Model: AIInterviewJob
* **Purpose**: Job description criteria mapped to a mock interview session.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `interviewId` (`String`, Unique)
  * `companyName` (`String`, Nullable)
  * `jobTitle` (`String`)
  * `location` (`String`, Nullable)
  * `employmentType` (`String`, Nullable)
  * `jobDescription` (`String`)
  * `createdAt` (`DateTime`)
  * `updatedAt` (`DateTime`)

#### Model: AIInterviewQuestion
* **Purpose**: List of questions configured or generated for a mock session.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `interviewId` (`String`)
  * `question` (`String`)
  * `expectedAnswer` (`Json`, Nullable)
  * `order` (`Int`)
  * `createdAt` (`DateTime`, default `now()`)

#### Model: AIInterviewAnswer
* **Purpose**: Records applicant responses, durations, and score assessments.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `interviewId` (`String`)
  * `questionId` (`String`)
  * `answer` (`Json`, Nullable)
  * `duration` (`Int`, Nullable)
  * `score` (`Float`, Nullable)
  * `createdAt` (`DateTime`, default `now()`)

#### Model: AIInterviewResult
* **Purpose**: Stores final compiled evaluations, overall score ratings, strengths, and recommendations.
* **Fields**:
  * `id` (`String`, UUID, PK)
  * `interviewId` (`String`, Unique)
  * `overallScore` (`Float`, Nullable)
  * `communication` (`Float`, Nullable)
  * `technical` (`Float`, Nullable)
  * `confidence` (`Float`, Nullable)
  * `grammar` (`Float`, Nullable)
  * `recommendation` (`Json`, Nullable)
  * `strengths` (`Json`, Nullable)
  * `weaknesses` (`Json`, Nullable)
  * `createdAt` (`DateTime`, default `now()`)

---

## 7. Functional Requirements

### Module A: User Authentication

* **Purpose**: Handles signup validations, hashes verification passwords, implements OTP rate controls, sets JWT refresh scopes, and authorizes active sessions.
* **Business Logic**:
  * Signup triggers a random 6-digit verification code. A Bcrypt hash is stored in `VerificationCode`.
  * OTPs expire in 60 seconds; deletion runs in a `setTimeout` callback.
  * Resend requests are monitored inside the `Resend` model. After 3 tries, a 24-hour lockout is triggered. Success rolls back tries, while mail server failures restore the try counter to its previous value.
  * Users must confirm verification status (`is_verifyed: true`) before logging in.
  * Tokens rotate: access token (15 mins), refresh token (7 days).
* **User Flow**: Registration $\rightarrow$ Email OTP Arrival $\rightarrow$ Verification Call $\rightarrow$ JWT Token Set Issued $\rightarrow$ Login/Logout Operations.
* **Database Tables**: `User`, `VerificationCode`, `Resend`
* **API Endpoints**:
  * `POST /api/auth/signup`
  * `POST /api/auth/verify-code`
  * `POST /api/auth/resend-otp`
  * `POST /api/auth/login`
  * `POST /api/auth/logout`
  * `POST /api/auth/refresh-token`
* **Controllers**: [authController.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/controllers/authController.js)
* **Services**:
  * Hashing & Tokens: [jwt.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/utils/jwt.js)
  * Email Sending: [email.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/utils/email.js) (Resend API)
  * Format Checkers: [validators.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/utils/validators.js)
* **Validations**: Formats email (`/^\S+@\S+\.\S+$/`), password requires $\ge 8$ chars, uppercase, lowercase, numbers, and symbol characters.
* **Response Structure**:
  * Success login returns: `{ accessToken, refreshToken, user: { id, fullName, email, is_verifyed, createdAt, updatedAt } }`
* **Possible Errors**: `Email is already registered.`, `Too many resend attempts. Try again in X hour(s).`, `Email not verified.`, `Invalid verification code.`, `Verification code has expired.`
* **Dependencies**: BcryptJS, JSONWebToken, Resend API.

### Module B: Resume Section & Document Manager

* **Purpose**: Manages sectional resume headers, contents, categorizations, and trackable download balances.
* **Business Logic**:
  * Documents can exist independently or under custom Section containers.
  * Creating documents consumes user credits (using `creditsChecker`).
  * Section deletions cascaded-delete all related documents inside the section before purging the section itself.
  * Atomic downloads: PATCH `/api/documents/:id/download` decrements `downloadsLeft` by 1 down to a minimum of 0.
* **Database Tables**: `Section`, `Document`, `User`, `Subscription`
* **API Endpoints**:
  * `POST /api/documents`
  * `PUT /api/documents`
  * `GET /api/documents/:id`
  * `DELETE /api/documents/:id`
  * `GET /api/documents/:id/downloads`
  * `PATCH /api/documents/:id/download`
  * `PUT /api/documents/:id/section`
  * `DELETE /api/documents/:id/section`
  * `POST /api/sections`
  * `PUT /api/sections`
  * `DELETE /api/sections/:id`
* **Controllers**:
  * [documentController.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/controllers/documentController.js)
  * [sectionController.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/controllers/sectionController.js)
* **Workflow**: Dashboard Request $\rightarrow$ Fetch Grouped Documents $\rightarrow$ Create Document (Debit Credit Counter) $\rightarrow$ Move into Custom Section.
* **Response Structure**:
  * Dashboard JSON lists: `resumes`, `coverLetters`, `resignationLetters`, and `sections: [ { id, name, documents: [] } ]`.
* **Possible Errors**: `Document name is required.`, `Invalid section id.`, `No downloads left.`, `Insufficient credits`.

### Module C: AI Resume Agent (Optimizations & Scores)

* **Purpose**: Provides AI optimization recommendations, ATS scoring checks, and interactive chat.
* **Business Logic**:
  * **Chat**: Dialogues are saved in `AIConversation` as user-assistant message flows. OpenAI response utilizes JSON Schema constraints.
  * **Analysis**: Highlights score details (ATS, keyword, grammar, impact) and saves the parsed metrics in `ResumeAnalysis`.
  * **Optimization**: Requests OpenAI to write optimized copy, but does not overwrite the database document (returns JSON result only).
* **Database Tables**: `AIResumeAgent`, `AIConversation`, `ResumeAnalysis`, `ResumeTarget`
* **API Endpoints**:
  * `POST /api/ai-resume-agents`
  * `GET /api/ai-resume-agents`
  * `GET /api/ai-resume-agents/:id`
  * `PUT /api/ai-resume-agents/:id`
  * `DELETE /api/ai-resume-agents/:id`
  * `POST /api/ai-resume-agents/:id/chat`
  * `POST /api/ai-resume-agents/analysis/:documentId`
  * `GET /api/ai-resume-agents/analysis/:documentId`
  * `POST /api/ai-resume-agents/optimize/:documentId`
* **Controllers**:
  * [aiResumeAgent.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/controllers/aiResumeAgent.controller.js)
  * [aiResumeAnalysis.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/controllers/aiResumeAnalysis.controller.js)
  * [aiResumeOptimization.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/controllers/aiResumeOptimization.controller.js)
  * [aiResumeChat.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/controllers/aiResumeChat.controller.js)
* **Services**:
  * [openai.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/openai.service.js)
  * [aiResumeAgent.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/aiResumeAgent.service.js)
  * [aiResumeAnalysis.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/aiResumeAnalysis.service.js)
  * [aiResumeOptimization.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/aiResumeOptimization.service.js)
  * [aiResumeTargeting.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/aiResumeTargeting.service.js)
* **Validations**: Form schemas validated using Joi definitions in [aiResumeAgent.validation.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/validations/aiResumeAgent.validation.js) (not active as Express middlewares).
* **Response Structure**:
  * Chat/Analysis response: JSON structured output with score summaries and recommendation details.
* **Possible Errors**: `Document not found.`, `Agent not found.`, `JSON parsing failures`.
* **Important Implementation Note (Bug Found)**:
  * In [aiResumeTargeting.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/aiResumeTargeting.service.js#L39), the code tries to save targeted resumes to PostgreSQL by calling `generatedData: JSON.parse(response)`. However, `openai.service.js` already returns a parsed JavaScript Object from `JSON.parse()`. This double parsing will trigger a `TypeError` crash!

### Module D: AI Resume Streaming (SSE)

* **Purpose**: Uses Server-Sent Events (SSE) to stream real-time AI responses, parse document uploads, and update client interfaces dynamically.
* **Business Logic**:
  * Initiates headers: `Content-Type: text/event-stream`, `Connection: keep-alive`, `Cache-Control: no-cache`.
  * **Interactive Streams**: `streamChat` and `streamFileGeneration` connect directly to OpenAI's streaming completions API (`stream: true`) to write chunk tokens over HTTP.
  * **Simulated/Mocked Streams**: `streamAnalysis`, `streamOptimization`, `streamTargetResume`, and `streamGeneration` are simulated/mocked. They immediately write hardcoded progress intervals (`progress: 10`, `progress: 40`, `message: "Extracting skills..."`) and close connection headers without calling external AI providers.
* **Database Tables**: None associated.
* **API Endpoints**:
  * `POST /api/ai-resume-agents/:id/chat/stream`
  * `POST /api/ai-resume-agents/analysis/:documentId/stream`
  * `POST /api/ai-resume-agents/optimize/:documentId/stream`
  * `POST /api/ai-resume-agents/generate/stream`
  * `POST /api/ai-resume-agents/generate/with-file/stream` (Multer upload parses Buffer data)
  * `POST /api/ai-resume-agents/target-resume/:documentId/stream`
* **Controllers**: [aiResumeStream.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/controllers/aiResumeStream.controller.js)
* **Services**:
  * [aiResumeStream.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/aiResumeStream.service.js)
  * [documentParser.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/documentParser.service.js)

### Module E: AI Interview Module (Mock Sessions)

* **Purpose**: Manages mock interview pipelines, including job listings, resume mappings, generated questions, candidate answers, and overall score results.
* **Business Logic**:
  * Tracks session progression via status states: `DRAFT` $\rightarrow$ `RESUME_SELECTED` $\rightarrow$ `JOB_SELECTED` $\rightarrow$ `READY` $\rightarrow$ `STARTED` $\rightarrow$ `COMPLETED` / `CANCELLED`.
  * Questions can be reordered transactionally using Prisma's `$transaction` query parser.
  * Progress metrics: Calculating percentage completed based on matching answer records.
  * **Important Implementation Note**: The server contains NO automated question generation or answer evaluation logic using OpenAI. The services function strictly as REST database wrappers, accepting predefined details (such as overall score, strengths, and expected answers) directly via the API payloads.
* **Database Tables**: `AIInterview`, `AIInterviewJob`, `AIInterviewQuestion`, `AIInterviewAnswer`, `AIInterviewResult`
* **API Endpoints**:
  * `POST /api/ai-interviews` / `GET` / `PUT` / `DELETE` (Session wrappers)
  * `PUT /api/ai-interviews/:id/resume` / `GET` / `DELETE`
  * `POST /api/ai-interviews/:id/job` / `GET` / `PUT` / `DELETE`
  * `POST /api/ai-interviews/:id/questions` / `GET` / `PATCH (reorder)`
  * `GET/PUT/DELETE /api/ai-interviews/questions/:questionId`
  * `POST /api/ai-interviews/:id/answers` / `GET` / `GET (progress)`
  * `GET/PUT/DELETE /api/ai-interviews/answers/:answerId`
  * `POST /api/ai-interviews/:id/result` / `GET` / `PUT` / `DELETE`
  * `GET /api/ai-interviews/:id/summary` (Retrieves full interview details, including jobs, questions, answers, and evaluations)
* **Controllers**:
  * [aiInterview.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/controllers/aiInterview.controller.js)
  * [aiInterviewAnswer.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/controllers/aiInterviewAnswer.controller.js)
  * [aiInterviewJob.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/controllers/aiInterviewJob.controller.js)
  * [aiInterviewQuestion.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/controllers/aiInterviewQuestion.controller.js)
  * [aiInterviewResult.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/controllers/aiInterviewResult.controller.js)
  * [aiInterviewResume.controller.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/controllers/aiInterviewResume.controller.js)
* **Services**:
  * [aiInterview.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/services/aiInterview.service.js)
  * [aiInterviewAnswer.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/services/aiInterviewAnswer.service.js)
  * [aiInterviewJob.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/services/aiInterviewJob.service.js)
  * [aiInterviewQuestion.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/services/aiInterviewQuestion.service.js)
  * [aiInterviewResult.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/services/aiInterviewResult.service.js)
  * [aiInterviewResume.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-interview/services/aiInterviewResume.service.js)
* **Possible Errors**: `Interview not found.`, `Interview question not found.`, `Answer already exists for this question.`, `Job description already exists.`, `Interview result already exists.`

---

## 8. API Documentation

### REST API Endpoints Matrix

| Component | Method | Route | Description | Auth | Request Schema / Payload |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/api/auth/signup` | Register user & send OTP | None | `{ fullName, email, password }` |
| **Auth** | `POST` | `/api/auth/verify-code` | Confirm OTP & issue tokens | None | `{ email, code }` |
| **Auth** | `POST` | `/api/auth/resend-otp` | Re-dispatch 6-digit OTP | None | `{ email }` |
| **Auth** | `POST` | `/api/auth/login` | Authenticate & issue tokens | None | `{ email, password }` |
| **Auth** | `POST` | `/api/auth/logout` | Revoke user refresh token | Optional | `{ token }` (or Auth Header) |
| **Auth** | `POST` | `/api/auth/refresh-token` | Rotate access & refresh token | None | `{ refreshToken }` |
| **User** | `GET` | `/api/me/dashboard` | Grouped resumes & sections | Required | None |
| **Sections** | `POST` | `/api/sections` | Create Section | Required | `{ name }` |
| **Sections** | `PUT` | `/api/sections` | Rename Section by ID/Name | Required | `{ id?, name?, newName }` |
| **Sections** | `DELETE`| `/api/sections/:id` | Cascaded delete Section & docs | Required | None |
| **Documents**| `POST` | `/api/documents` | Create Document (Debit Credit) | Required | `{ name, experience, sectionId, content, documentType }` |
| **Documents**| `PUT` | `/api/documents` | Update Document | Required | `{ id?, name?, newName, experience, sectionId, content }` |
| **Documents**| `GET` | `/api/documents/:id` | Fetch Document | Required | None |
| **Documents**| `DELETE`| `/api/documents/:id` | Delete Document | Required | None |
| **Downloads**| `GET` | `/api/documents/:id/downloads` | Check remaining downloads count | Required | None |
| **Downloads**| `PATCH`| `/api/documents/:id/download` | Decrement download counter | Required | None |
| **AI Agent** | `POST` | `/api/ai-resume-agents` | Create Custom Agent | Required | `{ title, prompt }` |
| **AI Agent** | `GET` | `/api/ai-resume-agents` | List User Agents | Required | Query: `?page=1&limit=10` |
| **AI Agent** | `GET` | `/api/ai-resume-agents/:id` | Fetch Agent & history | Required | None |
| **AI Agent** | `PUT` | `/api/ai-resume-agents/:id` | Update Agent configurations | Required | `{ title, prompt, status }` |
| **AI Agent** | `DELETE`| `/api/ai-resume-agents/:id` | Delete Agent | Required | None |
| **AI Agent** | `POST` | `/api/ai-resume-agents/:id/chat` | Send non-streaming chat turn | Required | `{ message }` |
| **AI Agent** | `POST` | `/api/ai-resume-agents/analysis/:documentId`| Analyze resume | Required | None |
| **AI Agent** | `GET` | `/api/ai-resume-agents/analysis/:documentId`| Get latest resume analysis | Required | None |
| **AI Agent** | `POST` | `/api/ai-resume-agents/optimize/:documentId`| Optimize resume content | Required | None |
| **Streaming** | `POST` | `/api/ai-resume-agents/:id/chat/stream` | Stream AI chat tokens (SSE) | Required | `{ message }` |
| **Streaming** | `POST` | `/api/ai-resume-agents/analysis/:documentId/stream` | Stream resume analysis progress (SSE)| Required | None |
| **Streaming** | `POST` | `/api/ai-resume-agents/optimize/:documentId/stream` | Stream resume optimization progress (SSE)| Required | None |
| **Streaming** | `POST` | `/api/ai-resume-agents/generate/stream` | Stream resume generation sections (SSE) | Required | None |
| **Streaming** | `POST` | `/api/ai-resume-agents/generate/with-file/stream` | Parse upload file & stream AI content | Required | Form-data: `file`, `prompt`, `documentType` etc. |
| **Streaming** | `POST` | `/api/ai-resume-agents/target-resume/:documentId/stream`| Stream target resume steps (SSE)| Required | None |
| **Interviews**| `POST` | `/api/ai-interviews` | Create Mock Interview session | Required | `{ title, difficulty, interviewType, duration, totalQuestions }` |
| **Interviews**| `GET` | `/api/ai-interviews` | Paginated user mock sessions | Required | Query: `?page=1&limit=10` |
| **Interviews**| `GET` | `/api/ai-interviews/:id` | Fetch Session details | Required | None |
| **Interviews**| `PUT` | `/api/ai-interviews/:id` | Update Session configurations | Required | `{ title, difficulty, status, duration, totalQuestions }` |
| **Interviews**| `DELETE`| `/api/ai-interviews/:id` | Delete Interview | Required | None |
| **Interviews**| `PUT` | `/api/ai-interviews/:id/resume`| Link resume to mock session | Required | `{ documentId }` |
| **Interviews**| `GET` | `/api/ai-interviews/:id/resume`| Get Linked resume | Required | None |
| **Interviews**| `DELETE`| `/api/ai-interviews/:id/resume`| Unlink resume from session | Required | None |
| **Interviews**| `POST` | `/api/ai-interviews/:id/job` | Set job description requirements | Required | `{ companyName, jobTitle, location, jobDescription }` |
| **Interviews**| `GET` | `/api/ai-interviews/:id/job` | Get Linked job details | Required | None |
| **Interviews**| `PUT` | `/api/ai-interviews/:id/job` | Update Linked job details | Required | `{ companyName, jobTitle, location, jobDescription }` |
| **Interviews**| `DELETE`| `/api/ai-interviews/:id/job` | Delete Linked job | Required | None |
| **Interviews**| `POST` | `/api/ai-interviews/:id/questions`| Link custom question | Required | `{ question, expectedAnswer, order }` |
| **Interviews**| `GET` | `/api/ai-interviews/:id/questions`| Get session questions list | Required | None |
| **Interviews**| `PATCH`| `/api/ai-interviews/:id/questions/reorder`| Transactional question ordering | Required | `{ questions: [ { id, order } ] }` |
| **Interviews**| `GET` | `/api/ai-interviews/questions/:questionId`| Get Question by ID | Required | None |
| **Interviews**| `PUT` | `/api/ai-interviews/questions/:questionId`| Update Question details | Required | `{ question, expectedAnswer, order }` |
| **Interviews**| `DELETE`| `/api/ai-interviews/questions/:questionId`| Delete Question | Required | None |
| **Interviews**| `POST` | `/api/ai-interviews/:id/answers`| Create candidate answer response | Required | `{ questionId, answer, duration, score }` |
| **Interviews**| `GET` | `/api/ai-interviews/:id/answers`| Get session answers list | Required | None |
| **Interviews**| `GET` | `/api/ai-interviews/:id/progress`| Get answers percentage progress | Required | None |
| **Interviews**| `GET` | `/api/ai-interviews/answers/:answerId`| Get Answer details | Required | None |
| **Interviews**| `PUT` | `/api/ai-interviews/answers/:answerId`| Update Answer | Required | `{ answer, duration, score }` |
| **Interviews**| `DELETE`| `/api/ai-interviews/answers/:answerId`| Delete Answer | Required | None |
| **Interviews**| `POST` | `/api/ai-interviews/:id/result`| Generate final score results | Required | `{ overallScore, communication, technical, weaknesses }` |
| **Interviews**| `GET` | `/api/ai-interviews/:id/result`| Get session result | Required | None |
| **Interviews**| `PUT` | `/api/ai-interviews/:id/result`| Update session result | Required | `{ overallScore, communication, weaknesses }` |
| **Interviews**| `DELETE`| `/api/ai-interviews/:id/result`| Delete Result & reset state | Required | None |
| **Interviews**| `GET` | `/api/ai-interviews/:id/summary`| Get complete summary profile | Required | None |

---

## 9. User Workflows

### User Verification & Signup Workflow
```mermaid
sequenceDiagram
    actor User
    participant App as Client Application
    participant API as Express API Gate
    participant DB as PostgreSQL Database
    participant Mail as Resend Provider

    User->>App: Input FullName, Email, Password
    App->>API: POST /api/auth/signup
    API->>DB: Check if Email exists
    alt Email Registered
        DB-->>API: Conflict found
        API-->>App: 400 bad request (Email already registered)
        App-->>User: Show signup error
    else Email Free
        API->>API: Generate 6-digit OTP code
        API->>API: Generate Bcrypt hash of OTP code
        API->>DB: Store hashed code (VerificationCode table)
        API->>Mail: sendVerificationCode(to, code)
        Mail-->>API: Dispatch success
        API-->>App: 201 Created (Verification code sent to email)
        App-->>User: Request 6-digit input verification code
    end

    User->>App: Input 6-digit code
    App->>API: POST /api/auth/verify-code
    API->>DB: Fetch latest code where email match
    alt Code Expired / Code Invalid
        API-->>App: 400 Bad Request (Invalid verification code / expired)
        App-->>User: Show verification error
    else Verification Success
        API->>DB: Set User is_verifyed = true
        API->>DB: Remove VerificationCode records for email
        API->>API: Generate JWT Access & Refresh Tokens
        API->>DB: Store Refresh Token on User record
        API-->>App: 200 OK (Tokens, User details)
        App-->>User: Navigate to Dashboard UI
    end
```

### Document Collaboration & Live WS Editing Workflow
```mermaid
sequenceDiagram
    actor Client A
    actor Client B
    participant WS as Socket.IO Server
    participant DB as PostgreSQL Database

    Client A->>WS: Connect (Header: Authorization Bearer Token)
    WS->>WS: Verify Token & extract User ID
    alt Token Invalid
        WS-->>Client A: Emit socket:error & disconnect
    end
    
    Client A->>WS: Emit joinDocument { docId }
    WS->>DB: Verify Document Ownership
    alt Not Owned / Not Found
        WS-->>Client A: Emit joinError { error }
    else Success
        WS->>WS: Add Client A to Room(docId)
        WS-->>Client A: Emit joined { docId, document }
    end

    Client B->>WS: Emit joinDocument { docId } (joins same room)
    WS-->>Client B: Emit joined { docId, document }

    Client A->>WS: Emit doc:update { docId, content }
    WS->>DB: Persist content update immediately
    DB-->>WS: Return saved timestamp
    WS-->>Client A: Emit doc:saved { docId, updatedAt }
    WS-->>Client B: Emit doc:remoteChange { docId, content, updatedAt }
```

### AI Interview Mock Session Workflow
```mermaid
stateDiagram-v2
    [*] --> DRAFT : Create AI Interview Session
    DRAFT --> RESUME_SELECTED : Assign Resume to Session
    RESUME_SELECTED --> DRAFT : Remove Selected Resume
    RESUME_SELECTED --> JOB_SELECTED : Assign Job details & description
    JOB_SELECTED --> RESUME_SELECTED : Delete job details
    
    state ReadyCheck <<choice>>
    JOB_SELECTED --> ReadyCheck : Has questions assigned?
    ReadyCheck --> READY : Yes (State transition)
    ReadyCheck --> JOB_SELECTED : No questions yet
    
    READY --> STARTED : Set Start state (startedAt timestamp set)
    STARTED --> COMPLETED : Add Interview Result (completedAt set)
    COMPLETED --> STARTED : Delete Interview Result
    STARTED --> CANCELLED : Admin/User manual cancellation
```

---

## 10. AI Modules

### OpenAI Service Configuration
The OpenAI integration is initialized in [openai.service.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/services/openai.service.js) using the `Sk-proj-...` developer environment key. The system targets `gpt-5.5` or fallbacks to `gpt-4.1-mini` based on configurations.

### Structured Response Schema
For non-streaming AI completions (such as Chat Agents), the backend enforces structured output response parsing utilizing `response_format: { type: "json_schema" }` with the following parameters:
```json
{
  "name": "resume_agent_response",
  "schema": {
    "type": "object",
    "properties": {
      "success": { "type": "boolean" },
      "title": { "type": "string" },
      "summary": { "type": "string" },
      "content": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "type": { "type": "string", "enum": ["paragraph", "heading", "bullet_list", "tips", "resume_section", "recommendation"] },
            "title": { "type": "string" },
            "text": { "type": "string" },
            "items": { "type": "array", "items": { "type": "string" } }
          }
        }
      }
    },
    "required": ["success", "title", "summary", "content"]
  }
}
```

### Server-Sent Events (SSE) Flow
1. **Chat SSE**: Connects to OpenAI completions stream (`stream: true`). Sends token objects containing chunk text sequentially via `data: {"token": "..."}`.
2. **File Generation SSE**: Reads the uploaded multipart file buffer, converts it to raw text using `Mammoth` / `PDF-Parse`, formats a target prompt, sends a combined content context to OpenAI, and streams text token updates back to the client.
3. **Simulated progress SSE**: Emit static increment arrays (such as 10%, 40%, 70%) to immediately close the event stream context.

---

## 11. Security Requirements

### Authentication & Sessions
* Access tokens are validated on every protected REST endpoint using the custom [jwtChecker.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/middleware/jwtChecker.js) middleware.
* Expired access tokens return `401 Unauthorized`. Clients must call `/refresh-token` with a valid refresh token.
* If a user logs out, the refresh token on their User record is set to `null` in the database. Subsequent verification calls with that token will be rejected as `Logged out`.

### CORS Configuration
CORS controls are defined inside `server.js` matching whitelist entries. Only allowed domains (e.g., frontend deployment hostnames, local network environments, and local development configurations) can access endpoints. Credentials options are set to `true`, and authorization headers are exposed.

### Trial Credits Authorization
The custom [creditsChecker.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/middleware/creditsChecker.js) middleware restricts document creations:
1. Checks user trial limits (`freeTrials > 0`). If present, decrements count and executes `next()`.
2. Otherwise, checks subscription records (`subscriptions == true`). Resolves the latest active record matching constraints:
   * `noOfTries > 0`
   * `expiryDate >= now`
3. Decrements active subscription trials by 1. Otherwise, throws a `403 Forbidden` response.

### File Upload & Input Security
* Multer is configured to use memory buffers (`multer.memoryStorage()`) to prevent temporary storage vulnerabilities.
* Max file size is capped at **10MB**.
* Explicit file extension whitelist validation: `.pdf`, `.docx`, `.doc`. All other file types return an immediate Express error.

---

## 12. Non-Functional Requirements

### Performance
* WebSocket connections utilize document-specific rooms. Update broadcasts are restricted to clients connected to the same room.
* Database updates for collaborative editing are persisted directly on the `doc:update` socket event.

### Scalability
* The architecture separates core operations from AI modules under the `modules/` directory, allowing modular refactoring or extraction into separate microservices.
* Database interactions use Prisma Client connection pooling.

### Maintainability
* Express middleware is organized centrally (`jwtChecker.js`, `creditsChecker.js`).
* All REST responses use the standardized [SyntaxilitYAPIResponseManager.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/syntaxility-api-response-manager/SyntaxilitYAPIResponseManager.js) helper.

### Reliability
* Transaction blocks (`prisma.$transaction`) are used for batch database updates (e.g., question reordering) to prevent partial execution.
* The resend OTP feature is rate-limited to 3 attempts, with a 24-hour lockout on the 4th, ensuring system reliability under spam scenarios.

---

## 13. Error Handling

### Standardized Response Structures
All API error and success responses are formatted using the [SyntaxilitYAPIResponseManager.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/syntaxility-api-response-manager/SyntaxilitYAPIResponseManager.js) helper.

#### Example: 400 Bad Request
```json
{
  "status": 400,
  "code": "HTTP_400_BAD_REQUEST",
  "message": "Bad request description",
  "data": {}
}
```

#### Example: 401 Unauthorized
```json
{
  "status": 401,
  "code": "HTTP_401_UNAUTHORIZED",
  "message": "Unauthorized access description",
  "data": {}
}
```

### Global Error Handler Middleware
Uncaught errors are processed by the global error handler middleware defined in [server.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/server.js#L117-L171). It maps error status codes to their respective standard JSON responses.

```javascript
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  if (status >= 500) {
    console.error(err);
  }
  switch (status) {
    case 400:
      return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(res, err.message);
    case 401:
      return SyntaxilitYAPIResponseManager.HTTP_401_UNAUTHORIZED(res, err.message);
    case 403:
      return SyntaxilitYAPIResponseManager.HTTP_403_FORBIDDEN(res, err.message);
    case 404:
      return SyntaxilitYAPIResponseManager.HTTP_404_NOT_FOUND(res, err.message);
    case 409:
      return SyntaxilitYAPIResponseManager.HTTP_409_CONFLICT(res, err.message);
    case 422:
      return SyntaxilitYAPIResponseManager.HTTP_422_UNPROCESSABLE_ENTITY(res, err.message);
    default:
      return SyntaxilitYAPIResponseManager.HTTP_500_INTERNAL_SERVER_ERROR(res, err.message || "Internal Server Error");
  }
});
```

---

## 14. File Upload

* **Supported Formats**: `.pdf`, `.docx`, `.doc`
* **Storage Provider**: In-memory buffer configuration (`multer.memoryStorage()`).
* **Validation Middleware**: Located in [upload.middleware.js](file:///Users/zaeemulhassan/Projects/resume-builder-backend/modules/ai-resume-agent/middleware/upload.middleware.js). Enforces file size limitations and extension checks.
* **Workflow**: File stream sent to `/api/ai-resume-agents/generate/with-file/stream` $\rightarrow$ Multer verifies constraints $\rightarrow$ File parsing (PDF-Parse/Mammoth) $\rightarrow$ Extracted text content formatted as system prompt $\rightarrow$ Streamed response back to client.

---

## 15. Sequence Diagrams

### Authentication & Token Rotation Flow
```mermaid
sequenceDiagram
    actor Client
    participant Auth as Auth Route / Controller
    participant JWT as JWT Utility
    participant DB as PostgreSQL Database

    Client->>Auth: POST /api/auth/refresh-token { refreshToken }
    Auth->>JWT: Verify Refresh Token signature
    alt Signature Expired / Invalid
        JWT-->>Auth: Throw JWT Error
        Auth-->>Client: 401 Unauthorized (Invalid or expired refresh token)
    end
    
    Auth->>DB: Fetch user by id matching payload
    DB-->>Auth: User record
    
    alt User has no active refreshToken (Logged out)
        Auth-->>Client: 401 Unauthorized (User is logged out)
    else DB token != Payload token
        Auth-->>Client: 401 Unauthorized (Refresh token mismatch)
    end

    Auth->>JWT: createAccessToken(userPayload)
    Auth->>JWT: createRefreshToken(userPayload)
    Auth->>DB: Update user.refreshToken to new refresh token
    Auth-->>Client: 200 OK { accessToken, refreshToken, user }
```

### Resume Generation & SSE Streaming
```mermaid
sequenceDiagram
    actor Client
    participant API as Express API
    participant Stream as Stream Service
    participant PDF as PDF Parser
    participant OpenAI as OpenAI completions

    Client->>API: POST /api/ai-resume-agents/generate/with-file/stream (multipart form-data)
    API->>API: Multer verifies limits
    API->>Stream: streamFileGeneration(req, res)
    Stream->>Client: Send SSE Headers (event: started, status: 200)
    
    alt File Uploaded
        Stream->>Client: Send progress: 5 (Reading file...)
        Stream->>PDF: parse(file.buffer)
        PDF-->>Stream: Extracted raw text
    end
    
    Stream->>Client: Send progress: 15 (Preparing AI prompt...)
    Stream->>OpenAI: chat.completions.create(messages, stream: true)
    
    loop Stream chunks
        OpenAI->>Stream: Chunk data token
        Stream->>Client: Send event: token, data: { token }
    end
    
    Stream->>Client: Send event: completed, data: { fullText }
    Stream->>Client: Send event: done, data: {}
    Stream->>Client: Close Response stream connection
```

---

## 16. Activity Diagrams

### Resume Builder Document Manipulation
```mermaid
stateDiagram-v2
    [*] --> CreateDocument : User Requests creation
    CreateDocument --> CheckCredits : Validate Free trials / Subscriptions
    
    state CreditStatus <<choice>>
    CheckCredits --> CreditStatus
    CreditStatus --> DeductCredit : Has credits (trial / subscriber tries)
    CreditStatus --> ErrorHold : Insufficient credits (trial 0 & sub inactive)
    
    ErrorHold --> [*] : Return 403 Forbidden
    
    DeductCredit --> SaveRecord : Save document in database
    SaveRecord --> JoinLiveSocket : Open collaborative edit socket room
    
    state LiveCollaboration {
        [*] --> SyncContent : User inputs text updates
        SyncContent --> ThrottleClient : Debounce updates (client-side)
        ThrottleClient --> EmitDocUpdate : Send doc:update payload
        EmitDocUpdate --> SaveDb : Update Document content in DB
        SaveDb --> BroadcastChanges : Emit doc:remoteChange to other users in room
        BroadcastChanges --> SyncContent : Wait for next keystroke
    }
    
    LiveCollaboration --> DeleteDocument : User Deletes Document
    DeleteDocument --> PurgeFromDb : Remove document record
    PurgeFromDb --> [*] : Session Ended
```

### Interview Module Operations
```mermaid
stateDiagram-v2
    [*] --> SetupInterview : Create Interview session
    SetupInterview --> LinkResume : PUT /api/ai-interviews/:id/resume
    LinkResume --> LinkJobDescription : POST /api/ai-interviews/:id/job
    
    state QuestionCreation {
        [*] --> AddQuestions : Create Interview Question
        AddQuestions --> ArrangeOrder : Set Questions Order index
        ArrangeOrder --> ReorderAPI : Transaction reordering check
    }
    
    LinkJobDescription --> QuestionCreation
    QuestionCreation --> StartedState : Ready check passes (status -> STARTED)
    
    state PlayLoop {
        [*] --> RenderQuestion : Present Question
        RenderQuestion --> SendAnswer : POST /api/ai-interviews/:id/answers
        SendAnswer --> CheckProgress : Calculate percentage completion
    }
    
    StartedState --> PlayLoop
    PlayLoop --> ResultGeneration : All questions answered (completed = true)
    ResultGeneration --> CompleteSession : POST /api/ai-interviews/:id/result (status -> COMPLETED)
    CompleteSession --> SummaryView : Get Interview Summary profile
    SummaryView --> [*]
```

---

## 17. State Diagrams

### Mock Interview Session States
```mermaid
stateDiagram-v2
    [*] --> DRAFT : createInterview()
    DRAFT --> RESUME_SELECTED : assignResume()
    RESUME_SELECTED --> DRAFT : removeResume()
    RESUME_SELECTED --> JOB_SELECTED : createJob()
    JOB_SELECTED --> RESUME_SELECTED : deleteJob()
    
    READY --> STARTED : startedAt timestamp assigned
    STARTED --> COMPLETED : createResult() / completedAt set
    COMPLETED --> STARTED : deleteResult()
    STARTED --> CANCELLED : Manual updateStatus("CANCELLED")
```

### Resume Document Types and States
```mermaid
stateDiagram-v2
    [*] --> RESUME : documentType = "RESUME"
    [*] --> COVER_LETTER : documentType = "COVER_LETTER"
    [*] --> RESIGNATION_LETTER : documentType = "RESIGNATION_LETTER"
    
    state ActiveDocument {
        [*] --> NormalDraft : Initial save
        NormalDraft --> DownloadDepleted : downloadsLeft hits 0
    }
    
    RESUME --> ActiveDocument
    COVER_LETTER --> ActiveDocument
    RESIGNATION_LETTER --> ActiveDocument
```

---

## 18. Current Implementation Status

The table below outlines the implementation status of the modules based on the codebase analysis:

| Module | Implemented | Partial | In Progress | Future Scope | Comments / Code Base Reality |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Signup & Verify Flow** | Yes | | | | Full OTP hashing, expiry, cleanup scheduler. |
| **OTP Resend Limits** | Yes | | | | Tracks tries using `Resend` model, locks for 24h. |
| **JWT Access/Refresh** | Yes | | | | Session rotation tokens with 15m and 7d lifetimes. |
| **Section & Doc CRUD** | Yes | | | | Hierarchical database models and cascaded deletes. |
| **Downloads Counter** | Yes | | | | Atomic decrement calls. |
| **Dashboard Grouping**| Yes | | | | Resolves grouped sections, resumes, letters. |
| **Credits Middleware** | Yes | | | | Handles free trials and subscription counters. |
| **AI Resume Agent CRUD**| Yes | | | | CRUD endpoints on agent model database. |
| **AI Resume Chat** | Yes | | | | Structured chat logic, persists conversation. |
| **AI Resume Analysis** | Yes | | | | Calls OpenAI chat, parsing score parameters. |
| **AI Resume Optimization**| | Yes | | | Returns optimization copy, but **does not update** DB document. |
| **SSE streamChat** | Yes | | | | Streams real-time tokens from OpenAI API. |
| **SSE streamFileGeneration**| Yes | | | | Parses uploaded files and streams AI tokens. |
| **SSE streamAnalysis** | | | Yes | | Simulated; sends hardcoded progress increments. |
| **SSE streamOptimization**| | | Yes | | Simulated; sends hardcoded progress steps. |
| **SSE streamGeneration** | | | Yes | | Simulated; sends hardcoded sections names. |
| **SSE streamTargetResume**| | | Yes | | Simulated; sends hardcoded targeting progress. |
| **AI Interview CRUD** | Yes | | | | Full CRUD for interviews, jobs, questions, answers. |
| **AI Interview Question Reorder**| Yes | | | | Uses Prisma `$transaction` transactions. |
| **AI Interview AI logic**| | | | Yes | **No OpenAI evaluation/generation implemented.** |

---

## 19. Future Scope

1. **AI Interview Evaluation & Generation**: Implement OpenAI completion services inside `aiInterviewQuestion.service.js` to automatically generate mock questions based on the candidate's resume and target job description, and evaluate candidate answers in real-time.
2. **True SSE Streaming (Analysis & Optimizations)**: Replace the simulated progress updates in `aiResumeStream.service.js` with active OpenAI completion streaming APIs.
3. **Persisted AI Optimizations**: Add a database save handler inside `aiResumeOptimization.controller.js` to allow users to save optimized content back to the Document `content` field.
4. **Targeting Parser Fix**: Fix the double JSON parsing bug in `aiResumeTargeting.service.js` by removing the `JSON.parse(response)` wrapper on the already parsed OpenAI service output.

---

## 20. Appendix

### Folder Structure
```
resume-builder-backend/
├── controllers/
│   ├── authController.js
│   ├── dashboardController.js
│   ├── documentController.js
│   ├── sectionController.js
│   └── socketController.js
├── middleware/
│   ├── creditsChecker.js
│   └── jwtChecker.js
├── modules/
│   ├── ai-interview/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   └── validations/
│   └── ai-resume-agent/
│       ├── controllers/
│       ├── middleware/
│       ├── prompts/
│       ├── routes/
│       ├── services/
│       ├── swagger/
│       └── validations/
├── prisma/
│   └── schema.prisma
├── routes/
│   ├── auth.js
│   ├── documents.js
│   ├── me.js
│   ├── sections.js
│   └── socket.js
├── syntaxility-api-response-manager/
│   ├── index.js
│   ├── PaginationHelper.js
│   └── SyntaxilitYAPIResponseManager.js
├── utils/
│   ├── email.js
│   ├── jwt.js
│   └── validators.js
├── package.json
└── server.js
```

### Database Schema Summary
Database is managed via Prisma targeting PostgreSQL. Primary keys are modeled as uuid types. Normalized indexes are defined on `VerificationCode` (`email`) and `User` (`email`).

### Technology Versions & Key Dependencies
* Node.js v18+ target
* `@prisma/client`: `^5.15.0`
* `express`: `^4.18.4`
* `socket.io`: `^4.8.3`
* `openai`: `^6.44.0`
* `pdf-parse`: `^1.1.1`
* `mammoth`: `^1.12.0`
* `jsonwebtoken`: `^9.0.2`
* `bcryptjs`: `^2.4.3`

### Environment Variables (.env)
* `DATABASE_URL`: Connection URL pointing to the RDS PostgreSQL instance.
* `PORT`: Listening port (defaults to `4000`).
* `RESEND_API_KEY`: API key for email delivery.
* `EMAIL_FROM`: Sender email configuration.
* `OPENAI_API_KEY`: API key for OpenAI integrations.
* `OPENAI_MODEL`: Active model name (defaults to `gpt-5.5` or `gpt-4.1-mini`).
* `JWT_SECRET`: Hex secret for access token verification.
* `JWT_REFRESH_SECRET`: Hex secret for refresh token rotation.
* `CORS_ORIGIN`: Comma-separated list of allowed origins.
* `PRODUCTION_URL` / `DEVELOPMENT_URL`: Server URLs used in Swagger specs.

### Swagger OpenAPI Summary
* Access Endpoint: `/api/docs`
* Content Specifications: Document, User, and AI Interview models. Includes security definitions using `bearerAuth` (bearerFormat: JWT).
