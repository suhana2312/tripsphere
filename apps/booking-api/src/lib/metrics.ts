import client from 'prom-client';

export const register = new client.Registry();
client.collectDefaultMetrics({ register });

export const httpRequestsTotal = new client.Counter({
  name: 'tripsphere_http_requests_total',
  help: 'Total HTTP requests processed by booking-api',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

export const reservationConflictsTotal = new client.Counter({
  name: 'tripsphere_reservation_conflicts_total',
  help: 'Total inventory concurrency conflicts prevented',
  registers: [register],
});
