const { parseConIA } = require('../parseIA');

describe('parseConIA', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('parsea la respuesta del modelo cuando es una compra', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              monto: '2450.00',
              comercio_raw: 'COTO CICSA',
              medio: 'Visa',
              tipo: 'credito',
              ultimos4: '4821',
              moneda: 'ARS',
            }),
          },
        }],
      }),
    });

    const resultado = await parseConIA('Compraste', 'texto de un banco sin plantilla', 'fake-key');

    expect(resultado).toEqual({
      monto: 2450,
      moneda: 'ARS',
      comercio_raw: 'COTO CICSA',
      medio: 'Visa',
      tipo: 'credito',
      ultimos4: '4821',
    });
  });

  test('devuelve null si el modelo dice que no es una compra', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"esCompra": false}' } }],
      }),
    });

    const resultado = await parseConIA('Hola', 'no es un pago', 'fake-key');
    expect(resultado).toBeNull();
  });

  test('lanza si la respuesta HTTP falla (reintentable, no es "no es compra")', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503, text: async () => '', json: async () => ({}) });
    await expect(parseConIA('x', 'y', 'fake-key')).rejects.toThrow('HTTP 503');
  });

  test('lanza si fetch rechaza (error de red)', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network down'));
    await expect(parseConIA('x', 'y', 'fake-key')).rejects.toThrow('network down');
  });

  test('lanza si response.json() rechaza (respuesta no JSON)', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockRejectedValue(new Error('invalid json')),
    });
    await expect(parseConIA('x', 'y', 'fake-key')).rejects.toThrow('invalid json');
  });
});
