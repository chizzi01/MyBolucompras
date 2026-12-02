import React, { useState, useMemo } from 'react';
import { LuCheck, LuEye, LuEyeOff, LuLock, LuMail, LuTriangleAlert, LuUser, LuX } from 'react-icons/lu';
import AuthPanel from '../components/AuthPanel';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BANCOS, MEDIOS_DE_PAGO, MONEDAS } from '../constants/catalogos';
import { tarjetasService, REDES } from '../services/tarjetasService';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import '../styles/auth.css';
import '../styles/configuracion.css';

const isoDia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const EyeIcon = ({ open }) => (open ? <LuEye /> : <LuEyeOff />);

function getPasswordStrength(password) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 6)  score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { level: 'weak',   label: 'Muy débil',  segments: 1 };
  if (score === 2) return { level: 'fair',   label: 'Débil',      segments: 2 };
  if (score === 3) return { level: 'good',   label: 'Aceptable',  segments: 3 };
  return             { level: 'strong', label: 'Segura',     segments: 4 };
}

function mapAuthError(message) {
  if (!message) return 'Ocurrió un error inesperado. Intentá de nuevo.';
  const msg = message.toLowerCase();
  if (msg.includes('already registered') || msg.includes('user already exists') || msg.includes('email address already used'))
    return 'Ya existe una cuenta con ese email. ¿Querés iniciar sesión?';
  if (msg.includes('password should be') || msg.includes('password is too short'))
    return 'La contraseña debe tener al menos 6 caracteres.';
  if (msg.includes('invalid email') || msg.includes('email address is invalid'))
    return 'El email ingresado no es válido.';
  if (msg.includes('network') || msg.includes('fetch'))
    return 'Sin conexión. Verificá tu internet e intentá de nuevo.';
  return 'No se pudo crear la cuenta. Intentá de nuevo.';
}

export default function RegisterPage() {
  const { theme } = useTheme();
  const { signUp, verifyEmail } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ nombre: '', email: '', password: '', confirm: '' });
  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');

  const [bancosSeleccionados, setBancosSeleccionados] = useState([]);
  const [mediosSeleccionados, setMediosSeleccionados] = useState([]);
  const [monedaPreferida, setMonedaPreferida] = useState('ARS');
  const [tarjeta, setTarjeta] = useState({ banco: '', red: 'visa', ultimos4: '', cierreDia: '', vencDias: '' });

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  const fieldErrors = useMemo(() => {
    const errs = {};
    if (touched.nombre && !form.nombre.trim()) errs.nombre = 'Ingresá tu nombre.';
    if (touched.email && !form.email) errs.email = 'Ingresá tu email.';
    if (touched.password && form.password && form.password.length < 6)
      errs.password = 'Mínimo 6 caracteres.';
    return errs;
  }, [form, touched]);

  const passwordsMatch = form.confirm.length > 0 && form.password === form.confirm;
  const passwordsMismatch = form.confirm.length > 0 && form.password !== form.confirm;

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleBlur = (e) => {
    setTouched(prev => ({ ...prev, [e.target.name]: true }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ nombre: true, email: true, password: true, confirm: true });

    if (!form.nombre || !form.email || !form.password || !form.confirm) {
      setError('Completá todos los campos antes de continuar.');
      return;
    }
    if (form.password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Las contraseñas no coinciden. Verificalas e intentá de nuevo.');
      return;
    }
    setLoading(true);
    try {
      await signUp(form.email, form.password, form.nombre);
      setStep(2);
    } catch (err) {
      if (err.message === 'USER_ALREADY_EXISTS') {
        setError('Ya existe una cuenta con ese email. ¿Querés iniciar sesión?');
      } else {
        setError(mapAuthError(err.message));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (otp.length < 8) {
      setOtpError('Ingresá el código de 8 dígitos.');
      return;
    }
    setLoading(true);
    try {
      await verifyEmail(form.email, otp);
      setStep(3);
    } catch {
      setOtpError('Código incorrecto o expirado. Revisá tu email e intentá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const toggleBanco = (banco) => {
    setBancosSeleccionados(prev =>
      prev.includes(banco) ? prev.filter(b => b !== banco) : [...prev, banco]
    );
  };

  const toggleMedio = (medio) => {
    setMediosSeleccionados(prev =>
      prev.includes(medio) ? prev.filter(m => m !== medio) : [...prev, medio]
    );
  };

  const handleSaveConfig = async () => {
    const dia = Number(tarjeta.cierreDia) || 25, venc = Number(tarjeta.vencDias) || 10;
    if (tarjeta.banco.trim() && /^\d{4}$/.test(tarjeta.ultimos4) && dia >= 1 && dia <= 31 && venc >= 1 && venc <= 25) {
      const c = cicloTarjeta({ cierreDia: dia, vencDias: venc }, new Date());
      const u = c.ultimoCierre;
      try {
        await tarjetasService.crear({
          banco: tarjeta.banco.trim(), red: tarjeta.red, ultimos4: tarjeta.ultimos4,
          cierre: isoDia(c.proximoCierre), vencimiento: isoDia(c.vencimiento),
          cierreAnterior: isoDia(u), vencimientoAnterior: isoDia(new Date(u.getFullYear(), u.getMonth(), u.getDate() + venc)),
        });
      } catch { /* no bloquea el alta; se puede crear luego en Tarjetas */ }
    }
    const pendingConfig = {
      bancosHabilitados: bancosSeleccionados,
      mediosHabilitados: mediosSeleccionados,
      monedaPreferida,
    };
    localStorage.setItem(`pendingConfig_${form.email}`, JSON.stringify(pendingConfig));
    navigate('/');
  };

  const handleSkip = () => {
    navigate('/');
  };

  if (step === 2) {
    return (
      <div className="auth-page">
        <AuthPanel />
        <div className="auth-card">
          <div className="auth-logo">
            <img src="./img/icon-bgremove.png" alt="Budget Buddy" className="auth-logo-img" />
            <h1 className="auth-logo-title">Budget Buddy</h1>
          </div>

          <div className="auth-success-icon" style={{ background: 'var(--color-primary-light)', color: 'var(--color-primary)' }}><LuMail size={28} /></div>
          <h2 className="auth-title">Verificá tu cuenta</h2>
          <p className="auth-subtitle">
            Ingresá el código de 8 dígitos que enviamos a <strong>{form.email}</strong>
          </p>

          <form onSubmit={handleVerify} className="auth-form" noValidate>
            <div className="auth-field">
              <label className="auth-label" htmlFor="verify-otp">Código de verificación</label>
              <div className="auth-input-wrapper">
                <input
                  id="verify-otp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={8}
                  value={otp}
                  onChange={e => { setOtp(e.target.value.replace(/\D/g, '')); setOtpError(''); }}
                  placeholder="12345678"
                  className={`auth-input${otpError ? ' input-error' : ''}`}
                  autoComplete="one-time-code"
                  disabled={loading}
                  style={{ textAlign: 'center', letterSpacing: '6px', fontSize: '20px', fontWeight: '700', paddingRight: '14px' }}
                />
              </div>
              {otpError && <span className="auth-field-error"><LuTriangleAlert className="ui-ic" size="1em" /> {otpError}</span>}
            </div>

            <button type="submit" className="auth-btn" disabled={loading || otp.length < 8}>
              {loading ? <span className="auth-btn-spinner" /> : 'Verificar código'}
            </button>
          </form>

          <p className="auth-footer-text">
            <button
              onClick={() => { setStep(1); setOtp(''); setOtpError(''); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              className="auth-link"
            >
              Volver al registro
            </button>
          </p>
        </div>
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="auth-page" style={{ alignItems: 'flex-start', paddingTop: 40 }}>
        <div className="auth-card" style={{ maxWidth: 580 }}>
          <div className="auth-logo">
            <img src={theme === 'light' ? "./img/icon-light.png" : "./img/icon-bgremove.png"} alt="Budget Buddy" className="auth-logo-img" />
            <h1 className="auth-logo-title">Budget Buddy</h1>
          </div>

          <div className="auth-success-icon"><LuCheck size={28} /></div>
          <h2 className="auth-title">¡Email verificado!</h2>
          <p className="auth-subtitle" style={{ marginBottom: 24 }}>
            Tu cuenta está activa. Configurá tus preferencias para personalizar la app.
          </p>

          <div className="setup-section">
            <div className="setup-section-title">Bancos que usás</div>
            <div className="config-chips">
              {BANCOS.map(banco => (
                <button
                  key={banco}
                  className={`config-chip${bancosSeleccionados.includes(banco) ? ' active' : ''}`}
                  onClick={() => toggleBanco(banco)}
                  type="button"
                >
                  {banco}
                </button>
              ))}
            </div>
          </div>

          <div className="setup-section">
            <div className="setup-section-title">Medios de pago</div>
            <div className="config-chips">
              {MEDIOS_DE_PAGO.map(medio => (
                <button
                  key={medio}
                  className={`config-chip${mediosSeleccionados.includes(medio) ? ' active' : ''}`}
                  onClick={() => toggleMedio(medio)}
                  type="button"
                >
                  {medio}
                </button>
              ))}
            </div>
          </div>

          <div className="setup-section">
            <div className="setup-section-title">Moneda preferida</div>
            <div className="config-chips">
              {MONEDAS.map(m => (
                <button
                  key={m.code}
                  className={`config-chip${monedaPreferida === m.code ? ' active' : ''}`}
                  onClick={() => setMonedaPreferida(m.code)}
                  type="button"
                >
                  {m.symbol} {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setup-section">
            <div className="setup-section-title">Tu primera tarjeta (opcional)</div>
            <div className="config-chips">
              {REDES.map(r => (
                <button key={r} type="button" className={`config-chip${tarjeta.red === r ? ' active' : ''}`}
                  onClick={() => setTarjeta(t => ({ ...t, red: r }))}>{r}</button>
              ))}
            </div>
            <div className="config-chips" style={{ marginTop: 10 }}>
              <label className="config-input"><input aria-label="Banco" placeholder="Banco" value={tarjeta.banco} onChange={e => setTarjeta(t => ({ ...t, banco: e.target.value }))} /></label>
              <label className="config-input"><input aria-label="Últimos 4 dígitos" placeholder="Últimos 4" inputMode="numeric" maxLength={4} value={tarjeta.ultimos4} onChange={e => setTarjeta(t => ({ ...t, ultimos4: e.target.value.replace(/\D/g, '') }))} /></label>
              <label className="config-input"><input aria-label="Día de cierre" placeholder="Cierre (día)" inputMode="numeric" maxLength={2} value={tarjeta.cierreDia} onChange={e => setTarjeta(t => ({ ...t, cierreDia: e.target.value.replace(/\D/g, '') }))} /></label>
              <label className="config-input"><input aria-label="Días hasta el vencimiento" placeholder="Vence (+días)" inputMode="numeric" maxLength={2} value={tarjeta.vencDias} onChange={e => setTarjeta(t => ({ ...t, vencDias: e.target.value.replace(/\D/g, '') }))} /></label>
            </div>
          </div>

          <button className="auth-btn" onClick={handleSaveConfig} style={{ marginTop: 24 }}>
            Guardar y continuar
          </button>
          <p className="auth-footer-text" style={{ marginTop: 12 }}>
            <button
              onClick={handleSkip}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              className="auth-link"
            >
              Saltar por ahora
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <AuthPanel />
      <div className="auth-card">
        <div className="auth-logo">
          <img src="./img/icon-bgremove.png" alt="Budget Buddy" className="auth-logo-img" />
          <h1 className="auth-logo-title">Budget Buddy</h1>
        </div>

        <h2 className="auth-title">Crear cuenta</h2>
        <p className="auth-subtitle">Registrate para empezar a gestionar tus gastos</p>

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="reg-nombre">Nombre</label>
            <div className="auth-input-wrapper">
              <LuUser className="auth-field-icon" size={18} aria-hidden="true" />
              <input
                id="reg-nombre"
                type="text"
                name="nombre"
                value={form.nombre}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="Tu nombre"
                className={`auth-input${fieldErrors.nombre ? ' input-error' : ''}`}
                autoComplete="name"
                disabled={loading}
              />
            </div>
            {fieldErrors.nombre && (
              <span className="auth-field-error"><LuTriangleAlert className="ui-ic" size="1em" /> {fieldErrors.nombre}</span>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="reg-email">Email</label>
            <div className="auth-input-wrapper">
              <LuMail className="auth-field-icon" size={18} aria-hidden="true" />
              <input
                id="reg-email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="tu@email.com"
                className={`auth-input${fieldErrors.email ? ' input-error' : ''}`}
                autoComplete="email"
                disabled={loading}
              />
            </div>
            {fieldErrors.email && (
              <span className="auth-field-error"><LuTriangleAlert className="ui-ic" size="1em" /> {fieldErrors.email}</span>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="reg-password">Contraseña</label>
            <div className="auth-input-wrapper">
              <LuLock className="auth-field-icon" size={18} aria-hidden="true" />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="Mínimo 6 caracteres"
                className={`auth-input${fieldErrors.password ? ' input-error' : ''}`}
                autoComplete="new-password"
                disabled={loading}
              />
              <button
                type="button"
                className="auth-toggle-password"
                onClick={() => setShowPassword(v => !v)}
                tabIndex={-1}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>
            {fieldErrors.password && (
              <span className="auth-field-error"><LuTriangleAlert className="ui-ic" size="1em" /> {fieldErrors.password}</span>
            )}
            {strength && !fieldErrors.password && (
              <div className="auth-strength">
                <div className="auth-strength-bar">
                  {[1, 2, 3, 4].map(i => (
                    <div
                      key={i}
                      className={`auth-strength-segment${i <= strength.segments ? ` filled ${strength.level}` : ''}`}
                    />
                  ))}
                </div>
                <span className={`auth-strength-label ${strength.level}`}>{strength.label}</span>
              </div>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="reg-confirm">Confirmar contraseña</label>
            <div className="auth-input-wrapper">
              <LuLock className="auth-field-icon" size={18} aria-hidden="true" />
              <input
                id="reg-confirm"
                type={showConfirm ? 'text' : 'password'}
                name="confirm"
                value={form.confirm}
                onChange={handleChange}
                placeholder="Repetí la contraseña"
                className={`auth-input${passwordsMismatch ? ' input-error' : passwordsMatch ? ' input-success' : ''}`}
                autoComplete="new-password"
                disabled={loading}
              />
              <button
                type="button"
                className="auth-toggle-password"
                onClick={() => setShowConfirm(v => !v)}
                tabIndex={-1}
                aria-label={showConfirm ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                <EyeIcon open={showConfirm} />
              </button>
            </div>
            {passwordsMatch && (
              <span className="auth-password-match match"><LuCheck className="ui-ic" size="1.1em" /> Las contraseñas coinciden</span>
            )}
            {passwordsMismatch && (
              <span className="auth-password-match no-match"><LuX className="ui-ic" size="1.1em" /> Las contraseñas no coinciden</span>
            )}
          </div>

          {error && (
            <p className="auth-error" role="alert">
              <span className="auth-error-icon"><LuTriangleAlert size={16} /></span>
              {error}
              {error.includes('¿Querés iniciar sesión?') && (
                <> <Link to="/login" className="auth-link" style={{ display: 'inline', fontSize: 'inherit' }}>Iniciá sesión</Link></>
              )}
            </p>
          )}

          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? <span className="auth-btn-spinner" /> : 'Crear cuenta'}
          </button>
        </form>

        <p className="auth-footer-text">
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" className="auth-link">Iniciá sesión</Link>
        </p>
      </div>
    </div>
  );
}
