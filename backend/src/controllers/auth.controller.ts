import { timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '../middlewares/auth.middleware';

const matches = (supplied: string, expected: string): boolean => {
  const suppliedBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length && timingSafeEqual(suppliedBytes, expectedBytes);
};

export const login = (req: Request, res: Response): void => {
  const { username, password } = req.body as { username?: unknown; password?: unknown };
  // Sin usuario es el admin; con usuario solo se compara contra el demo.
  const role: Role = username === undefined || username === '' ? 'admin' : 'demo';
  // La clave demo es pública: si coincide con la del admin, el demo queda desactivado.
  const demoPassword = process.env.DEMO_PASS === process.env.ADMIN_PASS ? undefined : process.env.DEMO_PASS;
  const expectedPassword = role === 'admin' ? process.env.ADMIN_PASS : demoPassword;
  const demoUser = process.env.DEMO_USER;
  const jwtSecret = process.env.JWT_SECRET;

  if ((role === 'admin' && !expectedPassword) || !jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
    res.status(503).json({ message: 'El acceso de administrador no está configurado correctamente.' });
    return;
  }

  const userMatches = role === 'admin'
    || (typeof username === 'string' && !!demoUser && matches(username, demoUser));

  if (!userMatches || !expectedPassword || typeof password !== 'string' || !matches(password, expectedPassword)) {
    res.status(401).json({ message: 'Clave incorrecta.' });
    return;
  }

  const token = jwt.sign({ role }, jwtSecret, {
    algorithm: 'HS256',
    expiresIn: '8h',
  });
  res.json({ token, role });
};
