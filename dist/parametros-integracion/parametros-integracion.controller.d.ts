import type { Request } from 'express';
import { ParametrosIntegracionService } from './parametros-integracion.service';
import { ActualizarParametrosDto } from './dto/actualizar-parametros.dto';
export declare class ParametrosIntegracionController {
    private readonly parametrosService;
    constructor(parametrosService: ParametrosIntegracionService);
    listar(): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<{
        integraciones: import("./parametros-integracion.service").IntegracionVista[];
        cifradoDisponible: boolean;
    }>>;
    auditoria(limite?: string): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<import("./entities/auditoria-parametro.entity").AuditoriaParametro[]>>;
    actualizar(integracion: string, dto: ActualizarParametrosDto, req: Request): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<{
        integraciones: import("./parametros-integracion.service").IntegracionVista[];
        cifradoDisponible: boolean;
    }>>;
}
