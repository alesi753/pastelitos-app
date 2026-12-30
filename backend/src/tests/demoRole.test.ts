import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../app';

// La base se simula: estos tests nunca leen ni escriben pedidos reales.
const db = vi.hoisted(() => ({
  findAll: vi.fn(),
  findByPk: vi.fn(),
  create: vi.fn(),
  destroy: vi.fn(),
}));
vi.mock('../models/order', () => ({ default: db }));
vi.mock('../services/geoapify.service', () => ({
  GeoapifyError: class extends Error {},
  searchAddresses: vi.fn(async () => []),
  optimizeDeliveryRoute: vi.fn(async (stops: unknown[]) => ({ stops })),
}));

const ADMIN_PASS = 'admin-password-for-tests';
const DEMO_USER = 'demo';
const DEMO_PASS = 'demo-password-for-tests';
const realOrder = { id: 500, clientName: 'Pedido de la base', deliveryDate: '2026-01-01' };
const newOrder = {
  clientName: 'Ana', clientPhone: '0000000000', address: 'Calle 1', latitude: -38.7, longitude: -62.2,
  quantityMembrillo: 1, quantityBatata: 0, deliveryDate: '2026-01-01',
};

let server: Server;
let baseUrl: string;
let lastIp = 0;
// Cada prueba usa otra IP para no compartir el contador de los límites.
const nextIp = () => `10.0.0.${++lastIp}`;

const call = (method: string, path: string, options: { token?: string; body?: unknown; ip?: string } = {}) => (
  fetch(`${baseUrl}/api/orders${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': options.ip ?? nextIp(),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  })
);
const login = async (body: unknown) => {
  const response = await call('POST', '/login', { body });
  return { status: response.status, ...(await response.json() as { token?: string; role?: string }) };
};
const adminToken = async () => (await login({ password: ADMIN_PASS })).token!;
const demoToken = async () => (await login({ username: DEMO_USER, password: DEMO_PASS })).token!;

beforeAll(async () => {
  vi.stubEnv('ADMIN_PASS', ADMIN_PASS);
  vi.stubEnv('DEMO_USER', DEMO_USER);
  vi.stubEnv('DEMO_PASS', DEMO_PASS);
  vi.stubEnv('JWT_SECRET', 'test-secret-with-at-least-32-characters');
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});
beforeEach(() => {
  vi.clearAllMocks();
  db.findAll.mockResolvedValue([realOrder]);
  db.findByPk.mockResolvedValue({ update: vi.fn() });
  db.create.mockResolvedValue({ id: 1 });
  db.destroy.mockResolvedValue(1);
});

describe('login', () => {
  it('keeps the admin login without a username', async () => {
    expect(await login({ password: ADMIN_PASS })).toMatchObject({ status: 200, role: 'admin' });
  });

  it('gives the demo role to the demo credentials', async () => {
    expect(await login({ username: DEMO_USER, password: DEMO_PASS })).toMatchObject({ status: 200, role: 'demo' });
  });

  it('never mixes both sets of credentials', async () => {
    expect((await login({ password: DEMO_PASS })).status).toBe(401);
    expect((await login({ username: DEMO_USER, password: ADMIN_PASS })).status).toBe(401);
    expect((await login({ username: 'other', password: DEMO_PASS })).status).toBe(401);
  });

  it('disables the demo when it shares the admin password', async () => {
    vi.stubEnv('DEMO_PASS', ADMIN_PASS);
    expect((await login({ username: DEMO_USER, password: ADMIN_PASS })).status).toBe(401);
    vi.stubEnv('DEMO_PASS', DEMO_PASS);
  });

  it('disables the demo when its variables are missing', async () => {
    vi.stubEnv('DEMO_PASS', '');
    expect((await login({ username: DEMO_USER, password: '' })).status).toBe(401);
    vi.stubEnv('DEMO_PASS', DEMO_PASS);
  });

  it('blocks repeated failed attempts', async () => {
    const ip = nextIp();
    const statuses = [];
    for (let attempt = 0; attempt < 11; attempt++) {
      statuses.push((await call('POST', '/login', { ip, body: { password: 'wrong' } })).status);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('demo role', () => {
  it('does not turn an expired session into a public order', async () => {
    const token = jwt.sign({ role: 'demo' }, process.env.JWT_SECRET!, { expiresIn: -1 });
    expect((await call('POST', '', { token, body: newOrder })).status).toBe(401);
    expect(db.create).not.toHaveBeenCalled();
  });

  it('sees invented orders and never touches the database', async () => {
    const response = await call('GET', '', { token: await demoToken() });
    const orders = await response.json() as Array<{ clientPhone: string }>;
    expect(response.status).toBe(200);
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.every((order) => order.clientPhone === '0000000000')).toBe(true);
    expect(db.findAll).not.toHaveBeenCalled();
  });

  it('can optimize a route over the invented orders', async () => {
    const token = await demoToken();
    const [first] = await (await call('GET', '', { token })).json() as Array<{ deliveryDate: string }>;
    const response = await call('POST', '/optimize-route', {
      token,
      body: { deliveryDate: first!.deliveryDate, origin: { latitude: -38.7, longitude: -62.2, address: 'Origen' } },
    });
    expect(response.status).toBe(200);
    expect(db.findAll).not.toHaveBeenCalled();
  });

  it.each([
    ['create', 'POST', '', newOrder],
    ['fix a pin', 'PATCH', '/1/location', { latitude: -38.7, longitude: -62.2 }],
    ['delete', 'DELETE', '/1', undefined],
  ])('cannot %s', async (_name, method, path, body) => {
    const response = await call(method, path, { token: await demoToken(), body });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: 'DEMO_READ_ONLY' });
    expect(db.create).not.toHaveBeenCalled();
    expect(db.findByPk).not.toHaveBeenCalled();
    expect(db.destroy).not.toHaveBeenCalled();
  });
});

describe('admin and public access', () => {
  it('lets the admin read the database, fix pins and delete', async () => {
    const token = await adminToken();
    expect(await (await call('GET', '', { token })).json()).toEqual([realOrder]);
    expect((await call('PATCH', '/1/location', { token, body: { latitude: -38.7, longitude: -62.2 } })).status).toBe(200);
    expect((await call('DELETE', '/1', { token })).status).toBe(200);
  });

  it('limits public order creation per address', async () => {
    const ip = nextIp();
    const statuses = [];
    for (let order = 0; order < 11; order++) {
      statuses.push((await call('POST', '', { ip, body: newOrder })).status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(201));
    expect(statuses[10]).toBe(429);
    expect(db.create).toHaveBeenCalledTimes(10);
  });

  it('does not limit the admin when loading orders', async () => {
    const token = await adminToken();
    const ip = nextIp();
    for (let order = 0; order < 12; order++) {
      expect((await call('POST', '', { token, ip, body: newOrder })).status).toBe(201);
    }
  });
});
