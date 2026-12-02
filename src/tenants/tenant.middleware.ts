import { esDominioLocal, esEntornoDesarrollo } from '../common/utils/entorno.util';
import {
  Injectable,
  NestMiddleware,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TenantService } from './tenant.service';
import { TenantConnectionManager } from './tenant-connection.manager';
import { ParametrosCacheService } from '../parametros-integracion/parametros-cache.service';
import { DataSource } from 'typeorm';

// Extensión de la interfaz Request de Express para incluir datos del tenant
declare global {
  namespace Express {
    interface Request {
      tenantDominio?: string;
      tenantConexion?: DataSource;
      tenant?: any;
      /** Parámetros de integración guardados en la BD del tenant (ya descifrados). */
      parametrosIntegracion?: Record<string, string>;
    }
  }
}

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TenantMiddleware.name);

  constructor(
    private readonly tenantService: TenantService,
    private readonly connectionManager: TenantConnectionManager,
    private readonly parametrosCache: ParametrosCacheService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    // Resolver el dominio del tenant:
    // 1. Header X-Tenant-Domain (siempre) — es la ÚNICA fuente confiable, porque el
    //    frontend de cada tenant vive en un dominio distinto al de esta API
    //    (ej. portalpacientesf.codepyme.io vs. apiportalpacientesf.codepyme.io).
    //    El header Host de la petición HTTP siempre es el dominio de la API, nunca
    //    el del tenant, así que NO sirve para diferenciar tenants en esta arquitectura.
    // 2. Header Host, solo como último fallback (peticiones directas al dominio de la API).
    const dominioRaw =
      (req.headers['x-tenant-domain'] as string) ||
      (req.headers['host'] as string) ||
      '';

    // Limpiar puerto del dominio (ej: "localhost:3000" → "localhost")
    const dominio = dominioRaw.split(':')[0].toLowerCase().trim();

    if (!dominio) {
      throw new NotFoundException('No se pudo determinar el tenant: dominio no proporcionado');
    }

    // Fuera de desarrollo no se aceptan tenants locales: el tenant "localhost" apunta a la BD
    // maestra y cualquiera podía alcanzarlo enviando X-Tenant-Domain: localhost.
    if (esDominioLocal(dominio) && !esEntornoDesarrollo()) {
      throw new NotFoundException('Tenant no encontrado');
    }

    this.logger.debug(`🏢 Resolviendo tenant para dominio: ${dominio}`);

    // Buscar el tenant en la base de datos maestra
    const tenant = await this.tenantService.buscarPorDominio(dominio);

    if (!tenant) {
      throw new NotFoundException('Tenant no encontrado');
    }

    if (!tenant.activo) {
      throw new NotFoundException(`El tenant para el dominio ${dominio} está inactivo`);
    }

    // Obtener o crear la conexión del tenant
    const conexion = await this.connectionManager.obtenerConexion(tenant);

    // Adjuntar al request para uso posterior en servicios/guards
    req.tenantDominio = dominio;
    req.tenantConexion = conexion;
    req.tenant = tenant;
    // Parámetros de las integraciones de esta clínica (caché de 60 s); si no hay, se usa el .env
    req.parametrosIntegracion = await this.parametrosCache.obtener(tenant.id, conexion);

    next();
  }
}
