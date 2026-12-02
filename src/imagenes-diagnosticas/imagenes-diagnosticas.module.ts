import { Module } from '@nestjs/common';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { ImagenesDiagnosticasController } from './imagenes-diagnosticas.controller';
import { ImagenesDiagnosticasService } from './imagenes-diagnosticas.service';
import { IntegracionXeroService } from './services/integracion-xero.service';

@Module({
  imports: [AutenticacionModule],
  controllers: [ImagenesDiagnosticasController],
  providers: [ImagenesDiagnosticasService, IntegracionXeroService],
})
export class ImagenesDiagnosticasModule {}
