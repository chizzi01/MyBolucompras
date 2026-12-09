import React, { lazy, Suspense, useMemo, useState } from 'react';
import { HashRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
import { createTheme, ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { DataProvider } from './context/DataContext';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { useTheme } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import UpdateNotification from './components/UpdateNotification';
import ModoViajeChecker from './components/ModoViajeChecker';
import VencimientoNotifier from './components/VencimientoNotifier';
import VencimientoRecordatorio from './components/VencimientoRecordatorio';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import AnimatedBackground from './components/AnimatedBackground';
import AnimatedSplash from './components/AnimatedSplash';
import { useAuth } from './context/AuthContext';

const LoginPage           = lazy(() => import('./pages/LoginPage'));
const RegisterPage        = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage  = lazy(() => import('./pages/ForgotPasswordPage'));
const MainPage            = lazy(() => import('./pages/MainPage'));
const Preguntas          = lazy(() => import('./components/Preguntas'));
const ConfiguracionPage  = lazy(() => import('./pages/ConfiguracionPage'));
const DeudoresPage = lazy(() => import('./pages/DeudoresPage'));
const TarjetasPage = lazy(() => import('./pages/TarjetasPage'));
const ViajesPage = lazy(() => import('./pages/ViajesPage'));
const ViajeDetallePage = lazy(() => import('./pages/ViajeDetallePage'));
const ReportePage = lazy(() => import('./pages/ReportePage'));

function AppFallback() {
  return <AnimatedSplash still />;
}

function RealtimeSync() {
  useRealtimeSync();
  return null;
}

// Layout protegido único: auth + datos + realtime una sola vez.
function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <DataProvider>
        <RealtimeSync />
        <ModoViajeChecker />
        <VencimientoNotifier />
        <VencimientoRecordatorio />
        <Outlet />
      </DataProvider>
    </ProtectedRoute>
  );
}

function App() {
  const { theme } = useTheme();
  const { loading: authLoading } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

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
      {!splashDone && <AnimatedSplash leave={!authLoading} onDone={() => setSplashDone(true)} />}
      <Router>
        <UpdateNotification />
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
              <Route path="/tarjetas" element={<TarjetasPage />} />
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
