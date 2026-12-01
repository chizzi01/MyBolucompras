import { describe, it, expect } from 'vitest';
import { evaluate, tryEvaluate } from './calc';

describe('calc.evaluate', () => {
  it('respeta precedencia y paréntesis', () => {
    expect(evaluate('2+3×4')).toBe(14);
    expect(evaluate('(2+3)×4')).toBe(20);
    expect(evaluate('10÷4')).toBe(2.5);
    expect(evaluate('−5+3')).toBe(-2);
  });
  it('acepta coma decimal', () => {
    expect(evaluate('1,5+1,25')).toBe(2.75);
  });
  it('porcentajes estilo calculadora de bolsillo', () => {
    expect(evaluate('200+10%')).toBe(220);
    expect(evaluate('200−25%')).toBe(150);
    expect(evaluate('200×10%')).toBe(20);
    expect(evaluate('50%')).toBe(0.5);
  });
  it('corrige errores de punto flotante', () => {
    expect(evaluate('0,1+0,2')).toBe(0.3);
  });
  it('inválidas o incompletas devuelven null', () => {
    expect(tryEvaluate('2+')).toBeNull();
    expect(tryEvaluate('5÷0')).toBeNull();
    expect(tryEvaluate('')).toBeNull();
    expect(tryEvaluate('2+(3')).toBe(5);
  });
});
