import React, { lazy, Suspense, useMemo } from 'react';
import { HashRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
import { createTheme, ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { DataProvider } from './context/DataContext';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { DeudoresProvider } from './context/DeudoresContext';
import { ViajesProvider } from './context/ViajesContext';
import { useTheme } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import UpdateNotification from './components/UpdateNotification';
import ModoViajeChecker from './components/ModoViajeChecker';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import AnimatedBackground from './components/AnimatedBackground';

const LoginPage           = lazy(() => import('./pages/LoginPage'));
const RegisterPage        = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage  = lazy(() => import('./pages/ForgotPasswordPage'));
const MainPage            = lazy(() => import('./pages/MainPage'));
const Preguntas          = lazy(() => import('./components/Preguntas'));
const ConfiguracionPage  = lazy(() => import('./pages/ConfiguracionPage'));
const DeudoresPage = lazy(() => import('./pages/DeudoresPage'));
const ViajesPage = lazy(() => import('./pages/ViajesPage'));
const ViajeDetallePage = lazy(() => import('./pages/ViajeDetallePage'));
const ReportePage = lazy(() => import('./pages/ReportePage'));

function AppFallback() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh'
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{
          width: 40, height: 40, borderRadius: '50%', margin: '0 auto 16px',
          border: '3px solid #E2E8F0', borderTopColor: '#1E7A3C',
          animation: 'spin 0.7s linear infinite'
        }} />
        <p style={{ color: '#64748B', fontFamily: 'Inter, system-ui, sans-serif', fontSize: 14 }}>Cargando...</p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function RealtimeSync() {
  useRealtimeSync();
  return null;
}

// Layout protegido único: auth + datos + realtime una sola vez.
// DeudoresProvider/ViajesProvider son interinos hasta migrarlos a TanStack.
function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <DataProvider>
        <RealtimeSync />
        <DeudoresProvider>
          <ViajesProvider>
            <Outlet />
          </ViajesProvider>
        </DeudoresProvider>
      </DataProvider>
    </ProtectedRoute>
  );
}

function App() {
  const { theme } = useTheme();

  const muiTheme = useMemo(() => createTheme({
    palette: {
      mode: theme,
      primary: { main: theme === 'dark' ? '#92FF5F' : '#1E7A3C' },
      background: {
        default: theme === 'dark' ? '#0F172A' : '#F1F5F9',
        paper:   theme === 'dark' ? '#1E293B' : '#FFFFFF',
      },
    },
  }), [theme]);

  return (
    <MuiThemeProvider theme={muiTheme}>
      <ToastProvider>
      <AnimatedBackground />
      <Router>
        <UpdateNotification />
        <ModoViajeChecker />
        <ErrorBoundary>
        <Suspense fallback={<AppFallback />}>
          <Routes>
            <Route path="/login"            element={<LoginPage />} />
            <Route path="/register"         element={<RegisterPage />} />
            <Route path="/forgot-password"  element={<ForgotPasswordPage />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/preguntas" element={<Preguntas />} />
              <Route path="/" element={<MainPage />} />
              <Route path="/reporte" element={<ReportePage />} />
              <Route path="/configuracion" element={<ConfiguracionPage />} />
              <Route path="/viajes/:id" element={<ViajeDetallePage />} />
              <Route path="/deudores" element={<DeudoresPage />} />
              <Route path="/viajes" element={<ViajesPage />} />
            </Route>
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </Router>
      </ToastProvider>
    </MuiThemeProvider>
  );
}

export default App;
