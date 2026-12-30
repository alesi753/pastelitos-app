import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AdminDashboard from './pages/AdminDashboard';
import AdminLogin from './pages/AdminLogin';
import ClientOrderView from './pages/ClientOrderView';

interface AppNavigationProps {
  adminToken: string | null;
  onLogout: () => void;
}

function AppNavigation({ adminToken, onLogout }: AppNavigationProps) {
  const { pathname } = useLocation();

  return (
    <nav className="app-navigation" aria-label="Navegación principal">
      <span className="app-brand"><span aria-hidden="true">✳</span> GLENBOCKY</span>
      {adminToken && pathname === '/admin' && (
        <button type="button" className="app-logout-button" onClick={onLogout}>
          Cerrar sesión
        </button>
      )}
    </nav>
  );
}

function App() {
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem('adminToken'));

  const [role, setRole] = useState(() => sessionStorage.getItem('adminRole'));

  const handleLogin = (token: string, newRole: string) => {
    sessionStorage.setItem('adminToken', token);
    sessionStorage.setItem('adminRole', newRole);
    setRole(newRole);
    setAdminToken(token);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('adminRole');
    setRole(null);
    setAdminToken(null);
  };

  return (
    <BrowserRouter>
      <AppNavigation adminToken={adminToken} onLogout={handleLogout} />
      {adminToken && role === 'demo' && <div className="demo-banner">Modo demo: solo lectura</div>}

      <Routes>
        <Route path="/" element={<ClientOrderView />} />
        <Route
          path="/admin"
          element={adminToken ? <AdminDashboard /> : <AdminLogin onLogin={handleLogin} />}
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
