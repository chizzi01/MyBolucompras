import { describe, it, expect } from 'vitest';
import { cicloTarjeta, proximoCierre } from './cicloTarjeta';

const d = (y, m, day) => new Date(y, m - 1, day, 12);
const f = x => `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`;

describe('cicloTarjeta', () => {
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

describe('proximoCierre', () => {
  const hoy = d(2026, 12, 10);
  it('elige el cierre más cercano entre varias', () => {
    const r = proximoCierre([{ id: 'a', cierreDia: 25, vencDias: 10 }, { id: 'b', cierreDia: 15, vencDias: 10 }, { id: 'general', cierreDia: 5, vencDias: 10 }], hoy);
    expect(r.tarjeta.id).toBe('b');
    expect(r.ciclo.diasAlCierre).toBe(5);
  });
  it('solo la general', () => {
    expect(proximoCierre([{ id: 'general', cierreDia: 20, vencDias: 10 }], hoy).tarjeta.id).toBe('general');
  });
  it('cierres ya pasados este mes pasan al mes siguiente: gana el menos vencido', () => {
    const r = proximoCierre([{ id: 'a', cierreDia: 1, vencDias: 10 }, { id: 'b', cierreDia: 9, vencDias: 10 }], hoy);
    expect(r.tarjeta.id).toBe('a');
  });
  it('sin tarjetas devuelve null', () => {
    expect(proximoCierre([], hoy)).toBeNull();
  });
});
