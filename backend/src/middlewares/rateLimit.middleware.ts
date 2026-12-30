import rateLimit from 'express-rate-limit';
import { readRole } from './auth.middleware';

const options = { standardHeaders: 'draft-8', legacyHeaders: false } as const;

export const loginLimiter = rateLimit({
  ...options,
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { message: 'Demasiados intentos. Esperá 15 minutos y probá de nuevo.' },
});

// El admin carga pedidos a mano por la misma ruta que el formulario público.
export const orderCreationLimiter = rateLimit({
  ...options,
  windowMs: 60 * 60_000,
  limit: 10,
  skip: (req) => readRole(req) === 'admin',
  message: { message: 'Se alcanzó el límite de pedidos. Probá de nuevo más tarde.' },
});

// Tope entre todas las IP, para que el demo no agote la cuota de Geoapify.
export const demoRouteGlobalLimiter = rateLimit({
  ...options,
  windowMs: 60 * 60_000,
  limit: 60,
  keyGenerator: () => 'demo',
  skip: (req) => readRole(req) !== 'demo',
  message: { message: 'Se alcanzó el límite de rutas del modo demo. Probá más tarde.' },
});

// La clave del demo es pública y cada ruta consume cuota de Geoapify.
export const demoRouteLimiter = rateLimit({
  ...options,
  windowMs: 10 * 60_000,
  limit: 10,
  skip: (req) => readRole(req) !== 'demo',
  message: { message: 'Se alcanzó el límite de rutas del modo demo. Probá en unos minutos.' },
});
