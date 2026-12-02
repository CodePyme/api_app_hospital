import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { ConfigService } from '@nestjs/config';
import { ResultadosService } from './resultados.service';
import type { ParametrosIntegracionService } from '../parametros-integracion/parametros-integracion.service';

describe('ResultadosService: propiedad de la orden', () => {
  const configuracion = {
    get: () => 'https://labcore.example.com/api',
  } as unknown as ConfigService;
  const parametros = {
    obtener: () => 'https://labcore.example.com/api',
  } as unknown as ParametrosIntegracionService;
  const fetchOriginal = global.fetch;

  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.restoreAllMocks();
  });

  it('un usuario sin permiso de consulta general no ve órdenes ajenas y no se llama a Labcore', async () => {
    const servicio = new ResultadosService({} as Request, configuracion, parametros);
    jest
      .spyOn(
        servicio as unknown as {
          ordenPerteneceAlPaciente: () => Promise<boolean>;
        },
        'ordenPerteneceAlPaciente',
      )
      .mockResolvedValue(false);
    global.fetch = jest.fn();

    await expect(
      servicio.obtenerDetalleOrden('5001', '', {
        id: 'u1',
        rol: 'personalizado',
        permisos: ['resultados.ver'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('el PDF confidencial no se entrega', async () => {
    const servicio = new ResultadosService({} as Request, configuracion, parametros);
    jest.spyOn(servicio, 'obtenerDetalleOrden').mockResolvedValue({
      exito: true,
      mensaje: '',
      datos: { EsConfidencial: true, ResultPdf: null },
      status: {},
    });
    const respuesta = { setHeader: jest.fn(), send: jest.fn() };
    await expect(
      servicio.descargarPdfOrden('5001', { id: 'u1' }, respuesta as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(respuesta.send).not.toHaveBeenCalled();
  });
});
