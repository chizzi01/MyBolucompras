export const BANCOS = [
  'Santander', 'Nacion', 'Galicia', 'BBVA', 'Galicia Más',
  'Credicoop', 'Patagonia', 'Supervielle', 'Hipotecario',
  'Citibank', 'Itaú', 'ICBC', 'Banco Provincia', 'Banco Ciudad', 'Mercado Pago', 'Ninguno',
];

export const MEDIOS_DE_PAGO = [
  'Visa', 'MasterCard', 'American Express',
  'Efectivo', 'Transferencia',
];

export const MONEDAS = [
  { code: 'ARS', symbol: '$',    label: 'Peso Argentino' },
  { code: 'USD', symbol: 'US$',  label: 'Dólar Estadounidense' },
  { code: 'EUR', symbol: '€',    label: 'Euro' },
  { code: 'BRL', symbol: 'R$',   label: 'Real Brasileño' },
  { code: 'CLP', symbol: 'CLP$', label: 'Peso Chileno' },
  { code: 'UYU', symbol: 'UY$',  label: 'Peso Uruguayo' },
  { code: 'GBP', symbol: '£',    label: 'Libra Esterlina' },
  { code: 'JPY', symbol: '¥',    label: 'Yen Japonés' },
];

// Medio de pago "Tarjeta" = la red (Visa/MasterCard/Amex); el banco (incl. Mercado Pago) va aparte.
export const MEDIOS_SIN_TARJETA = ['Efectivo', 'Transferencia'];
export const MEDIO_POR_RED = { visa: 'Visa', mastercard: 'MasterCard', amex: 'American Express' };
export const REDES_TARJETA = Object.values(MEDIO_POR_RED);
