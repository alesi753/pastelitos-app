import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export type Role = 'admin' | 'demo';

export const demoReadOnly = {
  code: 'DEMO_READ_ONLY',
  message: 'Modo demo: no tenés permisos para hacer esto.',
};

export const readRole = (req: Request): Role | null => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  const jwtSecret = process.env.JWT_SECRET;
  if (scheme !== 'Bearer' || !token || !jwtSecret) {
    return null;
  }

  try {
    const claims = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    if (typeof claims !== 'object' || (claims.role !== 'admin' && claims.role !== 'demo')) {
      return null;
    }
    return claims.role;
  } catch {
    return null;
  }
};

const requireRole = (allowed: Role[]) => (req: Request, res: Response, next: NextFunction): void => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  const jwtSecret = process.env.JWT_SECRET;

  if (scheme !== 'Bearer' || !token) {
    res.status(403).json({ message: 'Acceso denegado. Faltan credenciales.' });
    return;
  }

  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
    res.status(503).json({ message: 'La autenticación no está configurada correctamente.' });
    return;
  }

  const role = readRole(req);
  if (!role) {
    res.status(401).json({ message: 'Token inválido o expirado.' });
    return;
  }
  if (!allowed.includes(role)) {
    res.status(403).json(demoReadOnly);
    return;
  }

  res.locals.role = role;
  next();
};

export const verifyAdmin = requireRole(['admin']);
// Solo para rutas que no modifican nada.
export const verifyViewer = requireRole(['admin', 'demo']);

export const blockDemo = (req: Request, res: Response, next: NextFunction): void => {
  // Sin cabecera es el formulario público. Con una sesión vencida no se crea nada como anónimo.
  if (!req.headers.authorization) {
    next();
    return;
  }

  const role = readRole(req);
  if (!role) {
    res.status(401).json({ message: 'Token inválido o expirado.' });
    return;
  }
  if (role === 'demo') {
    res.status(403).json(demoReadOnly);
    return;
  }
  next();
};
