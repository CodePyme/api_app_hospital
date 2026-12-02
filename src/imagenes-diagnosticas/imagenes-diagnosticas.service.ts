import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Scope,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';
import type { FindOptionsWhere } from 'typeorm';
import { Paciente } from '../pacientes/entities/paciente.entity';
import {
  IntegracionXeroService,
  ResultadoVisorXero,
} from './services/integracion-xero.service';
import { RespuestaApi } from '../common/interfaces/respuesta-api.interface';

/**
 * Datos del usuario autenticado (req.user) que se usan para identificar al paciente.
 */
export interface UsuarioSesionImagenes {
  id?: string;
  pacienteId?: string;
  correoElectronico?: string;
  tipoDocumento?: string;
  numeroDocumento?: string;
}

@Injectable({ scope: Scope.REQUEST })
export class ImagenesDiagnosticasService {
  private readonly logger = new Logger(ImagenesDiagnosticasService.name);

  constructor(
    @Inject(REQUEST) private readonly request: Request,
    private readonly integracionXero: IntegracionXeroService,
  ) {}

  /**
   * Obtiene el tipo y número de documento del paciente en sesión. Si el token no los
   * trae, los busca en la base de datos del tenant.
   *
   * @param usuario Usuario autenticado (req.user).
   * @returns Tipo y número de documento del paciente.
   * @author calvarez
   */
  private async obtenerDocumentoPaciente(
    usuario: UsuarioSesionImagenes,
  ): Promise<{ tipoDocumento: string; numeroDocumento: string }> {
    let tipoDocumento = usuario?.tipoDocumento;
    let numeroDocumento = usuario?.numeroDocumento;

    if (!numeroDocumento && this.request?.tenantConexion) {
      try {
        const repositorioPaciente =
          this.request.tenantConexion.getRepository(Paciente);
        const condiciones: FindOptionsWhere<Paciente>[] = [];
        if (usuario?.pacienteId) condiciones.push({ id: usuario.pacienteId });
        if (usuario?.correoElectronico)
          condiciones.push({ correoElectronico: usuario.correoElectronico });
        const paciente = condiciones.length
          ? await repositorioPaciente.findOne({ where: condiciones })
          : null;
        if (paciente) {
          tipoDocumento = paciente.tipoDocumento;
          numeroDocumento = paciente.numeroDocumento;
        }
      } catch (error: unknown) {
        const detalle = error instanceof Error ? error.message : String(error);
        this.logger.warn(`No se pudo consultar el paciente en BD: ${detalle}`);
      }
    }

    if (!numeroDocumento) {
      throw new BadRequestException(
        'No se encontró el documento del paciente en la sesión actual.',
      );
    }

    return {
      tipoDocumento: tipoDocumento || 'CC',
      numeroDocumento: String(numeroDocumento),
    };
  }

  /**
   * Genera el acceso al visor Xero para el paciente autenticado. El PatientID siempre se
   * toma de la sesión (nunca del cliente), de modo que un paciente solo puede ver sus estudios.
   *
   * @param usuario Usuario autenticado (req.user).
   * @param numeroAcceso Número de acceso opcional de un estudio puntual.
   * @returns Respuesta estándar con la URL del visor.
   * @author calvarez
   */
  async generarAccesoVisor(
    usuario: UsuarioSesionImagenes,
    numeroAcceso?: string,
  ): Promise<RespuestaApi<ResultadoVisorXero>> {
    const { tipoDocumento, numeroDocumento } =
      await this.obtenerDocumentoPaciente(usuario);
    const identificadorPaciente =
      this.integracionXero.construirIdentificadorPaciente(
        tipoDocumento,
        numeroDocumento,
      );

    const datos = await this.integracionXero.generarAccesoVisor({
      identificadorPaciente,
      numeroAcceso,
    });

    // Auditoría de acceso a información clínica: quién y en qué modo (sin PII ni ticket).
    this.logger.log(
      `🩻 [AUDITORÍA] Acceso al visor Xero (${datos.modo}) generado para el usuario ${usuario?.id ?? 'desconocido'}`,
    );

    return {
      exito: true,
      mensaje: 'Acceso al visor de imágenes generado correctamente',
      datos,
    };
  }
}
