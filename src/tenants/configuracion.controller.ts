import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { TenantService } from './tenant.service';
import { GuardJwtAutenticacion } from '../common/guards/jwt-autenticacion.guard';
import { PermisosGuard } from '../common/guards/permisos.guard';
import { RequierePermisos } from '../common/decorators/permisos.decorator';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';

@Controller('configuracion')
export class ConfiguracionController {
  constructor(private readonly tenantService: TenantService) {}

  /**
   * Obtener configuración pública del tenant actual.
   * No requiere token de autenticación.
   * GET /api/v1/configuracion
   */
  @Get()
  async obtenerConfiguracion(@Req() req: any) {
    // El tenant ya fue resuelto por TenantMiddleware
    const tenant = req.tenant;
    
    return {
      exito: true,
      mensaje: 'Configuración obtenida',
      datos: {
        nombreEntidad: tenant.nombreEntidad,
        logoUrl: tenant.logoUrl,
        colorPrimario: tenant.colorPrimario,
        colorSecundario: tenant.colorSecundario,
      },
    };
  }

  /**
   * Actualizar la configuración del tenant actual.
   * PATCH /api/v1/configuracion
   *
   * @param req Petición con el tenant resuelto.
   * @param dto Datos de personalización validados.
   * @returns Configuración actualizada.
   * @author Cristian
   * @modified calvarez 2026-12-01 - Permiso configuracion.editar (antes se comparaba el enum de rol a
   *   mano y respondía 200) y DTO validado (el logo se incrusta en los correos OTP).
   */
  @Patch()
  @UseGuards(GuardJwtAutenticacion, PermisosGuard)
  @RequierePermisos('configuracion.editar')
  async actualizarConfiguracion(
    @Req() req: any,
    @Body() dto: ActualizarConfiguracionDto,
  ) {
    const tenant = req.tenant;
    
    const configuracionActualizada = await this.tenantService.actualizarBranding(tenant.id, dto);

    return {
      exito: true,
      mensaje: 'Configuración actualizada exitosamente',
      datos: {
        nombreEntidad: configuracionActualizada.nombreEntidad,
        logoUrl: configuracionActualizada.logoUrl,
        colorPrimario: configuracionActualizada.colorPrimario,
        colorSecundario: configuracionActualizada.colorSecundario,
      },
    };
  }
}
