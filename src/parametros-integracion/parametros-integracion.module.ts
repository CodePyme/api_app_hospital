import { Global, Module } from '@nestjs/common';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { ParametrosIntegracionController } from './parametros-integracion.controller';
import { ParametrosIntegracionService } from './parametros-integracion.service';
import { ParametrosCacheService } from './parametros-cache.service';

/**
 * Parametrización de las integraciones externas (SAP PO, Labcore, Xero) por tenant. Es global
 * para que cualquier integración pueda inyectar ParametrosIntegracionService.
 */
@Global()
@Module({
  imports: [AutenticacionModule],
  controllers: [ParametrosIntegracionController],
  providers: [ParametrosIntegracionService, ParametrosCacheService],
  exports: [ParametrosIntegracionService, ParametrosCacheService],
})
export class ParametrosIntegracionModule {}
