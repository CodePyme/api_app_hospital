import { normalizarPaginacion } from '../common/utils/paginacion.util';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { PacientesService } from './pacientes.service';
import { CrearPacienteDto } from './dto/crear-paciente.dto';
import { ActualizarPacienteDto } from './dto/actualizar-paciente.dto';
import { GuardJwtAutenticacion } from '../common/guards/jwt-autenticacion.guard';
import { PermisosGuard } from '../common/guards/permisos.guard';
import { RequierePermisos } from '../common/decorators/permisos.decorator';

// Acceso por permisos (no por enum de rol): el rol paciente no tiene permisos pacientes.*
@UseGuards(GuardJwtAutenticacion, PermisosGuard)
@Controller('pacientes')
export class PacientesController {
  constructor(private readonly pacientesService: PacientesService) {}

  @RequierePermisos('pacientes.crear')
  @Post()
  async crearPaciente(@Body() crearPacienteDto: CrearPacienteDto) {
    return this.pacientesService.crearPaciente(crearPacienteDto);
  }

  @RequierePermisos('pacientes.ver')
  @Get()
  async obtenerTodosPacientes(
    @Query('pagina') pagina?: string,
    @Query('limite') limite?: string,
  ) {
    const paginacion = normalizarPaginacion(pagina, limite);
    return this.pacientesService.obtenerTodosPacientes(paginacion.pagina, paginacion.limite);
  }

  @RequierePermisos('pacientes.ver')
  @Get('buscar')
  async buscarPacientes(@Query('termino') termino: string) {
    return this.pacientesService.buscarPacientes(termino);
  }

  // Autoconsulta: el propio paciente autenticado consulta sus datos. Sin restricción de rol.
  @Get('mi-perfil')
  async obtenerMiPerfil(@Req() req: Request) {
    return this.pacientesService.obtenerMiPerfil(req.user);
  }

  @RequierePermisos('pacientes.ver')
  @Get('episodio/:episodio')
  async consultarPorEpisodio(@Param('episodio') episodio: string) {
    return this.pacientesService.consultarPorEpisodio(episodio);
  }

  @RequierePermisos('pacientes.ver')
  @Get(':id')
  async obtenerPacientePorId(@Param('id') id: string) {
    return this.pacientesService.obtenerPacientePorId(id);
  }

  @RequierePermisos('pacientes.editar')
  @Patch(':id')
  async actualizarPaciente(
    @Param('id') id: string,
    @Body() actualizarPacienteDto: ActualizarPacienteDto,
  ) {
    return this.pacientesService.actualizarPaciente(id, actualizarPacienteDto);
  }

  @RequierePermisos('pacientes.eliminar')
  @Delete(':id')
  async eliminarPaciente(@Param('id') id: string) {
    return this.pacientesService.eliminarPaciente(id);
  }
}
