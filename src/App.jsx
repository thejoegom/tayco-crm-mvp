import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth';
import Shell from './components/Shell';
import Login from './pages/Login';
import MiDia from './pages/MiDia';
import Leads from './pages/Leads';
import LeadDetail from './pages/LeadDetail';
import Pipeline from './pages/Pipeline';
import Conversaciones from './pages/Conversaciones';
import Biblioteca from './pages/Biblioteca';
import Dashboards from './pages/Dashboards';
import Campanas from './pages/Campanas';
import Desarrollos from './pages/Desarrollos';
import Automatizaciones from './pages/Automatizaciones';
import Equipo from './pages/Equipo';
import Integraciones from './pages/Integraciones';
import MiRendimiento from './pages/MiRendimiento';

function Splash() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(120% 90% at 0% 0%, #103940 0%, #08242C 55%, #05191F 100%)', color: '#fff' }}>
      <div style={{ textAlign: 'center', animation: 'pageIn .5s ease both' }}>
        <div style={{ width: 64, height: 64, borderRadius: 18, background: '#F4B860', color: '#07252B', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 900, boxShadow: '0 16px 40px -18px rgba(244,184,96,.6)' }}>T</div>
        <div style={{ marginTop: 16, fontWeight: 800, fontSize: 20, letterSpacing: '-.02em' }}>Tayco CRM</div>
        <div style={{ marginTop: 4, fontSize: 12.5, color: '#9BB9BC' }}>Preparando tu espacio de trabajo…</div>
        <div style={{ margin: '18px auto 0 auto', width: 120, height: 3, borderRadius: 99, background: 'rgba(255,255,255,.15)', overflow: 'hidden' }}><div style={{ width: '45%', height: '100%', background: '#F4B860', borderRadius: 99, animation: 'shimmer 1.2s ease infinite' }} /></div>
      </div>
    </div>
  );
}

function Guard({ roles, children }) {
  const { user } = useAuth();
  if (!roles.includes(user.role)) return <Navigate to={user.role === 'vendedor' ? '/mi-dia' : '/dashboards'} replace />;
  return children;
}

export default function App() {
  const { user, booting } = useAuth();
  if (booting) return <Splash />;
  if (!user) return <Login />;
  const isSeller = user.role === 'vendedor';
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Navigate to={isSeller ? '/mi-dia' : '/dashboards'} replace />} />
        <Route path="/mi-dia" element={<MiDia />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/leads/:id" element={<LeadDetail />} />
        <Route path="/pipeline" element={<Pipeline />} />
        <Route path="/conversaciones" element={<Conversaciones />} />
        <Route path="/biblioteca" element={<Biblioteca />} />
        <Route path="/mi-rendimiento" element={<Guard roles={['vendedor']}><MiRendimiento /></Guard>} />
        <Route path="/dashboards" element={<Guard roles={['admin', 'marketing', 'gerencia', 'direccion']}><Dashboards /></Guard>} />
        <Route path="/campanas" element={<Guard roles={['admin', 'marketing', 'gerencia']}><Campanas /></Guard>} />
        <Route path="/desarrollos" element={<Guard roles={['admin', 'marketing', 'gerencia', 'direccion']}><Desarrollos /></Guard>} />
        <Route path="/automatizaciones" element={<Guard roles={['admin', 'marketing', 'gerencia']}><Automatizaciones /></Guard>} />
        <Route path="/equipo" element={<Guard roles={['admin', 'gerencia', 'marketing']}><Equipo /></Guard>} />
        <Route path="/configuracion" element={<Guard roles={['admin']}><Integraciones /></Guard>} />
        <Route path="*" element={<Navigate to={isSeller ? '/mi-dia' : '/dashboards'} replace />} />
      </Routes>
    </Shell>
  );
}
