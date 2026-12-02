import type { Request } from 'express';
import { ImagenesDiagnosticasService } from './imagenes-diagnosticas.service';
import { SolicitarVisorImagenesDto } from './dto/solicitar-visor-imagenes.dto';
export declare class ImagenesDiagnosticasController {
    private readonly imagenesDiagnosticasService;
    constructor(imagenesDiagnosticasService: ImagenesDiagnosticasService);
    generarAccesoVisor(req: Request, dto: SolicitarVisorImagenesDto): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<import("./services/integracion-xero.service").ResultadoVisorXero>>;
}
