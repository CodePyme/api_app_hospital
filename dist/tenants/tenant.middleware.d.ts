import { NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TenantService } from './tenant.service';
import { TenantConnectionManager } from './tenant-connection.manager';
import { ParametrosCacheService } from '../parametros-integracion/parametros-cache.service';
import { DataSource } from 'typeorm';
declare global {
    namespace Express {
        interface Request {
            tenantDominio?: string;
            tenantConexion?: DataSource;
            tenant?: any;
            parametrosIntegracion?: Record<string, string>;
        }
    }
}
export declare class TenantMiddleware implements NestMiddleware {
    private readonly tenantService;
    private readonly connectionManager;
    private readonly parametrosCache;
    private readonly logger;
    constructor(tenantService: TenantService, connectionManager: TenantConnectionManager, parametrosCache: ParametrosCacheService);
    use(req: Request, res: Response, next: NextFunction): Promise<void>;
}
