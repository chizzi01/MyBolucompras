export const ETIQUETA_COLORS = [
  '#3B82F6', '#0EA5E9', '#06B6D4', '#14B8A6', '#10B981',
  '#22C55E', '#84CC16', '#EAB308', '#F59E0B', '#F97316',
  '#EF4444', '#F43F5E', '#EC4899', '#D946EF', '#A855F7',
  '#8B5CF6', '#64748B',
];

export const ETIQUETA_ICON_DEFAULT = 'pricetag-outline';

export const ETIQUETA_ICONS = [
  ETIQUETA_ICON_DEFAULT, 'restaurant-outline', 'cart-outline', 'car-outline',
  'home-outline', 'medkit-outline', 'school-outline', 'gift-outline',
  'airplane-outline', 'game-controller-outline', 'shirt-outline', 'paw-outline',
  'fitness-outline', 'film-outline', 'cafe-outline', 'wallet-outline',
  'heart-outline', 'bus-outline', 'wine-outline', 'fast-food-outline',
  'leaf-outline', 'cash-outline', 'umbrella-outline', 'trail-sign-outline',
  'barbell-outline', 'man-outline', 'woman-outline', 'calendar-outline',
];

export const BANCOS = [
  'Santander', 'Nacion', 'Galicia', 'BBVA', 'Credicoop',
  'Patagonia', 'Supervielle', 'Hipotecario', 'Citibank',
  'Itaú', 'ICBC', 'Banco Provincia', 'Banco Ciudad', 'Mercado Pago', 'Ninguno',
];

export const MEDIOS_DE_PAGO = [
  'Visa', 'MasterCard', 'American Express',
  'Efectivo', 'Transferencia',
];

export const MONEDAS = [
  { codigo: 'ARS', simbolo: '$', nombre: 'Peso argentino' },
  { codigo: 'USD', simbolo: 'US$', nombre: 'Dólar' },
  { codigo: 'EUR', simbolo: '€', nombre: 'Euro' },
  { codigo: 'BRL', simbolo: 'R$', nombre: 'Real brasileño' },
  { codigo: 'CLP', simbolo: 'CLP$', nombre: 'Peso chileno' },
  { codigo: 'UYU', simbolo: 'UY$', nombre: 'Peso uruguayo' },
  { codigo: 'GBP', simbolo: '£', nombre: 'Libra esterlina' },
  { codigo: 'JPY', simbolo: '¥', nombre: 'Yen japonés' },
];

// Medio de pago "Tarjeta" = la red (Visa/MasterCard/Amex); el banco (incl. Mercado Pago) va aparte.
export const MEDIOS_SIN_TARJETA = ['Efectivo', 'Transferencia'];
export const MEDIO_POR_RED = { visa: 'Visa', mastercard: 'MasterCard', amex: 'American Express' };
export const REDES_TARJETA = Object.values(MEDIO_POR_RED);
