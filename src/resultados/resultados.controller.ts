import {
  Body,
  Controller,
  Get,
  Header,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { GuardJwtAutenticacion } from '../common/guards/jwt-autenticacion.guard';
import { PermisosGuard } from '../common/guards/permisos.guard';
import { RequierePermisos } from '../common/decorators/permisos.decorator';
import { ResultadosService } from './resultados.service';
import { ConsultarOrdenesDto } from './dto/consultar-ordenes.dto';
import { ObtenerDetalleOrdenDto } from './dto/obtener-detalle-orden.dto';
import { DescargarPdfOrdenDto } from './dto/descargar-pdf-orden.dto';

// Resultados clínicos: JWT + permiso en todas las rutas y respuestas no cacheables.
@Controller('resultados')
@UseGuards(GuardJwtAutenticacion, PermisosGuard)
export class ResultadosController {
  constructor(private readonly resultadosService: ResultadosService) {}

  /**
   * GET /resultados
   * Obtiene la lista de órdenes de laboratorio para el paciente autenticado
   *
   * @modified calvarez 2026-12-01 - Permiso resultados.ver, DTO de consulta y no-store.
   */
  @Get()
  @RequierePermisos('resultados.ver')
  @Header('Cache-Control', 'no-store')
  async obtenerOrdenesLaboratorio(
    @Req() req: Request,
    @Query() consulta: ConsultarOrdenesDto,
  ) {
    return this.resultadosService.obtenerOrdenesLaboratorio(req.user, consulta);
  }

  /**
   * POST /resultados/detalle
   * Obtiene los estudios, analitos y ruta PDF para una orden específica
   *
   * @modified calvarez 2026-12-01 - Permiso resultados.ver, DTO validado y no-store.
   */
  @Post('detalle')
  @RequierePermisos('resultados.ver')
  @Header('Cache-Control', 'no-store')
  async obtenerDetalleOrden(
    @Req() req: Request,
    @Body() dto: ObtenerDetalleOrdenDto,
  ) {
    return this.resultadosService.obtenerDetalleOrden(
      dto.internalNumber,
      dto.clientCode,
      req.user,
    );
  }

  /**
   * GET /resultados/pdf?internalNumber=...
   * Entrega el PDF del resultado de una orden propia (ya no acepta URLs del cliente).
   *
   * @modified calvarez 2026-12-01 - Recibe el número de orden en vez de una URL (SSRF/IDOR) y exige
   *   resultados.descargar.
   */
  @Get('pdf')
  @RequierePermisos('resultados.descargar')
  async descargarPdf(
    @Req() req: Request,
    @Query() dto: DescargarPdfOrdenDto,
    @Res() res: Response,
  ) {
    return this.resultadosService.descargarPdfOrden(
      dto.internalNumber,
      req.user,
      res,
    );
  }
}
