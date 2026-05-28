require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi    = require('swagger-ui-express');
const authRoutes   = require('./routes/auth');
const initDB       = require('./db/init');

const app = express();

app.use(cors());
app.use(express.json());

// ─── Swagger ──────────────────────────────────────────────────────────────────
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: { title: 'Auth Service API', version: '1.0.0', description: 'User & Authentication Service' },
    servers: [{ url: `http://localhost:${process.env.PORT || 5001}` }],
    components: {
      securitySchemes: {
        BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
  },
  apis: ['./routes/*.js'],
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { persistAuthorization: true }));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) =>
  res.json({ status: 'ok', service: 'Auth Service', port: process.env.PORT || 5001 })
);

// ─── Centralized Error Handler ────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[Auth Service Error]', err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5001;

initDB()
  .then(() => app.listen(PORT, () =>
    console.log(`Auth Service running on http://localhost:${PORT}\nSwagger docs: http://localhost:${PORT}/api-docs`)
  ))
  .catch((err) => {
    console.error('[Auth Service] Failed to initialize DB:', err.message);
    process.exit(1);
  });
