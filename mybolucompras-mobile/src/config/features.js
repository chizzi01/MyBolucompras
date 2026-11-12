// Poner en true SOLO tras aplicar la migracion o el deploy indicado.
export const FEATURES = {
  rpcPagos: false,   // 20261101_grupo_id_pagos.sql
  rpcViajes: false,  // 20261102_viajes_rpc_policy.sql
  viajeMoneda: false, // 20261103_viajes_policies_moneda_legacy.sql (columna viaje_gastos.moneda)
  iaEdge: false,     // no hay migración: desplegar functions/ai-proxy + secret OPENROUTER_API_KEY, luego quitar EXPO_PUBLIC_OPENROUTER_API_KEY y rotar key
};
