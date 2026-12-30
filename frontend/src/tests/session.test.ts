// @vitest-environment jsdom
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import api from '../services/api';

const reject = (status: number) => async (config: InternalAxiosRequestConfig) => {
  throw new AxiosError('error', undefined, config, undefined, { status } as AxiosResponse);
};

describe('expired session', () => {
  beforeEach(() => sessionStorage.setItem('adminToken', 'expired'));

  it('is closed when the API answers 401', async () => {
    api.defaults.adapter = reject(401);
    await expect(api.post('/orders', {})).rejects.toThrow();
    expect(sessionStorage.getItem('adminToken')).toBeNull();
  });

  it('is kept after a 403 from demo mode', async () => {
    api.defaults.adapter = reject(403);
    await expect(api.delete('/orders/1')).rejects.toThrow();
    expect(sessionStorage.getItem('adminToken')).toBe('expired');
  });
});
