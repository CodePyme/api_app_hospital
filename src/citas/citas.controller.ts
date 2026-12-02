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
import { CitasService } from './citas.service';
import { CrearCitaDto } from './dto/crear-cita.dto';
import { ActualizarCitaDto } from './dto/actualizar-cita.dto';
import { CancelarCitaDto } from './dto/cancelar-cita.dto';
import { GuardJwtAutenticacion } from '../common/guards/jwt-autenticacion.guard';
import { PermisosGuard } from '../common/guards/permisos.guard';
import { RequierePermisos } from '../common/decorators/permisos.decorator';


// Acceso por permisos (no por enum de rol). Las rutas de personal exigen citas.gestionar,
// que el rol paciente no tiene.
@UseGuards(GuardJwtAutenticacion, PermisosGuard)
@Controller('citas')
export class CitasController {
  constructor(private readonly citasService: CitasService) {}

  // Autoconsulta: el propio paciente autenticado consulta/cancela sus citas. Sin restricción de rol.
  @RequierePermisos('citas.ver')
  @Get('mis-citas')
  async obtenerMisCitas(@Req() req: Request) {
    return this.citasService.obtenerMisCitas(req.user);
  }

  @RequierePermisos('citas.cancelar')
  @Post('cancelar')
  async cancelarCitaPaciente(
    @Req() req: Request,
    @Body() cancelarCitaDto: CancelarCitaDto,
  ) {
    const ip = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.citasService.cancelarCitaPaciente(cancelarCitaDto, req.user, ip, userAgent);
  }

  @RequierePermisos('citas.gestionar')
  @Post()
  async crearCita(@Body() crearCitaDto: CrearCitaDto) {
    return this.citasService.crearCita(crearCitaDto);
  }

  // obtenerTodasLasCitas ya redirige internamente a "mis citas" cuando el usuario es paciente.
  @RequierePermisos('citas.ver')
  @Get()
  async obtenerTodasLasCitas(
    @Req() req: Request,
    @Query('pagina') pagina?: string,
    @Query('limite') limite?: string,
  ) {
    const paginacion = normalizarPaginacion(pagina, limite);
    return this.citasService.obtenerTodasLasCitas(paginacion.pagina, paginacion.limite, req.user);
  }

  @RequierePermisos('citas.gestionar')
  @Get('paciente/:pacienteId')
  async obtenerCitasPorPaciente(@Param('pacienteId') pacienteId: string) {
    return this.citasService.obtenerCitasPorPaciente(pacienteId);
  }

  @RequierePermisos('citas.gestionar')
  @Get(':id')
  async obtenerCitaPorId(@Param('id') id: string) {
    return this.citasService.obtenerCitaPorId(id);
  }

  @RequierePermisos('citas.gestionar')
  @Patch(':id')
  async actualizarCita(
    @Param('id') id: string,
    @Body() actualizarCitaDto: ActualizarCitaDto,
  ) {
    return this.citasService.actualizarCita(id, actualizarCitaDto);
  }

  @RequierePermisos('citas.gestionar')
  @Patch(':id/cancelar')
  async cancelarCita(@Param('id') id: string) {
    return this.citasService.cancelarCita(id);
  }

  @RequierePermisos('citas.eliminar')
  @Delete(':id')
  async eliminarCita(@Param('id') id: string) {
    return this.citasService.eliminarCita(id);
  }
}
