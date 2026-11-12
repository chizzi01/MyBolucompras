import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { supabase } from '../lib/supabase';
import { pushNotificationService } from '../services/pushNotificationService';
import { limpiarCache } from '../lib/queryClient';

const BIOMETRIC_KEY = 'biometric_enabled';

const AuthContext = createContext(null);

// Decide si mostrar el onboarding. Ante cualquier duda (error de red, sesión
// todavía no aplicada) devuelve false: mostrarlo a un usuario existente hace
// que sus guardados pisen la configuración real.
async function necesitaOnboarding(userId) {
  const { data, error } = await supabase
    .from('configuracion_usuario')
    .select('onboarding_completed, fondos, etiquetas, cierre, vencimiento, moneda_preferida')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    console.warn('[Onboarding] No se pudo verificar la configuración:', error.message);
    return false;
  }
  if (!data) return true;
  const yaTieneDatos = data.onboarding_completed ||
    Number(data.fondos) > 0 ||
    (Array.isArray(data.etiquetas) && data.etiquetas.length > 0) ||
    data.cierre ||
    data.vencimiento ||
    (data.moneda_preferida && data.moneda_preferida !== 'ARS');
  return !yaTieneDatos;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [appLocked, setAppLocked] = useState(false);
  const inicializado = useRef(null);

  const [onboardingNeeded, setOnboardingNeeded] = useState(false);

  useEffect(() => {
    LocalAuthentication.hasHardwareAsync().then(has => {
      if (!has) return;
      LocalAuthentication.isEnrolledAsync().then(enrolled => {
        setBiometricAvailable(enrolled);
      });
    });

    const init = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        // M8: clave por usuario; cae a la global previa solo si no hay una propia.
        const bioStored = session?.user
          ? (await AsyncStorage.getItem(`${BIOMETRIC_KEY}:${session.user.id}`))
            ?? (await AsyncStorage.getItem(BIOMETRIC_KEY))
          : null;
        if (session?.user) inicializado.current = session.user.id;

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          if (await necesitaOnboarding(session.user.id)) {
            setOnboardingNeeded(true);
          }

          // Registro de token push (fire-and-forget)
          pushNotificationService.registerAndSaveToken().catch(e =>
            console.warn('[Push] Token registration failed:', e?.message)
          );
        }

        const bioOn = bioStored === 'true';
        setBiometricEnabledState(bioOn);
        if (session?.user && bioOn) {
          setAppLocked(true);
        }
      } catch (error) {
        console.error('Failed to initialize authentication', error);
      } finally {
        setLoading(false);
      }
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(prev => {
        const next = session?.user ?? null;
        if (next && prev?.id !== next.id && inicializado.current !== next.id) {
          inicializado.current = next.id; // M10: init() ya procesó este usuario
          // Diferido: llamar a supabase dentro del callback de onAuthStateChange
          // puede correr antes de que la sesión nueva quede aplicada.
          setTimeout(() => {
            necesitaOnboarding(next.id)
              .then(needed => { if (needed) setOnboardingNeeded(true); })
              .catch(e => console.warn('[Onboarding] Check falló:', e?.message));
          }, 0);

          // Registro de token push para nuevo login (fire-and-forget)
          pushNotificationService.registerAndSaveToken().catch(e =>
            console.warn('[Push] Token registration failed:', e?.message)
          );
        }
        return prev?.id === next?.id ? prev : next;
      });
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.includes('Email not confirmed')) {
        throw new Error('VERIFY_REQUIRED');
      }
      throw error;
    }
  };

  const signUp = async (email, password, nombre) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { 
        data: { nombre },
        emailRedirectTo: null // We want OTP, not magic link redirection necessarily
      },
    });
    
    if (error) throw error;
    
    // If user is returned but identities is empty, it means user already exists (if Supabase is configured this way)
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error('USER_ALREADY_EXISTS');
    }
  };

  const verifyEmail = async (email, token) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'signup',
    });
    if (error) throw error;
    if (data?.user) {
      const { error: perfilError } = await supabase.from('profiles').upsert({
        id: data.user.id,
        email: data.user.email,
        nombre: data.user.user_metadata?.nombre ?? '',
      }, { onConflict: 'id' });
      if (perfilError) throw perfilError;
    }
  };

  const resendCode = async (email) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    });
    if (error) throw error;
  };

  const completeOnboarding = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase
      .from('configuracion_usuario')
      .upsert({ user_id: user.id, onboarding_completed: true }, { onConflict: 'user_id' });
    if (error) throw error; // M9: no avanzar si no se guardó
    setOnboardingNeeded(false);
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    inicializado.current = null;
    await limpiarCache().catch(e => console.warn('[Auth] limpiarCache falló:', e?.message));
    setAppLocked(false);
    setOnboardingNeeded(false);
  };

  const enableBiometric = async (val) => {
    await AsyncStorage.setItem(`${BIOMETRIC_KEY}:${user?.id}`, val ? 'true' : 'false');
    await AsyncStorage.removeItem(BIOMETRIC_KEY);
    setBiometricEnabledState(val);
  };

  const unlockApp = () => setAppLocked(false);

  const authenticateWithBiometrics = () =>
    LocalAuthentication.authenticateAsync({
      promptMessage: 'Verificá tu identidad',
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false,
    });

  return (
    <AuthContext.Provider value={{
      user, session, loading,
      signIn, signUp, signOut, verifyEmail, resendCode,
      onboardingNeeded, completeOnboarding,
      biometricEnabled, biometricAvailable, enableBiometric,
      appLocked, unlockApp, authenticateWithBiometrics,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
