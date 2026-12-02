import { ParametrosIntegracionService } from '../../parametros-integracion/parametros-integracion.service';
import { ConfigService } from '@nestjs/config';
export interface SolicitudTicketXero {
    identificadorPaciente: string;
    numeroAcceso?: string;
}
export interface ResultadoVisorXero {
    urlVisor: string;
    duracionSegundos: number;
    modo: 'paciente' | 'estudio';
}
export declare class IntegracionXeroService {
    private readonly configService;
    private readonly parametros;
    private readonly logger;
    private static readonly PATRON_TICKET_VALIDO;
    private static readonly PATRON_NUMERO_DOCUMENTO;
    private static readonly PATRON_TIPO_DOCUMENTO;
    private static readonly PATRON_NUMERO_ACCESO;
    constructor(configService: ConfigService, parametros: ParametrosIntegracionService);
    private obtenerVariableObligatoria;
    private obtenerVariable;
    private obtenerDuracionTicket;
    private obtenerTimeout;
    private validarUrlSegura;
    construirIdentificadorPaciente(tipoDocumento: string, numeroDocumento: string): string;
    private construirUrlTicket;
    private construirUrlVisor;
    generarAccesoVisor(solicitud: SolicitudTicketXero): Promise<ResultadoVisorXero>;
}
