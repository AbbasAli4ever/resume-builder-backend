const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const http = require('http');
const { Server } = require('socket.io');
const attachSockets = require('./controllers/socketController');
const authRoutes = require('./routes/auth');
const sectionRoutes = require('./routes/sections');
const documentRoutes = require('./routes/documents');
const meRoutes = require('./routes/me');
// const aiResumeAgentRoutes = require('./modules/ai-resume-agent-old/routes/aiResumeAgent.routes');
const aiAgentRoutes = require('./modules/ai-resume-agent/routes/aiAgent.routes');
const aiInterviewRoutes = require('./modules/ai-interview/routes/aiInterview.routes');
const { SyntaxilitYAPIResponseManager } = require('./syntaxility-api-response-manager');

dotenv.config();

const app = express();

// CORS must be first — before body parsing so error responses also get headers
// Set CORS_ORIGIN in .env:
//   dev  → CORS_ORIGIN=http://localhost:3000
//   prod → CORS_ORIGIN=https://your-frontend.vercel.app
// Multiple origins: CORS_ORIGIN=https://a.com,https://b.com
const rawOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);
const allowedOrigins = rawOrigins;

const corsOptions = {
  origin: (origin, callback) => {
    // allow server-to-server / curl (no Origin header) and listed origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin ${origin} not allowed`));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization'],
  exposedHeaders: ['Authorization'],
  credentials: true,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // explicit preflight for every route

app.use(express.json());

const PORT = process.env.PORT || 4000;
const API_BASE_URL = process.env.API_BASE_URL || `http://localhost:${PORT}`;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

if (!JWT_SECRET || !JWT_REFRESH_SECRET) {
  console.error('Missing JWT_SECRET or JWT_REFRESH_SECRET in .env');
  process.exit(1);
}

const swaggerOptions = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Resume App API',
      version: '1.0.0',
      description: 'Resume App backend API documentation including REST endpoints and WebSocket real-time events.',
    },
    servers: process.env.NODE_ENV === 'production'
    ? [
      {
        url: process.env.PRODUCTION_URL,
        description: 'Production server',
      },
    ]
    : [
      {
        url: process.env.DEVELOPMENT_URL,
        description: 'Local development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: [
    './routes/*.js',
    // './modules/ai-resume-agent-old/routes/*.js',
    './modules/ai-resume-agent/routes/*.js',
    './modules/ai-interview/routes/*.js',
  ],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/', (req, res) => res.json({ message: 'Resume App backend is running.' }));

app.use('/api/auth', authRoutes);
app.use('/api/sections', sectionRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/me', meRoutes);

// AI 
// app.use('/api/ai-resume-agents', aiResumeAgentRoutes);
app.use('/api/ai-agent', aiAgentRoutes);
app.use('/api/ai-interviews', aiInterviewRoutes);


app.use((req, res) => SyntaxilitYAPIResponseManager.HTTP_404_NOT_FOUND(res, 'Route not found.'));

app.use((err, req, res, next) => {

  const status = err.statusCode || 500;

  if (status >= 500) {
    console.error(err);
  }

  switch (status) {

    case 400:
      return SyntaxilitYAPIResponseManager.HTTP_400_BAD_REQUEST(
        res,
        err.message
      );

    case 401:
      return SyntaxilitYAPIResponseManager.HTTP_401_UNAUTHORIZED(
        res,
        err.message
      );

    case 403:
      return SyntaxilitYAPIResponseManager.HTTP_403_FORBIDDEN(
        res,
        err.message
      );

    case 404:
      return SyntaxilitYAPIResponseManager.HTTP_404_NOT_FOUND(
        res,
        err.message
      );

    case 409:
      return SyntaxilitYAPIResponseManager.HTTP_409_CONFLICT(
        res,
        err.message
      );

    case 422:
      return SyntaxilitYAPIResponseManager.HTTP_422_UNPROCESSABLE_ENTITY(
        res,
        err.message
      );

    default:
      return SyntaxilitYAPIResponseManager.HTTP_500_INTERNAL_SERVER_ERROR(
        res,
        err.message || "Internal Server Error"
      );

  }

});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization'],
    credentials: true,
  },
});

attachSockets(io);

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api/docs`);
});
