import type { Request } from 'express';
import { IntegracionXeroService, ResultadoVisorXero } from './services/integracion-xero.service';
import { RespuestaApi } from '../common/interfaces/respuesta-api.interface';
export interface UsuarioSesionImagenes {
    id?: string;
    pacienteId?: string;
    correoElectronico?: string;
    tipoDocumento?: string;
    numeroDocumento?: string;
}
export declare class ImagenesDiagnosticasService {
    private readonly request;
    private readonly integracionXero;
    private readonly logger;
    constructor(request: Request, integracionXero: IntegracionXeroService);
    private obtenerDocumentoPaciente;
    generarAccesoVisor(usuario: UsuarioSesionImagenes, numeroAcceso?: string): Promise<RespuestaApi<ResultadoVisorXero>>;
}
