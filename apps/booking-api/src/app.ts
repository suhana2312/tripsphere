import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';

import { env } from './config/env';
import { requestIdMiddleware } from './middleware/requestId';
import { apiRateLimiter } from './middleware/rateLimit';
import { csrfProtection } from './middleware/csrf';
import { errorHandler } from './middleware/errorHandler';
import { httpRequestsTotal, register } from './lib/metrics';
import { prisma } from './lib/prisma';

import authRoutes from './routes/auth.routes';
import searchRoutes from './routes/search.routes';
import bookingsRoutes from './routes/bookings.routes';
import manageRoutes from './routes/manage.routes';
import itineraryRoutes from './routes/itinerary.routes';

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin.split(','),
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(requestIdMiddleware);
app.use(apiRateLimiter);
app.use(csrfProtection);

app.use((req, res, next) => {
  res.on('finish', () => {
    httpRequestsTotal.inc({ method: req.method, route: req.path, status: String(res.statusCode) });
  });
  next();
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'booking-api' });
});

app.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'not_ready', database: 'disconnected' });
  }
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

try {
  const openapiPath = path.resolve(__dirname, '../../../docs/api/openapi.yaml');
  const openapiDoc = YAML.load(openapiPath);
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiDoc));
} catch {
  // Swagger spec loaded when docs/api/openapi.yaml is present
}

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1', searchRoutes);
app.use('/api/v1', bookingsRoutes);
app.use('/api/v1', manageRoutes);
app.use('/api/v1', itineraryRoutes);

app.use(errorHandler);
