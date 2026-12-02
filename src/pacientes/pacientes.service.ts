import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Inject,
  Scope,
  Logger,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';
import { Paciente } from './entities/paciente.entity';
import { CrearPacienteDto } from './dto/crear-paciente.dto';
import { ActualizarPacienteDto } from './dto/actualizar-paciente.dto';
import { RespuestaApi, RespuestaPaginada } from '../common/interfaces/respuesta-api.interface';
import { IntegracionHospitalService } from '../autenticacion/services/integracion-hospital.service';

@Injectable({ scope: Scope.REQUEST })
export class PacientesService {
  private readonly logger = new Logger(PacientesService.name);

  constructor(
    @Inject(REQUEST) private readonly request: Request,
    private readonly integracionHospitalService: IntegracionHospitalService,
  ) {}

  private get repositorioPaciente() {
    return this.request.tenantConexion!.getRepository(Paciente);
  }

  async crearPaciente(crearPacienteDto: CrearPacienteDto): Promise<RespuestaApi<Paciente>> {
    const pacienteExistente = await this.repositorioPaciente.findOne({
      where: { numeroDocumento: crearPacienteDto.numeroDocumento },
    });

    if (pacienteExistente) {
      throw new ConflictException(
        `Ya existe un paciente con el documento ${crearPacienteDto.numeroDocumento}`,
      );
    }

    const nuevoPaciente = this.repositorioPaciente.create(crearPacienteDto);
    const pacienteGuardado = await this.repositorioPaciente.save(nuevoPaciente);

    return {
      exito: true,
      mensaje: 'Paciente creado exitosamente',
      datos: pacienteGuardado,
    };
  }

  async obtenerTodosPacientes(
    pagina = 1,
    limite = 10,
  ): Promise<RespuestaPaginada<Paciente>> {
    const salto = (pagina - 1) * limite;

    const [listaPacientes, total] = await this.repositorioPaciente.findAndCount({
      order: { creadoEn: 'DESC' },
      skip: salto,
      take: limite,
    });

    return {
      exito: true,
      mensaje: 'Lista de pacientes obtenida exitosamente',
      datos: listaPacientes,
      total,
      pagina,
      limite,
      totalPaginas: Math.ceil(total / limite),
    };
  }

  async obtenerPacientePorId(id: string): Promise<RespuestaApi<Paciente>> {
    const paciente = await this.repositorioPaciente.findOne({
      where: { id },
      relations: { citas: true },
    });

    if (!paciente) {
      throw new NotFoundException(`Paciente con ID ${id} no encontrado`);
    }

    return {
      exito: true,
      mensaje: 'Paciente obtenido exitosamente',
      datos: paciente,
    };
  }

  async actualizarPaciente(
    id: string,
    actualizarPacienteDto: ActualizarPacienteDto,
  ): Promise<RespuestaApi<Paciente>> {
    const respuesta = await this.obtenerPacientePorId(id);
    const paciente = respuesta.datos!;

    if (
      actualizarPacienteDto.numeroDocumento &&
      actualizarPacienteDto.numeroDocumento !== paciente.numeroDocumento
    ) {
      const documentoDuplicado = await this.repositorioPaciente.findOne({
        where: { numeroDocumento: actualizarPacienteDto.numeroDocumento },
      });

      if (documentoDuplicado) {
        throw new ConflictException(
          `Ya existe un paciente con el documento ${actualizarPacienteDto.numeroDocumento}`,
        );
      }
    }

    Object.assign(paciente, actualizarPacienteDto);
    const pacienteActualizado = await this.repositorioPaciente.save(paciente);

    return {
      exito: true,
      mensaje: 'Paciente actualizado exitosamente',
      datos: pacienteActualizado,
    };
  }

  async eliminarPaciente(id: string): Promise<RespuestaApi<null>> {
    const respuesta = await this.obtenerPacientePorId(id);
    const paciente = respuesta.datos!;
    await this.repositorioPaciente.remove(paciente);

    return {
      exito: true,
      mensaje: 'Paciente eliminado exitosamente',
    };
  }

  /**
   * Obtiene el perfil demográfico completo del paciente autenticado directamente desde SAP PO
   */
  async obtenerMiPerfil(usuario: any): Promise<RespuestaApi<any>> {
    let tipoDocumento = usuario?.tipoDocumento;
    let numeroDocumento = usuario?.numeroDocumento;

    if (!numeroDocumento) {
      const paciente = await this.repositorioPaciente.findOne({
        where: [
          { correoElectronico: usuario?.correoElectronico },
          { id: usuario?.pacienteId },
        ],
      });
      if (paciente) {
        tipoDocumento = paciente.tipoDocumento;
        numeroDocumento = paciente.numeroDocumento;
      }
    }

    if (!numeroDocumento) {
      throw new NotFoundException('No se encontró el documento del paciente asociado a esta sesión.');
    }

    try {
      const pacienteSap = await this.integracionHospitalService.consultarDatosDemograficos({
        tipoDocumento: tipoDocumento || 'CC',
        numeroDocumento,
        fechaNacimiento: '',
      });

      if (pacienteSap) {
        return {
          exito: true,
          mensaje: 'Datos demográficos obtenidos desde SAP PO',
          datos: pacienteSap,
        };
      }
    } catch (e: any) {
      this.logger.warn(`No fue posible refrescar desde SAP PO: ${e.message}`);
    }

    const pacienteDb = await this.repositorioPaciente.findOne({
      where: [{ numeroDocumento }, { correoElectronico: usuario?.correoElectronico }],
    });

    return {
      exito: true,
      mensaje: 'Datos del paciente recuperados',
      datos: pacienteDb || usuario,
    };
  }

  /**
   * Consulta los datos demográficos y clínicos asociados a un episodio en SAP PO
   */
  async consultarPorEpisodio(episodio: string): Promise<RespuestaApi<any>> {
    const pacienteSap = await this.integracionHospitalService.consultarPorEpisodio({ episodio });
    return {
      exito: true,
      mensaje: `Datos del paciente recuperados para el episodio ${episodio}`,
      datos: {
        ...pacienteSap,
        episodio,
      },
    };
  }

  /**
   * Busca pacientes por nombre, apellido, documento o correo.
   *
   * @param termino Texto a buscar (mínimo 3 caracteres).
   * @returns Hasta 50 pacientes coincidentes.
   * @modified calvarez 2026-12-01 - Término mínimo, comodines escapados y máximo 50 resultados
   *   (antes un término vacío devolvía toda la base de pacientes).
   */
  async buscarPacientes(termino: string): Promise<RespuestaApi<Paciente[]>> {
    const terminoLimpio = String(termino ?? '').trim().slice(0, 100);
    if (terminoLimpio.length < 3) {
      throw new BadRequestException('El término de búsqueda debe tener al menos 3 caracteres.');
    }
    const patron = `%${terminoLimpio.replace(/[\\%_]/g, (caracter) => `\\${caracter}`)}%`;
    const resultados = await this.repositorioPaciente
      .createQueryBuilder('paciente')
      .where('paciente.nombres ILIKE :patron', { patron })
      .orWhere('paciente.apellidos ILIKE :patron', { patron })
      .orWhere('paciente.numeroDocumento ILIKE :patron', { patron })
      .orWhere('paciente.correoElectronico ILIKE :patron', { patron })
      .orderBy('paciente.apellidos', 'ASC')
      .take(50)
      .getMany();

    return {
      exito: true,
      mensaje: `Se encontraron ${resultados.length} resultado(s)`,
      datos: resultados,
    };
  }
}
