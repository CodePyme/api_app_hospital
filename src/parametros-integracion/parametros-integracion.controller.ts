import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { GuardJwtAutenticacion } from '../common/guards/jwt-autenticacion.guard';
import { PermisosGuard } from '../common/guards/permisos.guard';
import { RequierePermisos } from '../common/decorators/permisos.decorator';
import { ParametrosIntegracionService } from './parametros-integracion.service';
import { ActualizarParametrosDto } from './dto/actualizar-parametros.dto';

@Controller('parametros-integracion')
@UseGuards(GuardJwtAutenticacion, PermisosGuard)
export class ParametrosIntegracionController {
  constructor(
    private readonly parametrosService: ParametrosIntegracionService,
  ) {}

  /**
   * GET /parametros-integracion
   * Integraciones con el valor efectivo y el origen (BD, .env o sin configurar) de cada
   * parámetro. Los secretos nunca se devuelven.
   *
   * @returns Integraciones y sus parámetros.
   * @author calvarez
   */
  @Get()
  @RequierePermisos('parametros.ver')
  @Header('Cache-Control', 'no-store')
  async listar() {
    return this.parametrosService.listar();
  }

  /**
   * GET /parametros-integracion/auditoria?limite=50
   * Últimos cambios realizados a los parámetros.
   *
   * @param limite Cantidad de registros (máximo 200).
   * @returns Registros de auditoría.
   * @author calvarez
   */
  @Get('auditoria')
  @RequierePermisos('parametros.ver')
  @Header('Cache-Control', 'no-store')
  async auditoria(@Query('limite') limite?: string) {
    return this.parametrosService.auditoria(parseInt(limite ?? '50', 10) || 50);
  }

  /**
   * PUT /parametros-integracion/:integracion
   * Guarda o restablece (null) parámetros de una integración.
   *
   * @param integracion Código de la integración (ej. labcore).
   * @param dto Valores a cambiar.
   * @param req Petición con el usuario autenticado.
   * @returns Integraciones actualizadas.
   * @author calvarez
   */
  @Put(':integracion')
  @RequierePermisos('parametros.editar')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Header('Cache-Control', 'no-store')
  async actualizar(
    @Param('integracion') integracion: string,
    @Body() dto: ActualizarParametrosDto,
    @Req() req: Request,
  ) {
    const usuario: { id?: string; correoElectronico?: string } = req.user ?? {};
    return this.parametrosService.actualizar(
      integracion,
      dto.valores,
      usuario,
      req.ip,
    );
  }
}
