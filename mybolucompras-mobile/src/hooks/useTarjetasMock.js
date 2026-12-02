import { useCallback, useState } from 'react';
import { cicloTarjeta } from '../utils/cicloTarjeta';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const MOCK = [
  { id: 'gal', banco: 'Galicia', red: 'visa', ultimos4: '4821', alias: 'Galicia Visa', color: 'lima', cierreDia: 24, vencDias: 10 },
  { id: 'san', banco: 'Santander', red: 'mc', ultimos4: '1093', alias: 'Santander MC', color: 'hielo', cierreDia: 15, vencDias: 12 },
  { id: 'mp', banco: 'Mercado Pago', red: 'visa', ultimos4: '7742', alias: 'Mercado Pago Visa', color: 'naranja', cierreDia: 5, vencDias: 10 },
  { id: 'bru', banco: 'Brubank', red: 'mc', ultimos4: '3350', alias: 'Brubank MC', color: 'green', cierreDia: 28, vencDias: 15 },
];

// Agrega cierre/vencimiento (ISO) calculados con cicloTarjeta.
const conFechas = t => {
  const c = cicloTarjeta(t, new Date());
  return { ...t, cierre: iso(c.proximoCierre), vencimiento: iso(c.vencimiento) };
};

// Mock en memoria. El hook real (queries/useTarjetas.js) ya existe con otro contrato; al
// integrar, esta UI pasa a usarlo.
// TODO servicio real (tickets #13-#15): reemplazar `guardar` por tarjetasService.
const guardar = async () => {};

export function useTarjetas() {
  const [base, setBase] = useState(MOCK);
  const tarjetas = base.map(conFechas);

  // Optimista: si `guardar` rechaza, vuelve al estado previo y relanza el error.
  const aplicar = useCallback(async (cambiar) => {
    const previo = base;
    setBase(cambiar);
    try { await guardar(); } catch (e) { setBase(previo); throw e; }
  }, [base]);

  const actualizar = (id, { cierreDia, vencDias }) =>
    aplicar(b => b.map(t => (t.id === id ? { ...t, cierreDia, vencDias } : t)));

  const copiarATodas = id => {
    const o = base.find(t => t.id === id);
    return aplicar(b => b.map(t => ({ ...t, cierreDia: o.cierreDia, vencDias: o.vencDias })));
  };

  return { tarjetas, actualizar, copiarATodas, loading: false };
}
