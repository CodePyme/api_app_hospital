import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { IntegracionHospitalService } from './integracion-hospital.service';
import type { ParametrosIntegracionService } from '../../parametros-integracion/parametros-integracion.service';

/**
 * Arma el servicio de integración con SAP con configuración simulada y una respuesta fija.
 *
 * @param fechaNacimientoSap Fecha que devolverá SAP para el paciente.
 * @returns Servicio listo para consultar.
 * @author calvarez
 */
function preparar(fechaNacimientoSap: string) {
  const parametros = {
    obtener: (clave: string, defecto?: unknown) =>
      clave === 'DEMOGRAFICOS_API_URL'
        ? 'http://sap.prueba/demograficos'
        : defecto,
  };
  const servicio = new IntegracionHospitalService(
    { get: () => undefined } as unknown as ConfigService,
    parametros as unknown as ParametrosIntegracionService,
  );
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        IdMessageDatosPaciente: '000',
        DatosPaciente: {
          Nombres: 'PACIENTE',
          Apellidos: 'PRUEBA',
          Tipo_documento: 'CC',
          Numero_documento: '111',
          Fecha_nacimiento: fechaNacimientoSap,
        },
      }),
  } as unknown as Response);
  return servicio;
}

const consulta = {
  tipoDocumento: 'CC',
  numeroDocumento: '111',
  fechaNacimiento: '1980-01-01',
};

describe('IntegracionHospitalService: fecha de nacimiento', () => {
  afterEach(() => jest.restoreAllMocks());

  it('acepta cuando la fecha de SAP coincide con la ingresada', async () => {
    const paciente =
      await preparar('1980-01-01').consultarDatosDemograficos(consulta);
    expect(paciente?.fechaNacimiento).toBe('1980-01-01');
  });

  it('rechaza cuando la fecha de SAP no coincide', async () => {
    await expect(
      preparar('1981-02-02').consultarDatosDemograficos(consulta),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each(['0000-00-00', '00000000', '', '   '])(
    'rechaza cuando SAP no tiene fecha registrada (%p) en vez de omitir la validación',
    async (fechaSap) => {
      await expect(
        preparar(fechaSap).consultarDatosDemograficos(consulta),
      ).rejects.toThrow('No fue posible validar la fecha de nacimiento');
    },
  );
});
