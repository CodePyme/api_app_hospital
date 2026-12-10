import {
  BadRequestException,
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
import { RolUsuario, Usuario } from './entities/usuario.entity';

/**
 * Arma el servicio de autenticación con repositorios y dependencias simuladas.
 *
 * @param envExtra Variables de entorno simuladas adicionales.
 * @returns Servicio y dobles de prueba.
 * @author calvarez
 */
function preparar(envExtra: Record<string, string | undefined> = {}) {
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
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn((datos: unknown) => Promise.resolve(datos)),
    createQueryBuilder: jest.fn(() => constructorConsulta),
  };
  const repositorioUsuario = { findOne: jest.fn() };
  const solicitud = {
    tenant: { id: 'tenant-1' },
    tenantConexion: {
      getRepository: (entidad: unknown) =>
        entidad === Usuario ? repositorioUsuario : repositorioOtp,
    },
  } as unknown as Request;
  const configuracion = {
    get: (clave: string) =>
      clave === 'JWT_SECRETO' ? 'secreto-pruebas' : envExtra[clave],
  };
  const correoService = {
    enviarCodigoOtp: jest.fn().mockResolvedValue(undefined),
  };
  const hospital = { consultarDatosDemograficos: jest.fn() };
  const servicio = new AutenticacionService(
    solicitud,
    {} as JwtService,
    correoService as unknown as CorreoService,
    hospital as unknown as IntegracionHospitalService,
    configuracion as unknown as ConfigService,
  );
  const hashear = (codigo: string) =>
    (
      servicio as unknown as {
        hashearOtp: (t: string, n: string, c: string) => string;
      }
    ).hashearOtp('CC', '111', codigo);
  return {
    servicio,
    repositorioOtp,
    repositorioUsuario,
    ejecutarIntento,
    hospital,
    correoService,
    hashear,
  };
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

  describe('correo de envío y MAIL_OVERRIDE_DESTINATARIO', () => {
    const entornoOriginal = process.env.ENTORNO;
    const solicitudOtp = {
      tipoDocumento: 'CC',
      numeroDocumento: '111',
      fechaNacimiento: '01/01/1980',
      aceptaTratamientoDatos: true,
    };
    const datosSap = (correoElectronico: string) => ({
      nombres: 'PACIENTE',
      apellidos: 'PRUEBA',
      nombreCompleto: 'PACIENTE PRUEBA',
      tipoDocumento: 'CC',
      numeroDocumento: '111',
      fechaNacimiento: '1980-01-01',
      correoElectronico,
    });

    afterEach(() => {
      process.env.ENTORNO = entornoOriginal;
    });

    it('en desarrollo envía al override aunque SAP devuelva el correo vacío', async () => {
      process.env.ENTORNO = 'development';
      const { servicio, repositorioOtp, hospital, correoService } = preparar({
        MAIL_OVERRIDE_DESTINATARIO: 'pruebas@ejemplo.com',
      });
      repositorioOtp.count.mockResolvedValue(0);
      hospital.consultarDatosDemograficos.mockResolvedValue(datosSap(''));

      const respuesta = await servicio.solicitarOtp(solicitudOtp);

      expect(respuesta.exito).toBe(true);
      expect(correoService.enviarCodigoOtp).toHaveBeenCalledWith(
        expect.objectContaining({ destinatario: 'pruebas@ejemplo.com' }),
      );
    });

    it('en desarrollo guarda en el OTP el correo real del paciente, no el de override', async () => {
      process.env.ENTORNO = 'development';
      const { servicio, repositorioOtp, hospital, correoService } = preparar({
        MAIL_OVERRIDE_DESTINATARIO: 'pruebas@ejemplo.com',
      });
      repositorioOtp.count.mockResolvedValue(0);
      hospital.consultarDatosDemograficos.mockResolvedValue(
        datosSap('paciente@ejemplo.com'),
      );

      await servicio.solicitarOtp(solicitudOtp);

      expect(repositorioOtp.create).toHaveBeenCalledWith(
        expect.objectContaining({ correo: 'paciente@ejemplo.com' }),
      );
      expect(correoService.enviarCodigoOtp).toHaveBeenCalledWith(
        expect.objectContaining({ destinatario: 'pruebas@ejemplo.com' }),
      );
    });

    it('en producción ignora el override y rechaza si SAP devuelve el correo vacío', async () => {
      process.env.ENTORNO = 'production';
      const { servicio, repositorioOtp, hospital, correoService } = preparar({
        MAIL_OVERRIDE_DESTINATARIO: 'pruebas@ejemplo.com',
      });
      repositorioOtp.count.mockResolvedValue(0);
      hospital.consultarDatosDemograficos.mockResolvedValue(datosSap(''));

      await expect(servicio.solicitarOtp(solicitudOtp)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(correoService.enviarCodigoOtp).not.toHaveBeenCalled();
    });

    it('en producción envía al correo del paciente aunque haya override configurado', async () => {
      process.env.ENTORNO = 'production';
      const { servicio, repositorioOtp, hospital, correoService } = preparar({
        MAIL_OVERRIDE_DESTINATARIO: 'pruebas@ejemplo.com',
      });
      repositorioOtp.count.mockResolvedValue(0);
      hospital.consultarDatosDemograficos.mockResolvedValue(
        datosSap('paciente@ejemplo.com'),
      );

      await servicio.solicitarOtp(solicitudOtp);

      expect(correoService.enviarCodigoOtp).toHaveBeenCalledWith(
        expect.objectContaining({ destinatario: 'paciente@ejemplo.com' }),
      );
    });

    it('rechaza si SAP devuelve el correo vacío y no hay override', async () => {
      process.env.ENTORNO = 'development';
      const { servicio, repositorioOtp, hospital } = preparar();
      repositorioOtp.count.mockResolvedValue(0);
      hospital.consultarDatosDemograficos.mockResolvedValue(datosSap(''));

      await expect(servicio.solicitarOtp(solicitudOtp)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  it('la clave dinámica no abre sesión si el correo pertenece a una cuenta del personal', async () => {
    const {
      servicio,
      repositorioOtp,
      repositorioUsuario,
      ejecutarIntento,
      hashear,
    } = preparar();
    repositorioOtp.findOne.mockResolvedValue({
      ...registroBase,
      codigo: hashear('123456'),
      correo: 'personal@ejemplo.com',
      intentos: 1,
      maxIntentos: 3,
    });
    ejecutarIntento.mockResolvedValue({ affected: 1, raw: [] });
    repositorioOtp.update.mockResolvedValue({ affected: 1 });
    repositorioUsuario.findOne.mockResolvedValue({
      id: 'u-1',
      correoElectronico: 'personal@ejemplo.com',
      rol: RolUsuario.ADMINISTRADOR,
    });

    await expect(
      servicio.verificarOtp({
        tipoDocumento: 'CC',
        numeroDocumento: '111',
        codigoOtp: '123456',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
