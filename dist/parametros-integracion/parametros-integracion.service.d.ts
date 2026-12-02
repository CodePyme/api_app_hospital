import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { AuditoriaParametro } from './entities/auditoria-parametro.entity';
import { ParametrosCacheService } from './parametros-cache.service';
import { RespuestaApi } from '../common/interfaces/respuesta-api.interface';
export type FuenteParametro = 'bd' | 'env' | 'sin_configurar';
export interface ParametroVista {
    clave: string;
    etiqueta: string;
    descripcion: string;
    tipo: string;
    minimo?: number;
    maximo?: number;
    valor: string | null;
    configurado: boolean;
    fuente: FuenteParametro;
    actualizadoEn: Date | null;
}
export interface IntegracionVista {
    codigo: string;
    nombre: string;
    descripcion: string;
    parametros: ParametroVista[];
}
interface UsuarioSesion {
    id?: string;
    correoElectronico?: string;
}
export declare class ParametrosIntegracionService {
    private readonly request;
    private readonly configService;
    private readonly cache;
    private readonly logger;
    constructor(request: Request, configService: ConfigService, cache: ParametrosCacheService);
    private get repositorioParametro();
    private get repositorioAuditoria();
    obtener<T = string>(clave: string, defecto?: T): T;
    private valorEntorno;
    private obtenerIntegracion;
    listar(): Promise<RespuestaApi<{
        integraciones: IntegracionVista[];
        cifradoDisponible: boolean;
    }>>;
    actualizar(codigoIntegracion: string, valores: Record<string, string | null>, usuario: UsuarioSesion, ip?: string): Promise<RespuestaApi<{
        integraciones: IntegracionVista[];
        cifradoDisponible: boolean;
    }>>;
    auditoria(limite?: number): Promise<RespuestaApi<AuditoriaParametro[]>>;
}
export {};
