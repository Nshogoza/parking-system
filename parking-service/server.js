require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi    = require('swagger-ui-express');
const parkingRoutes = require('./routes/parking');
const initDB       = require('./db/init');

const app = express();

app.use(cors());
app.use(express.json());

// ─── Swagger ──────────────────────────────────────────────────────────────────
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title:       'Parking & Billing Service API',
      version:     '1.0.0',
      description: 'Manages parking spaces, car entries, exits and reports',
    },
    servers: [{ url: `http://localhost:${process.env.PORT || 5002}` }],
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
app.use('/api/parking', parkingRoutes);
app.use('/api/billing', parkingRoutes); // billing alias shares same router

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) =>
  res.json({ status: 'ok', service: 'Parking & Billing Service', port: process.env.PORT || 5002 })
);

// ─── Centralized Error Handler ────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[Parking Service Error]', err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5002;

initDB()
  .then(() => app.listen(PORT, () =>
    console.log(`Parking Service running on http://localhost:${PORT}\nSwagger docs: http://localhost:${PORT}/api-docs`)
  ))
  .catch((err) => {
    console.error('[Parking Service] Failed to initialize DB:', err.message);
    process.exit(1);
  });
