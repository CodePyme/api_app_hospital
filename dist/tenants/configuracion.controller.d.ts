import { TenantService } from './tenant.service';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';
export declare class ConfiguracionController {
    private readonly tenantService;
    constructor(tenantService: TenantService);
    obtenerConfiguracion(req: any): Promise<{
        exito: boolean;
        mensaje: string;
        datos: {
            nombreEntidad: any;
            logoUrl: any;
            colorPrimario: any;
            colorSecundario: any;
        };
    }>;
    actualizarConfiguracion(req: any, dto: ActualizarConfiguracionDto): Promise<{
        exito: boolean;
        mensaje: string;
        datos: {
            nombreEntidad: string;
            logoUrl: string;
            colorPrimario: string;
            colorSecundario: string;
        };
    }>;
}
