process.env.TZ = 'America/Argentina/Buenos_Aires';

const { cicloTarjeta, fechasIniciales } = require('../cicloTarjeta');

const d = (y, m, day) => new Date(y, m - 1, day, 12);
const f = x => `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`;

describe('cicloTarjeta', () => {
  it('próximo vencimiento: el del resumen ya cerrado mientras no pasó, si no el del próximo cierre', () => {
    const a = cicloTarjeta({ cierreDia: 24, vencDias: 15 }, d(2026, 12, 3));
    expect(f(a.proximoVencimiento)).toBe('2026-12-9');
    expect(a.diasAlProximoVenc).toBe(6);
    const b = cicloTarjeta({ cierreDia: 24, vencDias: 15 }, d(2026, 12, 10));
    expect(f(b.proximoVencimiento)).toBe('2027-1-8');
    expect(cicloTarjeta({ cierreDia: 24, vencDias: 15 }, d(2026, 12, 9)).diasAlProximoVenc).toBe(0);
  });

  it('cierre 31 en febrero no bisiesto clampa al 28', () => {
    const c = cicloTarjeta({ cierreDia: 31, vencDias: 10 }, d(2025, 2, 10));
    expect(f(c.proximoCierre)).toBe('2025-2-28');
    expect(f(c.ultimoCierre)).toBe('2025-1-31');
    expect(f(c.vencimiento)).toBe('2025-3-10');
  });
  it('cierre 31 en febrero bisiesto clampa al 29', () => {
    const c = cicloTarjeta({ cierreDia: 31, vencDias: 10 }, d(2024, 2, 10));
    expect(f(c.proximoCierre)).toBe('2024-2-29');
    expect(f(c.siguienteCierre)).toBe('2024-3-31');
  });
  it('hoy == día de cierre: cierra hoy', () => {
    const c = cicloTarjeta({ cierreDia: 24, vencDias: 10 }, d(2026, 12, 24));
    expect(f(c.proximoCierre)).toBe('2026-12-24');
    expect(c.diasAlCierre).toBe(0);
    expect(c.diasAlVencimiento).toBe(10);
  });
  it('hoy tras el cierre: próximo cierre el mes siguiente', () => {
    const c = cicloTarjeta({ cierreDia: 15, vencDias: 12 }, d(2026, 12, 20));
    expect(f(c.proximoCierre)).toBe('2027-1-15');
    expect(f(c.ultimoCierre)).toBe('2026-12-15');
  });
  it('cruce de año: ciclo y segundo ciclo', () => {
    const c = cicloTarjeta({ cierreDia: 28, vencDias: 15 }, d(2026, 12, 30));
    expect(f(c.ultimoCierre)).toBe('2026-12-28');
    expect(f(c.proximoCierre)).toBe('2027-1-28');
    expect(f(c.inicioSegundoCiclo)).toBe('2027-1-29');
    expect(f(c.siguienteCierre)).toBe('2027-2-28');
    expect(f(c.vencimiento2)).toBe('2027-3-15');
  });
  it('vencimiento que pasa al mes siguiente', () => {
    const c = cicloTarjeta({ cierreDia: 28, vencDias: 15 }, d(2026, 12, 2));
    expect(f(c.proximoCierre)).toBe('2026-12-28');
    expect(f(c.vencimiento)).toBe('2027-1-12');
  });
  it('duración, pct y días (valores del board: hoy 2/12, cierre 24, vto +10)', () => {
    const c = cicloTarjeta({ cierreDia: 24, vencDias: 10 }, d(2026, 12, 2));
    expect(c.duracion).toBe(30);
    expect(c.diasAlCierre).toBe(22);
    expect(c.diasAlVencimiento).toBe(32);
    expect(c.pct).toBe(27);
  });
  it('error si vencDias fuera de 1-25', () => {
    expect(cicloTarjeta({ cierreDia: 24, vencDias: 10 }, d(2026, 12, 2)).error).toBeNull();
    expect(cicloTarjeta({ cierreDia: 24, vencDias: 26 }, d(2026, 12, 2)).error).toMatch(/entre 1 y 25/);
  });
});

describe('fechasIniciales', () => {
  const base = { cierreDia: 1, vencDias: 10 };
  it('usa las guardadas si son válidas y el cierre no pasó', () => {
    const t = { ...base, cierre: '2025-01-01', vencimiento: '2025-01-11', cierreAnterior: '2024-12-01', vencimientoAnterior: '2024-12-11' };
    expect(fechasIniciales(t, d(2024, 12, 15))).toEqual({ cierreAnterior: '2024-12-01', vencimientoAnterior: '2024-12-11', cierre: '2025-01-01', vencimiento: '2025-01-11' });
  });
  it('si el cierre ya pasó, deriva del día/venc', () => {
    const t = { ...base, cierre: '2024-12-01', vencimiento: '2024-12-11', cierreAnterior: '2024-11-01', vencimientoAnterior: '2024-11-11' };
    expect(fechasIniciales(t, d(2024, 12, 15))).toEqual({ cierreAnterior: '2024-12-01', vencimientoAnterior: '2024-12-11', cierre: '2025-01-01', vencimiento: '2025-01-11' });
  });
  it('sin anteriores guardados deriva', () => {
    const t = { ...base, cierre: '2025-01-01', vencimiento: '2025-01-11' };
    expect(fechasIniciales(t, d(2024, 12, 15)).cierreAnterior).toBe('2024-12-01');
  });
});
