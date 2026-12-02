import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LuCreditCard, LuPencil, LuPlus, LuTrash2, LuTriangleAlert, LuX } from 'react-icons/lu';
import Header from '../components/Navbar';
import Skeleton, { BUSY } from '../components/Skeleton';
import TarjetaCarrusel, { COLORES, colorDe, enDias, fechaCorta } from '../components/TarjetaCarrusel';
import CierreModal from '../components/CierreModal';
import { calcVencimiento, calcCierreAnterior } from '../utils/cierre';
import CierreEditor, { CicloResumen } from '../components/CierreEditor';
import { useQueryClient } from '@tanstack/react-query';
import { useTarjetas } from '../hooks/useTarjetas';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { BANCOS } from '../constants/catalogos';
import { useToast } from '../components/Toast';
import { qk } from '../lib/queryKeys';
import { tarjetasService } from '../services/tarjetasService';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import '../styles/tarjetas.css';

const REDES = [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'Amex']];

function AltaModal({ onClose, onAdd, inicial, onDelete }) {
  const { mydata } = useData();
  const bancos = (mydata?.bancosHabilitados?.length ? mydata.bancosHabilitados : BANCOS).filter((b) => b !== 'Ninguno');
  const [f, setF] = useState(inicial ? { banco: inicial.banco, red: inicial.red, ultimos4: inicial.ultimos4, alias: inicial.alias || '', color: inicial.color || 'lima' } : { banco: '', red: 'visa', ultimos4: '', alias: '', color: 'lima' });
  const [confirmar, setConfirmar] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valido = f.banco.trim() && /^\d{4}$/.test(f.ultimos4);
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  const enviar = (e) => {
    e.preventDefault();
    if (valido) onAdd({ ...f, banco: f.banco.trim(), alias: f.alias.trim() || `${f.banco.trim()} ${f.red.toUpperCase()}` });
  };
  return (
    <div className="tj-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="tj-modal" role="dialog" aria-modal="true" aria-labelledby="tj-alta-t" onSubmit={enviar}>
        <div className="tj-modal-head">
          <h2 id="tj-alta-t">{inicial ? 'Editar tarjeta' : 'Agregar tarjeta'}</h2>
          <button type="button" className="tj-x" onClick={onClose} aria-label="Cerrar"><LuX size={18} aria-hidden="true" /></button>
        </div>
        <div className="tj-f"><span>Banco</span>
          <div className="tj-chips" role="radiogroup" aria-label="Banco">
            {bancos.map((b) => (
              <button key={b} type="button" role="radio" aria-checked={f.banco === b} className="tj-chip"
                onClick={() => setF({ ...f, banco: b })}>{b}</button>
            ))}
          </div>
        </div>
        <div className="tj-f"><span>Red</span>
          <div className="tj-seg" role="radiogroup" aria-label="Red">
            {REDES.map(([v, t]) => (
              <button key={v} type="button" role="radio" aria-checked={f.red === v}
                onClick={() => setF({ ...f, red: v })}>{t}</button>
            ))}
          </div>
        </div>
        <label className="tj-f"><span>Últimos 4 dígitos</span>
          <input inputMode="numeric" value={f.ultimos4} maxLength={4} onChange={(e) => setF({ ...f, ultimos4: e.target.value.replace(/\D/g, '') })} />
        </label>
        <label className="tj-f"><span>Alias (opcional)</span><input value={f.alias} onChange={set('alias')} maxLength={30} /></label>
        <div className="tj-f"><span>Color</span>
          <div className="tj-colors" role="group" aria-label="Color">
            {Object.keys(COLORES).map((k) => (
              <button key={k} type="button" className="tj-sw" aria-label={k} aria-pressed={f.color === k}
                style={{ background: COLORES[k].bg }} onClick={() => setF({ ...f, color: k })} />
            ))}
          </div>
        </div>
        <button type="submit" className="tj-primary" disabled={!valido}>{inicial ? 'Guardar cambios' : 'Agregar tarjeta'}</button>
        {inicial && (confirmar ? (
          <div className="tj-confirm" role="alert">
            <span>Los gastos de esta tarjeta quedan sin tarjeta.</span>
            <button type="button" className="tj-danger" onClick={onDelete}>Sí, eliminar</button>
            <button type="button" className="tj-ghost" onClick={() => setConfirmar(false)}>Cancelar</button>
          </div>
        ) : (
          <button type="button" className="tj-danger-link" onClick={() => setConfirmar(true)}><LuTrash2 size={16} aria-hidden="true" /> Eliminar tarjeta</button>
        ))}
      </form>
    </div>
  );
}

function Cargando() {
  return (
    <div {...BUSY}>
      <div className="tj-grid">
        <div className="tj-panel">
          <Skeleton h={226} r={24} style={{ maxWidth: 360, margin: '0 auto' }} />
          <div className="cie-stats">{[0, 1, 2].map((i) => <Skeleton key={i} h={86} r={16} />)}</div>
          <Skeleton h={60} r={12} />
        </div>
        <div className="tj-panel"><Skeleton h={30} w="50%" /><Skeleton h={230} r={12} /><Skeleton h={44} r={999} /><Skeleton h={52} r={999} /></div>
      </div>
      <div className="tj-panel" style={{ marginTop: 18 }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={40} />)}</div>
    </div>
  );
}

export default function TarjetasPage() {
  // error/refetch: los expone el hook real cuando exista; el mock no falla.
  const { tarjetas, actualizar, actualizarFechas, loading, error, refetch } = useTarjetas();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [params] = useSearchParams();
  const pedida = params.get('tarjeta');
  const [sel, setSel] = useState(0);
  // Preselección por ?tarjeta=<id> (una vez que cargan las tarjetas).
  useEffect(() => {
    const i = pedida ? tarjetas.findIndex((x) => x.id === pedida) : -1;
    if (i >= 0) setSel(i);
  }, [pedida, tarjetas.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [drafts, setDrafts] = useState({});
  const [alta, setAlta] = useState(false);
  const [editando, setEditando] = useState(false);
  const [general, setGeneral] = useState(false);
  const { mydata: datos, actualizarCierre } = useData();
  const guardarGeneral = async (fecha) => {
    try {
      const venc = calcVencimiento(fecha);
      await actualizarCierre(fecha, venc, calcCierreAnterior(fecha), datos.vencimiento || venc);
      setGeneral(false);
      toast?.('Cierre general actualizado', 'success');
    } catch {
      toast?.('No se pudo actualizar el cierre general', 'error');
    }
  };

  const idx = Math.min(sel, Math.max(0, tarjetas.length - 1));
  const t = tarjetas[idx];
  const same = (a, b) => a.cierreDia === b.cierreDia && a.vencDias === b.vencDias;
  const valorDe = (x) => drafts[x.id] || x;
  const sucias = useMemo(() => new Set(tarjetas.filter((x) => drafts[x.id] && !same(drafts[x.id], x)).map((x) => x.id)), [tarjetas, drafts]);
  const limpiar = (ids) => setDrafts((d) => { const n = { ...d }; ids.forEach((i) => delete n[i]); return n; });

  const guardar = async (v) => { await actualizar(t.id, v); limpiar([t.id]); };
  const copiar = async (v) => {
    // actualizar() de todas con el valor del borrador (copiarATodas leería el valor ya guardado, no el borrador).
    await Promise.all(tarjetas.map((x) => actualizar(x.id, v)));
    limpiar(tarjetas.map((x) => x.id));
  };

  const addCard = async (datos) => {
    try {
      // Cierre/vencimiento iniciales: día 25, vence a 10 días.
      const c = cicloTarjeta({ cierreDia: 25, vencDias: 10 }, new Date());
      const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const u = c.ultimoCierre;
      await tarjetasService.crear({
        ...datos, orden: tarjetas.length,
        cierre: iso(c.proximoCierre), vencimiento: iso(c.vencimiento),
        cierreAnterior: iso(u), vencimientoAnterior: iso(new Date(u.getFullYear(), u.getMonth(), u.getDate() + 10)),
      });
      await queryClient.invalidateQueries({ queryKey: qk.tarjetas(user?.id) });
      setAlta(false);
      setSel(tarjetas.length);
    } catch {
      toast?.('No se pudo agregar la tarjeta', 'error');
    }
  };

  const editCard = async (datos) => {
    try {
      await tarjetasService.actualizar(t.id, datos);
      await queryClient.invalidateQueries({ queryKey: qk.tarjetas(user?.id) });
      setEditando(false);
    } catch {
      toast?.('No se pudo guardar la tarjeta', 'error');
    }
  };
  const delCard = async () => {
    try {
      await tarjetasService.borrar(t.id);
      await queryClient.invalidateQueries({ queryKey: qk.tarjetas(user?.id) });
      setEditando(false);
      setSel(0);
    } catch {
      toast?.('No se pudo eliminar la tarjeta', 'error');
    }
  };

  const encabezado = (
    <div className="tj-head">
      <div>
        <h1 className="tj-title">Tarjetas y cierres</h1>
        <p className="tj-sub">Cada tarjeta tiene su propio cierre y vencimiento. Tus cuotas se calculan con ellos.</p>
      </div>
      <button type="button" className="tj-pill" onClick={() => setAlta(true)}><LuPlus size={18} aria-hidden="true" /> Agregar tarjeta</button>
    </div>
  );

  let cuerpo;
  if (loading) cuerpo = <Cargando />;
  else if (error) {
    cuerpo = (
      <div className="tj-state" role="alert">
        <LuTriangleAlert size={40} aria-hidden="true" />
        <h2>No pudimos cargar tus tarjetas</h2>
        <button type="button" className="tj-primary" onClick={refetch}>Reintentar</button>
      </div>
    );
  } else if (!t) {
    cuerpo = (
      <div className="tj-state">
        <LuCreditCard size={48} aria-hidden="true" />
        <h2>Todavía no cargaste tarjetas</h2>
        <p>Cada tarjeta tiene su cierre y vencimiento para calcular tus cuotas.</p>
        <button type="button" className="tj-primary" onClick={() => setAlta(true)}>Agregar tu primera tarjeta</button>
      </div>
    );
  } else {
    const v = valorDe(t);
    const otrasDistintas = tarjetas.some((x) => x.id !== t.id && !same(valorDe(x), v));
    cuerpo = (
      <>
        <section className="tj-grid">
          <div className="tj-panel tj-left">
            <div className="tj-panel-h"><b>{tarjetas.length > 1 ? 'Elegí la tarjeta' : 'Tu tarjeta'}</b><span>{t.banco} · •••• {t.ultimos4}</span>
              <button type="button" className="tj-edit" onClick={() => setEditando(true)} aria-label={`Editar ${t.banco} terminada en ${t.ultimos4}`}><LuPencil size={15} aria-hidden="true" /> Editar</button></div>
            <TarjetaCarrusel tarjetas={tarjetas} sel={idx} onSelect={setSel} valores={drafts} sucias={sucias} />
            <CicloResumen value={v} />
          </div>
          <div className="tj-panel">
            <CierreEditor tarjeta={t} value={v} dirty={sucias.has(t.id)}
              onChange={(nv) => setDrafts({ ...drafts, [t.id]: nv })} onReset={() => limpiar([t.id])}
              onSave={guardar} onSaveFechas={(f) => actualizarFechas(t.id, f).then(() => limpiar([t.id]))} onCopyAll={copiar} otrasDistintas={otrasDistintas} />
          </div>
        </section>

        <section className="tj-panel tj-table" aria-label="Todas tus tarjetas">
          <div className="tj-table-h"><b>Todas tus tarjetas</b><span>Tocá una fila para editarla</span></div>
          <div className="tj-tr tj-th"><span>Tarjeta</span><span>Próximo cierre</span><span>Vencimiento</span><span>Cierra en</span><span>Estado</span></div>
          {tarjetas.map((x, i) => {
            const c = cicloTarjeta(valorDe(x), new Date());
            const sucia = sucias.has(x.id);
            return (
              <div key={x.id} className={`tj-tr tj-row${i === idx ? ' on' : ''}`} role="button" tabIndex={0} aria-current={i === idx ? 'true' : undefined}
                aria-label={`${x.banco} terminada en ${x.ultimos4}`} onClick={() => setSel(i)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(i); } }}>
                <span className="tj-name"><i style={{ background: colorDe(x).acc }} aria-hidden="true" />{x.banco}<em>•••• {x.ultimos4}</em></span>
                <span>{fechaCorta(c.proximoCierre)}</span>
                <span>{fechaCorta(c.vencimiento)}</span>
                <span className="tj-mut">{enDias(c.diasAlCierre)}</span>
                <span><b className={`tj-badge${sucia ? ' warn' : ''}`}>{sucia ? 'Sin guardar' : 'Guardado'}</b></span>
              </div>
            );
          })}
        </section>
      </>
    );
  }

  return (
    <div>
      <Header totalGastado={{}} />
      <div className="main-content">
        <div className="tj-page">
          {encabezado}
          {cuerpo}
          <p className="tj-sub">
            Los gastos sin tarjeta usan el cierre general.{' '}
            <button type="button" className="tj-link" onClick={() => setGeneral(true)}>¿Querés seguir usando el cierre general?</button>
          </p>
        </div>
      </div>
      {general && <CierreModal cierre={datos.cierre} onSave={guardarGeneral} onClose={() => setGeneral(false)} />}
      {alta && <AltaModal onClose={() => setAlta(false)} onAdd={addCard} />}
      {editando && t && <AltaModal key={t.id} inicial={t} onClose={() => setEditando(false)} onAdd={editCard} onDelete={delCard} />}
    </div>
  );
}
