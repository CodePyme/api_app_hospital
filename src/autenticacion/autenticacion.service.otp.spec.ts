import {
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { JwtService } from '@nestjs/jwt';
import type { ConfigService } from '@nestjs/config';
import { AutenticacionService } from './autenticacion.service';
import type { CorreoService } from './services/correo.service';
import type { IntegracionHospitalService } from './services/integracion-hospital.service';

/**
 * Arma el servicio de autenticación con repositorios y dependencias simuladas.
 *
 * @returns Servicio y dobles de prueba.
 * @author calvarez
 */
function preparar() {
  const ejecutarIntento = jest.fn();
  const constructorConsulta = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: ejecutarIntento,
  };
  const repositorioOtp = {
    findOne: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(() => constructorConsulta),
  };
  const solicitud = {
    tenant: { id: 'tenant-1' },
    tenantConexion: { getRepository: () => repositorioOtp },
  } as unknown as Request;
  const configuracion = {
    get: (clave: string) =>
      clave === 'JWT_SECRETO' ? 'secreto-pruebas' : undefined,
  };
  const hospital = { consultarDatosDemograficos: jest.fn() };
  const servicio = new AutenticacionService(
    solicitud,
    {} as JwtService,
    {} as CorreoService,
    hospital as unknown as IntegracionHospitalService,
    configuracion as unknown as ConfigService,
  );
  const hashear = (codigo: string) =>
    (
      servicio as unknown as {
        hashearOtp: (t: string, n: string, c: string) => string;
      }
    ).hashearOtp('CC', '111', codigo);
  return { servicio, repositorioOtp, ejecutarIntento, hospital, hashear };
}

const registroBase = {
  id: 'otp-1',
  tipoDocumento: 'CC',
  numeroDocumento: '111',
  expiraEn: new Date(Date.now() + 60000),
};

describe('AutenticacionService: OTP', () => {
  it('rechaza cuando el incremento atómico no aplica (intentos agotados o código consumido)', async () => {
    const { servicio, repositorioOtp, ejecutarIntento, hashear } = preparar();
    repositorioOtp.findOne.mockResolvedValue({
      ...registroBase,
      codigo: hashear('123456'),
    });
    ejecutarIntento.mockResolvedValue({ affected: 0, raw: [] });
    await expect(
      servicio.verificarOtp({
        tipoDocumento: 'CC',
        numeroDocumento: '111',
        codigoOtp: '123456',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza un código incorrecto e informa los intentos restantes', async () => {
    const { servicio, repositorioOtp, ejecutarIntento, hashear } = preparar();
    repositorioOtp.findOne.mockResolvedValue({
      ...registroBase,
      codigo: hashear('123456'),
      // Estado releído tras el incremento atómico
      intentos: 1,
      maxIntentos: 3,
    });
    ejecutarIntento.mockResolvedValue({ affected: 1, raw: [] });
    await expect(
      servicio.verificarOtp({
        tipoDocumento: 'CC',
        numeroDocumento: '111',
        codigoOtp: '654321',
      }),
    ).rejects.toThrow('Te quedan 2 intento(s)');
  });

  it('un mismo código no abre dos sesiones (consumo atómico)', async () => {
    const { servicio, repositorioOtp, ejecutarIntento, hashear } = preparar();
    repositorioOtp.findOne.mockResolvedValue({
      ...registroBase,
      codigo: hashear('123456'),
      // Estado releído tras el incremento atómico
      intentos: 1,
      maxIntentos: 3,
    });
    ejecutarIntento.mockResolvedValue({ affected: 1, raw: [] });
    repositorioOtp.update.mockResolvedValue({ affected: 0 });
    await expect(
      servicio.verificarOtp({
        tipoDocumento: 'CC',
        numeroDocumento: '111',
        codigoOtp: '123456',
      }),
    ).rejects.toThrow('ya fue utilizada');
  });

  it('el código se guarda como hash, no en claro', () => {
    const { hashear } = preparar();
    expect(hashear('123456')).toMatch(/^[A-Za-z0-9_-]{10}$/);
    expect(hashear('123456')).not.toContain('123456');
  });

  it('limita las solicitudes de OTP por documento antes de consultar SAP', async () => {
    const { servicio, repositorioOtp, hospital } = preparar();
    repositorioOtp.count.mockResolvedValue(5);
    const promesa = servicio.solicitarOtp({
      tipoDocumento: 'CC',
      numeroDocumento: '111',
      fechaNacimiento: '1990-01-01',
      aceptaTratamientoDatos: true,
    });
    await expect(promesa).rejects.toBeInstanceOf(HttpException);
    await promesa.catch((error: HttpException) =>
      expect(error.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS),
    );
    expect(hospital.consultarDatosDemograficos).not.toHaveBeenCalled();
  });
});
