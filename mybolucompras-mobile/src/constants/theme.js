// Paleta "Signal Lime / Move Green": lima como único acento, verde profundo de
// fondo, naranja solo para plata que sale. Texto sobre `primary` usa `onPrimary`.
// Texto/borde/icono de acento sobre la superficie: lima en oscuro, verde profundo en claro (lima sobre blanco no se lee).
export const accentText = (dark) => (dark ? '#92FF5F' : '#1E7A3C');

export const colors = {
  primary: '#92FF5F',
  primaryLight: '#B8FF94',
  onPrimary: '#0F3B27', // texto/icono sobre fondo primary
  accent: '#92FF5F',
  positive: '#92FF5F', // a mi favor, cobrado: fondos/tintes. Texto: positiveText[modo]
  negative: '#FF7036', // debo / plata que sale (alias de error)
  accentGlow: '#B8FF94',
  error: '#FF7036',
  warning: '#FF7036',
  success: '#92FF5F',
  info: '#BFF2F0',
  ice: '#BFF2F0',
  mint: '#CFF1D2',
  positiveText: {
    light: '#1E7A3C',
    dark: '#92FF5F',
  },
  warn: { // texto naranja: chico en claro usa el oscuro
    light: '#B83F14',
    dark: '#FF7036',
  },
  background: {
    light: '#EDF3EE',
    dark: '#08261A',
  },
  surface: {
    light: '#FFFFFF',
    dark: '#0F3826',
  },
  surfaceSecondary: {
    light: '#E4EEE6',
    dark: '#051A12',
  },
  text: {
    light: '#0F3B27',
    dark: '#F7F9F7',
  },
  textSecondary: {
    light: '#4F6F5E',
    dark: '#A9C9B6',
  },
  border: {
    light: '#DCE8DF',
    dark: '#245440',
  },
  tabBar: {
    light: '#0F3B27',
    dark: '#051A12',
  },
  glow: {
    light: 'rgba(15,59,39,0.18)',
    dark: 'rgba(146,255,95,0.35)',
  },
};

// Nombres de familia tal como los exportan los paquetes @expo-google-fonts/*
// una vez cargados con useFonts en App.js.
export const fonts = {
  display: 'ArchivoBlack_400Regular', // números grandes: hero, KPIs, totales
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

// Alto aproximado de la píldora flotante de ModoPreviaTabBar (sin contar el
// inset del home indicator, que cada pantalla suma aparte vía useSafeAreaInsets).
// Se usa como paddingBottom en scrolls/listas para que el último item no quede tapado.
export const TAB_BAR_CLEARANCE = 90;

export const radius = {
  sm: 6,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  h1: { fontSize: 28, fontFamily: fonts.bold },
  h2: { fontSize: 22, fontFamily: fonts.bold },
  h3: { fontSize: 18, fontFamily: fonts.semibold },
  body: { fontSize: 15, fontFamily: fonts.regular },
  bodyMed: { fontSize: 15, fontFamily: fonts.medium },
  bodyBold: { fontSize: 15, fontFamily: fonts.bold },
  caption: { fontSize: 12, fontFamily: fonts.regular },
  captionMed: { fontSize: 12, fontFamily: fonts.medium },
  // números grandes tipo "Modo Previa" — hero, KPIs, totales
  display: { fontSize: 34, fontFamily: fonts.display },
  displaySm: { fontSize: 22, fontFamily: fonts.display },
};
