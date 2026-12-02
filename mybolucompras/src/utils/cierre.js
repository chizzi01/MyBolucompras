// Fechas derivadas del cierre de tarjeta (misma regla que usaba MainPage).
// Vencimiento: cierre + 10 días, corrido mientras caiga domingo o viernes.
export function calcVencimiento(cierreIso) {
  const v = new Date(cierreIso);
  v.setDate(v.getDate() + 10);
  while (v.getDay() === 0 || v.getDay() === 5) v.setDate(v.getDate() + 1);
  return v.toISOString().split('T')[0];
}

// Cierre anterior: un mes antes, corrido hacia atrás mientras caiga domingo o viernes.
export function calcCierreAnterior(cierreIso) {
  const c = new Date(cierreIso);
  c.setMonth(c.getMonth() - 1);
  while (c.getDay() === 0 || c.getDay() === 5) c.setDate(c.getDate() - 1);
  return c.toISOString().split('T')[0];
}
