// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('../services/api', () => ({ default: api }));
vi.mock('react-leaflet', () => ({}));
vi.mock('../components/LocationPicker', () => ({ default: () => null }));
vi.mock('../components/AddressAutocomplete', () => ({
  default: ({ id, onSelect }: { id: string; onSelect: (location: { latitude: number; longitude: number }) => void }) => (
    <button type="button" onClick={() => onSelect({ latitude: -38.7, longitude: -62.2 })}>{`pick ${id}`}</button>
  ),
}));

const order = {
  id: 1, clientName: 'Cliente Inventado', clientPhone: '0000000000', address: 'Calle 1',
  latitude: -38.7, longitude: -62.2, quantityMembrillo: 1, quantityBatata: 0, deliveryDate: '2026-01-01',
};
const forbidden = new AxiosError('Forbidden', undefined, undefined, undefined, {
  status: 403, data: { code: 'DEMO_READ_ONLY' },
} as AxiosResponse);
const blocked = 'Modo demo: no tenés permisos para hacer esto';

const openPanel = async (role: 'admin' | 'demo') => {
  sessionStorage.setItem('adminToken', 'token');
  sessionStorage.setItem('adminRole', role);
  window.history.pushState({}, '', '/admin');
  render(<App />);
  await screen.findByText('Cliente Inventado');
};
const fillForm = () => {
  const [name, phone] = screen.getAllByRole('textbox');
  fireEvent.change(name!, { target: { value: 'Ana' } });
  fireEvent.change(phone!, { target: { value: '123' } });
  fireEvent.click(screen.getByText('pick admin-delivery-address'));
  fireEvent.change(screen.getAllByRole('spinbutton')[0]!, { target: { value: '1' } });
  fireEvent.click(screen.getByText('Guardar Pedido'));
};

beforeEach(() => api.get.mockResolvedValue({ data: [order] }));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe('demo mode', () => {
  beforeEach(() => {
    api.post.mockRejectedValue(forbidden);
    api.patch.mockRejectedValue(forbidden);
    api.delete.mockRejectedValue(forbidden);
  });

  it('shows the read-only banner and the same buttons as the admin, enabled', async () => {
    await openPanel('demo');
    expect(screen.getByText('Modo demo: solo lectura')).toBeTruthy();
    for (const name of ['Guardar Pedido', 'Corregir pin', 'Borrar']) {
      expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(false);
    }
  });

  it('explains the rejection when deleting', async () => {
    await openPanel('demo');
    fireEvent.click(screen.getByRole('button', { name: 'Borrar' }));
    expect(await screen.findByText(blocked)).toBeTruthy();
    expect(api.delete).toHaveBeenCalledWith('/orders/1');
  });

  it('explains the rejection when saving a pin', async () => {
    await openPanel('demo');
    fireEvent.click(screen.getByRole('button', { name: 'Corregir pin' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ubicación' }));
    expect(await screen.findByText(blocked)).toBeTruthy();
  });

  it('explains the rejection when saving an order', async () => {
    await openPanel('demo');
    fillForm();
    expect(await screen.findByText(blocked)).toBeTruthy();
  });
});

describe('admin', () => {
  it('works as before, without banner or notices', async () => {
    api.delete.mockResolvedValue({});
    await openPanel('admin');
    fireEvent.click(screen.getByRole('button', { name: 'Borrar' }));
    await vi.waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Modo demo: solo lectura')).toBeNull();
    expect(screen.queryByText(blocked)).toBeNull();
  });
});
