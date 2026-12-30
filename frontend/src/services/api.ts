import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('adminToken');
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  // Una sesión vencida vuelve al ingreso; el 401 del propio login es solo una clave mal escrita.
  if (error.response?.status === 401 && error.config?.url !== '/orders/login') {
    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('adminRole');
    if (window.location.pathname === '/admin') window.location.reload();
  }
  return Promise.reject(error);
});

export default api;                                        