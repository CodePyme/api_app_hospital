import { DataSource } from 'typeorm';
export declare class ParametrosCacheService {
    private readonly logger;
    private readonly TTL_MS;
    private readonly cache;
    obtener(idTenant: string, conexion: DataSource): Promise<Record<string, string>>;
    invalidar(idTenant: string): void;
}
