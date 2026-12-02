import { BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import type { ConfigService } from '@nestjs/config';
import { ParametrosIntegracionService } from './parametros-integracion.service';
import type { ParametrosCacheService } from './parametros-cache.service';
import { cifrarValor, descifrarValor } from './utils/cifrado-parametros';
import {
  validarUrlIntegracion,
  validarValorParametro,
} from './utils/validacion-parametros';
import { buscarDefinicionParametro } from './constantes/catalogo-parametros';

const entornoOriginal = { ...process.env };

/**
 * Arma el servicio con una BD simulada, un .env simulado y los parámetros ya guardados.
 *
 * @param entorno Variables simuladas del .env.
 * @param guardados Parámetros guardados en BD (ya descifrados).
 * @returns Servicio y dobles de prueba.
 * @author calvarez
 */
function preparar(
  entorno: Record<string, string>,
  guardados: Record<string, string> = {},
) {
  const guardadas: Array<Record<string, unknown>> = [];
  const repositorio = {
    find: jest.fn().mockResolvedValue([]),
    save: jest.fn((fila: Record<string, unknown>) => {
      guardadas.push(fila);
      return Promise.resolve(fila);
    }),
    delete: jest.fn(),
  };
  const solicitud = {
    tenant: { id: 't1' },
    parametrosIntegracion: guardados,
    tenantConexion: {
      getRepository: () => repositorio,
      transaction: (trabajo: (gestor: unknown) => Promise<void>) =>
        trabajo({ getRepository: () => repositorio }),
    },
  } as unknown as Request;
  const configuracion = {
    get: (clave: string) => entorno[clave],
  } as unknown as ConfigService;
  const invalidar = jest.fn();
  const cache = {
    invalidar,
    obtener: jest.fn().mockResolvedValue(guardados),
  } as unknown as ParametrosCacheService;
  return {
    servicio: new ParametrosIntegracionService(solicitud, configuracion, cache),
    guardadas,
    invalidar,
  };
}

describe('Parametrización de integraciones', () => {
  beforeEach(() => {
    process.env.PARAMETROS_CLAVE_CIFRADO =
      'llave-de-pruebas-suficientemente-larga';
    process.env.ENTORNO = 'production';
    delete process.env.INTEGRACIONES_HOSTS_PERMITIDOS;
  });
  afterAll(() => {
    process.env = entornoOriginal;
  });

  it('cifra los secretos y detecta alteraciones', () => {
    const cifrado = cifrarValor('clave-secreta');
    expect(cifrado).not.toContain('clave-secreta');
    expect(descifrarValor(cifrado)).toBe('clave-secreta');
    const alterado =
      cifrado.slice(0, -4) + (cifrado.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    expect(descifrarValor(alterado)).toBeNull();
    process.env.PARAMETROS_CLAVE_CIFRADO = 'otra-llave-distinta-de-pruebas';
    expect(descifrarValor(cifrado)).toBeNull();
  });

  it('la BD manda sobre el .env, y el .env sobre el valor por defecto', () => {
    const { servicio } = preparar(
      { LABCORE_TIMEOUT_MS: '9000', LABCORE_API_URL: 'https://env.labcore' },
      { LABCORE_API_URL: 'https://bd.labcore' },
    );
    expect(servicio.obtener('LABCORE_API_URL')).toBe('https://bd.labcore');
    expect(servicio.obtener('LABCORE_TIMEOUT_MS', '10000')).toBe('9000');
    expect(servicio.obtener('LABCORE_REPORT_CODE', 'RP001')).toBe('RP001');
  });

  it('valida tipos, rangos, caracteres de control y destinos peligrosos', () => {
    const timeout = buscarDefinicionParametro('LABCORE_TIMEOUT_MS')!.parametro;
    expect(validarValorParametro(timeout, '500')).toMatch(/mínimo/);
    expect(validarValorParametro(timeout, 'abc')).toMatch(/entero/);
    expect(validarValorParametro(timeout, '15000')).toBeNull();
    const usuario = buscarDefinicionParametro('LABCORE_LOGIN')!.parametro;
    expect(validarValorParametro(usuario, 'admin\r\nX-Inyectado: 1')).toMatch(
      /no permitidos/,
    );
    expect(
      validarUrlIntegracion('URL', 'http://169.254.169.254/latest'),
    ).toMatch(/no está permitido/);
    expect(validarUrlIntegracion('URL', 'http://localhost:3000')).toMatch(
      /no está permitido/,
    );
    expect(
      validarUrlIntegracion('URL', 'https://usuario:clave@host.com'),
    ).toMatch(/usuario ni contraseña/);
    expect(validarUrlIntegracion('URL', 'ftp://host.com')).toMatch(
      /http o https/,
    );
    expect(
      validarUrlIntegracion('URL', 'http://172.28.19.162:50000/RESTAdapter'),
    ).toBeNull();
    process.env.INTEGRACIONES_HOSTS_PERMITIDOS =
      'svfpviewer.sanvicentefundacion.com';
    expect(validarUrlIntegracion('URL', 'https://otro.com/x')).toMatch(
      /servidores permitidos/,
    );
  });

  it('rechaza claves que no pertenecen a la integración', async () => {
    const { servicio } = preparar({});
    await expect(
      servicio.actualizar('labcore', { XERO_CLAVE: 'x' }, { id: 'u1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('no guarda contraseñas si no hay llave de cifrado', async () => {
    delete process.env.PARAMETROS_CLAVE_CIFRADO;
    const { servicio, guardadas } = preparar({});
    await expect(
      servicio.actualizar(
        'labcore',
        { LABCORE_PASSWORD: 'secreta' },
        { id: 'u1' },
      ),
    ).rejects.toThrow(BadRequestException);
    expect(guardadas).toHaveLength(0);
  });

  it('cambiar el servidor exige volver a ingresar la contraseña (no se puede desviar las credenciales)', async () => {
    const { servicio, guardadas } = preparar({
      LABCORE_API_URL: 'https://labcore.hospital.com',
      LABCORE_PASSWORD: 'secreta',
    });
    await expect(
      servicio.actualizar(
        'labcore',
        { LABCORE_API_URL: 'https://atacante.com' },
        { id: 'u1' },
      ),
    ).rejects.toThrow(/debe ingresar de nuevo: Contraseña/);
    expect(guardadas).toHaveLength(0);
  });

  it('guarda cifrado y audita sin exponer el secreto', async () => {
    const { servicio, guardadas, invalidar } = preparar({
      LABCORE_API_URL: 'https://labcore.hospital.com',
      LABCORE_PASSWORD: 'vieja',
    });
    await servicio.actualizar(
      'labcore',
      {
        LABCORE_API_URL: 'https://labcore2.hospital.com',
        LABCORE_PASSWORD: 'nueva-secreta',
      },
      { id: 'u1', correoElectronico: 'admin@clinica.com' },
      '10.0.0.1',
    );
    const parametro = guardadas.find(
      (f) => f.clave === 'LABCORE_PASSWORD' && 'esSecreto' in f,
    )!;
    expect(parametro.esSecreto).toBe(true);
    expect(String(parametro.valor)).not.toContain('nueva-secreta');
    const auditoria = guardadas.find(
      (f) => f.clave === 'LABCORE_PASSWORD' && 'accion' in f,
    )!;
    expect(auditoria.valorNuevo).toBe('********');
    expect(auditoria.valorAnterior).toBe('********');
    expect(JSON.stringify(guardadas)).not.toContain('nueva-secreta');
    expect(invalidar).toHaveBeenCalledWith('t1');
  });
});
