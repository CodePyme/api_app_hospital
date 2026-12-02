import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { GuardJwtAutenticacion } from '../common/guards/jwt-autenticacion.guard';
import { PermisosGuard } from '../common/guards/permisos.guard';
import { RequierePermisos } from '../common/decorators/permisos.decorator';
import {
  ImagenesDiagnosticasService,
  UsuarioSesionImagenes,
} from './imagenes-diagnosticas.service';
import { SolicitarVisorImagenesDto } from './dto/solicitar-visor-imagenes.dto';

@Controller('imagenes-diagnosticas')
@UseGuards(GuardJwtAutenticacion, PermisosGuard)
export class ImagenesDiagnosticasController {
  constructor(
    private readonly imagenesDiagnosticasService: ImagenesDiagnosticasService,
  ) {}

  /**
   * POST /imagenes-diagnosticas/visor
   * Genera un ticket de un solo uso en Agfa Xero y devuelve la URL del visor para el
   * paciente autenticado (todos sus estudios, o uno solo si se envía numeroAcceso).
   *
   * @param req Petición con el usuario autenticado.
   * @param dto Número de acceso opcional del estudio.
   * @returns URL del visor y vigencia del ticket.
   * @author calvarez
   * Seguridad: JWT + permiso, máximo 10 tickets por minuto por IP y respuesta no cacheable
   * (la URL contiene un ticket de acceso a información clínica).
   */
  @Post('visor')
  @HttpCode(HttpStatus.OK)
  @RequierePermisos('imagenes.ver')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  async generarAccesoVisor(
    @Req() req: Request,
    @Body() dto: SolicitarVisorImagenesDto,
  ) {
    return this.imagenesDiagnosticasService.generarAccesoVisor(
      req.user as UsuarioSesionImagenes,
      dto.numeroAcceso,
    );
  }
}
