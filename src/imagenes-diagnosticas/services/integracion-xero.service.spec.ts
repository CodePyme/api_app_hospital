import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegracionXeroService } from './integracion-xero.service';
import type { ParametrosIntegracionService } from '../../parametros-integracion/parametros-integracion.service';

/**
 * Crea el servicio con una configuración en memoria.
 *
 * @param valores Variables de entorno simuladas.
 * @returns Instancia del servicio de integración Xero.
 * @author calvarez
 */
function crearServicio(
  valores: Record<string, string>,
): IntegracionXeroService {
  const configuracion = {
    get: (clave: string) => valores[clave],
  } as unknown as ConfigService;
  const parametros = {
    obtener: (clave: string, defecto?: string) => valores[clave] ?? defecto,
  } as unknown as ParametrosIntegracionService;
  return new IntegracionXeroService(configuracion, parametros);
}

const configuracionBase: Record<string, string> = {
  XERO_URL_TICKET: 'https://svfpviewer.sanvicentefundacion.com/ticket',
  XERO_URL_VISOR: 'https://svfpviewer.sanvicentefundacion.com/',
  XERO_USUARIO: 'XEROTICKET-APP',
  XERO_CLAVE: 'clave-prueba',
  XERO_DURACION_TICKET_SEG: '600',
};

describe('IntegracionXeroService', () => {
  const fetchOriginal = global.fetch;
  let fetchSimulado: jest.Mock;

  beforeEach(() => {
    fetchSimulado = jest
      .fn()
      .mockResolvedValue(
        new Response('MvXoBYv461sysV7QJwNHMQ', { status: 200 }),
      );
    global.fetch = fetchSimulado;
  });

  afterAll(() => {
    global.fetch = fetchOriginal;
  });

  it('arma la URL del ticket de un estudio igual al documento de Agfa', async () => {
    const servicio = crearServicio(configuracionBase);

    const resultado = await servicio.generarAccesoVisor({
      identificadorPaciente: 'TEST',
      numeroAcceso: '1501326',
    });

    const [urlSolicitada, opciones] = fetchSimulado.mock.calls[0] as [
      URL,
      RequestInit,
    ];
    expect(urlSolicitada.toString()).toBe(
      'https://svfpviewer.sanvicentefundacion.com/ticket?ticketUser=XEROTICKET-APP&ticketDuration=600' +
        '&ticketRoles=EprUser&uriEncodedTicket=true' +
        '&queryConstraints=PatientID%3DTEST%26AccessionNumber%3D1501326' +
        '&initialDisplay=theme%3Dxeroportal_sharing%26PatientID%3DTEST%26AccessionNumber%3D1501326',
    );
    expect((opciones.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from('XEROTICKET-APP:clave-prueba').toString('base64')}`,
    );
    expect(resultado).toEqual({
      urlVisor:
        'https://svfpviewer.sanvicentefundacion.com/?ticket=MvXoBYv461sysV7QJwNHMQ',
      duracionSegundos: 600,
      modo: 'estudio',
    });
  });

  it('usa el tema de paciente y no envía AccessionNumber cuando se piden todos los estudios', async () => {
    const servicio = crearServicio(configuracionBase);

    const resultado = await servicio.generarAccesoVisor({
      identificadorPaciente: 'TEST',
    });

    const [urlSolicitada] = fetchSimulado.mock.calls[0] as [URL];
    expect(urlSolicitada.searchParams.get('queryConstraints')).toBe(
      'PatientID=TEST',
    );
    expect(urlSolicitada.searchParams.get('initialDisplay')).toBe(
      'theme=appEprDisplayPatient&PatientID=TEST',
    );
    expect(resultado.modo).toBe('paciente');
  });

  it('aplica el formato configurado para el PatientID', () => {
    const servicio = crearServicio({
      ...configuracionBase,
      XERO_FORMATO_ID_PACIENTE: '{tipoDocumento}{numeroDocumento}',
    });

    expect(servicio.construirIdentificadorPaciente('cc', ' 123 ')).toBe(
      'CC123',
    );
  });

  it('rechaza un ticket con caracteres que podrían inyectar parámetros en la URL', async () => {
    fetchSimulado.mockResolvedValue(
      new Response('abc&ticket=otro', { status: 200 }),
    );
    const servicio = crearServicio(configuracionBase);

    await expect(
      servicio.generarAccesoVisor({ identificadorPaciente: 'TEST' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('falla de forma controlada si falta la configuración', async () => {
    const servicio = crearServicio({});

    await expect(
      servicio.generarAccesoVisor({ identificadorPaciente: 'TEST' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it('exige HTTPS fuera de desarrollo para no exponer la clave ni el ticket', async () => {
    const servicio = crearServicio({
      ...configuracionBase,
      ENTORNO: 'production',
      XERO_URL_TICKET: 'http://svfpviewer.sanvicentefundacion.com/ticket',
    });

    await expect(
      servicio.generarAccesoVisor({ identificadorPaciente: 'TEST' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it('no sigue redirecciones al pedir el ticket (evita reenviar credenciales)', async () => {
    const servicio = crearServicio(configuracionBase);

    await servicio.generarAccesoVisor({ identificadorPaciente: 'TEST' });

    const [, opciones] = fetchSimulado.mock.calls[0] as [URL, RequestInit];
    expect(opciones.redirect).toBe('error');
  });

  it('rechaza documentos o números de acceso con caracteres no permitidos', async () => {
    const servicio = crearServicio(configuracionBase);

    expect(() =>
      servicio.construirIdentificadorPaciente('CC', '123&AccessionNumber=9'),
    ).toThrow(BadRequestException);
    await expect(
      servicio.generarAccesoVisor({
        identificadorPaciente: 'TEST',
        numeroAcceso: '1&PatientID=OTRO',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchSimulado).not.toHaveBeenCalled();
  });
});
