import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { isDemoMode, DEMO_CREDENTIALS, DEMO_USER } from '../lib/demoMode';
import { clearPersistedCache } from '../lib/queryClient';

const AuthContext = createContext(null);

const clearDataCache = () => {
  try { Object.keys(localStorage).filter(k => k.startsWith('bb_cache_v1_')).forEach(k => localStorage.removeItem(k)); } catch { /* sin storage */ }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const demo = isDemoMode();

  useEffect(() => {
    if (demo) {
      // En demo mode, revisar si hay sesión demo guardada
      const savedDemo = sessionStorage.getItem('demo_session');
      if (savedDemo) {
        setUser(DEMO_USER);
        setSession({ user: DEMO_USER });
      }
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) { clearDataCache(); clearPersistedCache(); }
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { clearDataCache(); clearPersistedCache(); }
      setSession(session);
      setUser(prev => {
        const next = session?.user ?? null;
        // Si es el mismo usuario (token refresh), mantener la misma referencia
        if (prev?.id === next?.id) return prev;
        // Cambio de cuenta sin pasar por SIGNED_OUT: no filtrar caché del usuario anterior
        if (prev && next) { clearDataCache(); clearPersistedCache(); }
        return next;
      });
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email, password) => {
    if (demo) {
      if (email === DEMO_CREDENTIALS.email && password === DEMO_CREDENTIALS.password) {
        sessionStorage.setItem('demo_session', '1');
        setUser(DEMO_USER);
        setSession({ user: DEMO_USER });
        return;
      }
      throw new Error('Credenciales incorrectas. Usá las del modo demo.');
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.includes('Email not confirmed') || error.message.toLowerCase().includes('not confirmed')) {
        throw new Error('VERIFY_REQUIRED');
      }
      throw error;
    }
  };

  const signUp = async (email, password, nombre) => {
    if (demo) throw new Error('El registro no está disponible en modo demo.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { nombre } },
    });
    if (error) throw error;
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error('USER_ALREADY_EXISTS');
    }
  };

  const verifyEmail = async (email, token) => {
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
    if (error) throw error;
  };

  const signOut = async () => {
    clearDataCache();
    clearPersistedCache();
    if (demo) {
      sessionStorage.removeItem('demo_session');
      setUser(null);
      setSession(null);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  // Las funciones se recrean por render pero solo cierran sobre `demo` (constante),
  // así que memoizar por estado es seguro.
  /* eslint-disable react-hooks/exhaustive-deps */
  const value = useMemo(
    () => ({ user, session, loading, signIn, signUp, signOut, verifyEmail, demo }),
    [user, session, loading, demo],
  );
  /* eslint-enable react-hooks/exhaustive-deps */

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
