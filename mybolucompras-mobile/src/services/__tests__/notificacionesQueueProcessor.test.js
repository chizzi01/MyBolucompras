jest.mock('../notificationListenerBridge', () => ({
  notificationListenerBridge: { leerCola: jest.fn(), resolverCola: jest.fn().mockResolvedValue() },
}));
jest.mock('../notificaciones/parser', () => ({ parsearNotificacion: jest.fn() }));
jest.mock('../notificacionesPendientesService', () => ({
  notificacionesPendientesService: {
    getRecientes: jest.fn(),
    crear: jest.fn(),
  },
}));

const { notificationListenerBridge } = require('../notificationListenerBridge');
const { parsearNotificacion } = require('../notificaciones/parser');
const { notificacionesPendientesService } = require('../notificacionesPendientesService');
const { procesarColaDeNotificaciones } = require('../notificacionesQueueProcessor');

describe('procesarColaDeNotificaciones', () => {
  afterEach(() => jest.clearAllMocks());

  test('crea una fila pendiente por cada notificación parseable y no duplicada', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'com.bancogalicia.appandroid', titulo: 'Pagaste: $12.000', texto: 'A COTO con tu Visa Débito 1234', timestamp: '2026-09-12T14:36:00Z' },
    ]);
    notificacionesPendientesService.getRecientes.mockResolvedValue([]);
    parsearNotificacion.mockResolvedValue({
      monto: 12000, moneda: 'ARS', comercio_raw: 'COTO', medio: 'Visa', tipo: 'debito', ultimos4: '1234', banco: 'Galicia', fuente: 'regla',
    });

    const creadas = await procesarColaDeNotificaciones({ apiKey: 'fake' });

    expect(creadas).toBe(1);
    expect(notificacionesPendientesService.crear).toHaveBeenCalledWith(expect.objectContaining({
      banco: 'Galicia', bancoPackage: 'com.bancogalicia.appandroid', monto: 12000,
      fechaDetectada: '2026-09-12T14:36:00Z', textoRaw: 'Pagaste: $12.000\nA COTO con tu Visa Débito 1234',
    }));
  });

  test('no crea nada si el parser descarta la notificación', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'com.whatsapp', titulo: 'Juan', texto: 'Hola!', timestamp: '2026-09-12T14:36:00Z' },
    ]);
    notificacionesPendientesService.getRecientes.mockResolvedValue([]);
    parsearNotificacion.mockResolvedValue(null);

    const creadas = await procesarColaDeNotificaciones({ apiKey: 'fake' });

    expect(creadas).toBe(0);
    expect(notificacionesPendientesService.crear).not.toHaveBeenCalled();
  });

  test('no crea nada si es duplicado de una reciente', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'com.bancogalicia.appandroid', titulo: 'Pagaste: $12.000', texto: 'A COTO con tu Visa Débito 1234', timestamp: '2026-09-12T14:36:00Z' },
    ]);
    notificacionesPendientesService.getRecientes.mockResolvedValue([
      { monto: 12000, ultimos4: '1234', fecha_detectada: '2026-09-12T14:35:30Z', estado: 'confirmado' },
    ]);
    parsearNotificacion.mockResolvedValue({
      monto: 12000, moneda: 'ARS', comercio_raw: 'COTO', medio: 'Visa', tipo: 'debito', ultimos4: '1234', banco: 'Galicia', fuente: 'regla',
    });

    const creadas = await procesarColaDeNotificaciones({ apiKey: 'fake' });

    expect(creadas).toBe(0);
    expect(notificacionesPendientesService.crear).not.toHaveBeenCalled();
  });

  test('si una entrada falla al procesarse, sigue procesando el resto del batch', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'com.bancogalicia.appandroid', titulo: 'rota', texto: 'rota', timestamp: '2026-09-12T14:36:00Z' },
      { id: 'ok', packageName: 'com.bancogalicia.appandroid', titulo: 'Pagaste: $12.000', texto: 'A COTO con tu Visa Débito 1234', timestamp: '2026-09-12T14:37:00Z' },
    ]);
    notificacionesPendientesService.getRecientes.mockResolvedValue([]);
    parsearNotificacion
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce({
        monto: 12000, moneda: 'ARS', comercio_raw: 'COTO', medio: 'Visa', tipo: 'debito', ultimos4: '1234', banco: 'Galicia', fuente: 'regla',
      });
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    const creadas = await procesarColaDeNotificaciones({ apiKey: 'fake' });

    expect(creadas).toBe(1);
    expect(notificacionesPendientesService.crear).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      '[notificacionesQueueProcessor] error al procesar una notificación:',
      'boom'
    );

    console.warn.mockRestore();
  });

  test('la cola no se toca si getRecientes falla (sin red / sin sesión)', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'x', titulo: 'Pagaste: $1', texto: 't', timestamp: '2026-09-12T14:36:00Z' },
    ]);
    notificacionesPendientesService.getRecientes.mockRejectedValue(new Error('No autenticado'));

    await expect(procesarColaDeNotificaciones({ apiKey: 'fake' })).rejects.toThrow('No autenticado');
    expect(notificationListenerBridge.resolverCola).not.toHaveBeenCalled();
  });

  test('si crear falla, la entrada sigue en la cola con un intento más', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'x', titulo: 'Pagaste: $1', texto: 't', timestamp: '2026-09-12T14:36:00Z', intentos: 1 },
    ]);
    notificacionesPendientesService.getRecientes.mockResolvedValue([]);
    parsearNotificacion.mockResolvedValue({ monto: 1, moneda: 'ARS', comercio_raw: 'X', medio: null, tipo: null, ultimos4: null, banco: null, fuente: 'ia' });
    notificacionesPendientesService.crear.mockRejectedValue(new Error('network'));
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    const creadas = await procesarColaDeNotificaciones({ apiKey: 'fake' });

    expect(creadas).toBe(0);
    expect(notificationListenerBridge.resolverCola).toHaveBeenCalledWith({ quitarIds: [], intentos: { a: 2 } });
    console.warn.mockRestore();
  });

  test('tras 5 intentos fallidos la entrada se descarta', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'x', titulo: 'Pagaste: $1', texto: 't', timestamp: '2026-09-12T14:36:00Z', intentos: 4 },
    ]);
    notificacionesPendientesService.getRecientes.mockResolvedValue([]);
    parsearNotificacion.mockRejectedValue(new Error('HTTP 500'));
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    await procesarColaDeNotificaciones({ apiKey: 'fake' });

    expect(notificationListenerBridge.resolverCola).toHaveBeenCalledWith({ quitarIds: ['a'], intentos: {} });
    console.warn.mockRestore();
  });

  test('sin API key la entrada queda en cola sin gastar intentos', async () => {
    notificationListenerBridge.leerCola.mockResolvedValue([
      { id: 'a', packageName: 'x', titulo: 'Pagaste: $1', texto: 't', timestamp: new Date().toISOString() },
    ]);
    notificacionesPendientesService.getRecientes.mockResolvedValue([]);
    parsearNotificacion.mockRejectedValue(Object.assign(new Error('SIN_API_KEY'), { sinApiKey: true }));
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    await procesarColaDeNotificaciones({ apiKey: undefined });

    expect(notificationListenerBridge.resolverCola).toHaveBeenCalledWith({ quitarIds: [], intentos: {} });
    console.warn.mockRestore();
  });

  test('dos pasadas solapadas: la segunda no procesa', async () => {
    let liberar;
    notificationListenerBridge.leerCola.mockReturnValue(new Promise(r => { liberar = r; }));
    const p1 = procesarColaDeNotificaciones({ apiKey: 'fake' });
    const r2 = await procesarColaDeNotificaciones({ apiKey: 'fake' });
    expect(r2).toBe(0);
    expect(notificationListenerBridge.leerCola).toHaveBeenCalledTimes(1);
    liberar([]);
    await p1;
  });

  test('una pasada colgada no bloquea para siempre las siguientes', async () => {
    jest.useFakeTimers({ now: 0 });
    try {
      notificationListenerBridge.leerCola.mockReturnValueOnce(new Promise(() => {})); // nunca resuelve
      procesarColaDeNotificaciones({ apiKey: 'fake' });
      await Promise.resolve();

      notificationListenerBridge.leerCola.mockResolvedValue([]);
      // Recién empezada: la segunda se saltea (mutex).
      await procesarColaDeNotificaciones({ apiKey: 'fake' });
      expect(notificationListenerBridge.leerCola).toHaveBeenCalledTimes(1);

      jest.setSystemTime(3 * 60 * 1000);
      await procesarColaDeNotificaciones({ apiKey: 'fake' });
      expect(notificationListenerBridge.leerCola).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
