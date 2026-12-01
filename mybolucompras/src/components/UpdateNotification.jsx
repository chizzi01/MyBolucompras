// src/components/UpdateNotification.jsx
// Toast de actualización: progreso de descarga en vivo y botón para reiniciar e instalar.
import { useEffect, useState } from 'react';
import { LuDownload, LuRefreshCw, LuX, LuCircleAlert } from 'react-icons/lu';
import '../styles/update-toast.css';

const fmtMB = (b) => `${(b / 1048576).toFixed(1)} MB`;

export default function UpdateNotification() {
  const [state, setState] = useState('idle'); // idle | available | downloading | ready | error
  const [progress, setProgress] = useState(null);
  const [info, setInfo] = useState(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const updater = window.electron?.updater;
    if (!updater) return undefined;

    updater.onUpdateAvailable((i) => { setState('available'); setInfo(i); setHidden(false); });
    updater.onDownloadProgress((p) => { setState('downloading'); setProgress(p); });
    updater.onUpdateDownloaded((i) => { setState('ready'); setInfo(i); setHidden(false); });
    updater.onUpdateError(() => setState((s) => (s === 'idle' ? s : 'error')));
    updater.sync?.();

    return () => {
      ['update_available', 'update_progress', 'update_downloaded', 'update_error']
        .forEach((c) => updater.removeAllListeners(c));
    };
  }, []);

  if (state === 'idle' || hidden) return null;

  const pct = Math.max(0, Math.min(100, Math.round(progress?.percent ?? 0)));
  const version = info?.version ? `v${info.version}` : '';
  const downloading = state === 'available' || state === 'downloading';

  let icon = <LuDownload size={18} aria-hidden="true" />;
  let title = `Descargando actualización ${version}`;
  let sub = state === 'available'
    ? 'Preparando descarga…'
    : progress?.total
      ? `${fmtMB(progress.transferred)} de ${fmtMB(progress.total)}${progress.bytesPerSecond ? ` · ${fmtMB(progress.bytesPerSecond)}/s` : ''}`
      : 'Descargando…';
  if (state === 'ready') {
    icon = <LuRefreshCw size={18} aria-hidden="true" />;
    title = `Versión ${version} lista`;
    sub = 'Reiniciá para instalar la nueva versión.';
  } else if (state === 'error') {
    icon = <LuCircleAlert size={18} aria-hidden="true" />;
    title = 'No se pudo descargar la actualización';
    sub = 'Se va a reintentar automáticamente más tarde.';
  }

  return (
    <div className={`upd-toast is-${state}`} role="status" aria-live="polite">
      <div className="upd-icon">{icon}</div>
      <div className="upd-body">
        <div className="upd-row">
          <span className="upd-title">{title}</span>
          {downloading && <span className="upd-pct">{state === 'available' ? '' : `${pct}%`}</span>}
        </div>
        <span className="upd-sub">{sub}</span>
        {downloading && (
          <div
            className={`upd-track${state === 'available' ? ' is-indeterminate' : ''}`}
            role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
            aria-label="Progreso de descarga"
          >
            <div className="upd-bar" style={{ width: state === 'available' ? undefined : `${pct}%` }} />
          </div>
        )}
        {state === 'ready' && (
          <div className="upd-actions">
            <button type="button" className="upd-btn-primary" onClick={() => window.electron?.updater?.restart()}>
              Reiniciar e instalar
            </button>
            <button type="button" className="upd-btn-ghost" onClick={() => setHidden(true)}>
              Más tarde
            </button>
          </div>
        )}
      </div>
      {state !== 'ready' && (
        <button type="button" className="upd-close" aria-label="Ocultar" onClick={() => setHidden(true)}>
          <LuX size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
