import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import './index.css';
import App from './App.jsx';
import './styles/motion.css';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CalculatorProvider } from './components/Calculator';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient, persister } from './lib/queryClient';
import { version } from '../package.json';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{ persister, maxAge: 24 * 60 * 60_000, buster: version }}
          onSuccess={() => { queryClient.invalidateQueries(); }}
        >
          <CalculatorProvider>
            <App />
          </CalculatorProvider>
        </PersistQueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
);
