// Evaluador de expresiones de la calculadora (sin eval).
// Soporta + − × ÷, paréntesis, % (x% = x/100; a ± b% = a ± a·b/100), unario − y decimales con coma o punto.

function tokenize(expr) {
  const src = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/[\d.]/.test(c)) {
      let j = i;
      while (j < src.length && /[\d.]/.test(src[j])) j++;
      const n = parseFloat(src.slice(i, j));
      if (!Number.isFinite(n)) throw new Error('num');
      out.push({ t: 'n', v: n });
      i = j;
    } else if ('+-*/()%'.includes(c)) {
      out.push({ t: c });
      i++;
    } else {
      throw new Error('char');
    }
  }
  return out;
}

// Parser recursivo: expr = term (('+'|'-') term)* ; term = factor (('*'|'/') factor)* ; factor = '-' factor | primary '%'?
export function evaluate(expr) {
  const tk = tokenize(expr);
  let p = 0;
  const peek = () => tk[p];
  const eat = (t) => { if (tk[p]?.t === t) { p++; return true; } return false; };

  function primary() {
    if (eat('(')) {
      const v = expression();
      eat(')'); // tolera paréntesis sin cerrar
      return v;
    }
    const tok = peek();
    if (tok?.t === 'n') { p++; return tok.v; }
    throw new Error('syntax');
  }
  function factor() {
    if (eat('-')) return -factor();
    if (eat('+')) return factor();
    let v = primary();
    while (eat('%')) v = { pct: (typeof v === 'object' ? v.pct : v) / 100, raw: typeof v === 'object' ? v.raw : v };
    return v;
  }
  const num = (v) => (typeof v === 'object' ? v.pct : v);
  function term() {
    let v = num(factor());
    while (peek() && (peek().t === '*' || peek().t === '/')) {
      const op = tk[p++].t;
      const r = num(factor());
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function expression() {
    let v = term();
    while (peek() && (peek().t === '+' || peek().t === '-')) {
      const op = tk[p++].t;
      // a + b% → a + a·b/100 (como las calculadoras de bolsillo)
      const save = p;
      const f = factor();
      let r;
      if (typeof f === 'object' && (!peek() || peek().t === '+' || peek().t === '-' || peek().t === ')')) {
        r = v * f.pct;
      } else {
        p = save;
        r = term();
      }
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }

  if (!tk.length) return null;
  const v = expression();
  if (p < tk.length) throw new Error('syntax');
  if (!Number.isFinite(v)) throw new Error('div0');
  return Math.round(v * 1e10) / 1e10;
}

// Intenta evaluar; devuelve null si la expresión está incompleta o es inválida.
export function tryEvaluate(expr) {
  try { return evaluate(expr); } catch { return null; }
}

export function formatNum(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  return n.toLocaleString('es-AR', { maximumFractionDigits: 8 });
}
