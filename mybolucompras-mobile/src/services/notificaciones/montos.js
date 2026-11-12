// Parseo y normalización de montos/monedas de notificaciones (N-04, N-05, 2.6).

// "12.000" -> 12000 · "1.234,56" -> 1234.56 · "$1,500" -> 1500 · "12.50" -> 12.5 · "1,234.56" -> 1234.56
function parseMontoBancario(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  const limpio = String(valor ?? '').replace(/[^\d.,-]/g, '');
  if (!limpio) return 0;
  const ultimaComa = limpio.lastIndexOf(',');
  const ultimoPunto = limpio.lastIndexOf('.');
  let normal;
  if (ultimaComa >= 0 && ultimoPunto >= 0) {
    const dec = ultimaComa > ultimoPunto ? ',' : '.';
    const mil = dec === ',' ? '.' : ',';
    normal = limpio.split(mil).join('').replace(dec, '.');
  } else {
    const sep = ultimaComa >= 0 ? ',' : ultimoPunto >= 0 ? '.' : null;
    if (!sep) normal = limpio;
    else {
      const partes = limpio.split(sep);
      const esMiles = partes.length > 2 || (partes[partes.length - 1].length === 3 && partes[0] !== '0'); // V-07
      normal = esMiles ? partes.join('') : partes.join('.');
    }
  }
  const n = Number(normal);
  return Number.isFinite(n) ? n : 0;
}

const CODIGOS = ['CLP', 'UYU', 'GBP', 'JPY'];
const MONEDAS = { DOLAR: 'USD', 'DÓLAR': 'USD', '$': 'ARS', ARS: 'ARS', PESOS: 'ARS', 'US$': 'USD', 'U$S': 'USD', USD: 'USD', DOLARES: 'USD', 'DÓLARES': 'USD', '€': 'EUR', EUR: 'EUR', 'R$': 'BRL', BRL: 'BRL' };

function normalizarMoneda(valor) {
  const k = String(valor ?? '').trim().toUpperCase();
  if (MONEDAS[k]) return MONEDAS[k];
  // V-06: código ISO conocido se respeta; no asumir ARS para otras monedas.
  return CODIGOS.includes(k) ? k : 'ARS';
}

module.exports = { parseMontoBancario, normalizarMoneda };
