import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { Usuario } from '../entities/usuario.entity';
import { calcularPermisosConsolidados } from '../../permisos/permisos.utils';
import { esSuperAdminPlataforma } from '../../common/utils/super-admin.util';

interface CargaJwt {
  sub: string;
  tenant?: string;
  correoElectronico: string;
  rol: string;
  nombres?: string;
  apellidos?: string;
  pacienteId?: string;
  tipoDocumento?: string;
  numeroDocumento?: string;
}

@Injectable()
export class EstrategiaJwt extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    const secreto = configService.get<string>('JWT_SECRETO');
    if (!secreto) {
      throw new Error(
        'JWT_SECRETO no está configurado. Defina esta variable de entorno antes de iniciar la aplicación.',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secreto,
      passReqToCallback: true,
    });
  }

  async validate(req: Request, cargaJwt: CargaJwt): Promise<any> {
    if (!req.tenantConexion) {
      throw new UnauthorizedException('Tenant no configurado para la petición');
    }

    // El token debe haber sido emitido por el mismo tenant de la petición. Sin esto, la cabecera
    // X-Tenant-Domain permitía usar un token de un tenant en otro con el mismo UUID de usuario.
    if (!cargaJwt.tenant || cargaJwt.tenant !== req.tenant?.id) {
      throw new UnauthorizedException('La sesión no corresponde a esta entidad. Inicia sesión nuevamente.');
    }

    const repositorioUsuario = req.tenantConexion.getRepository(Usuario);
    const usuario = await repositorioUsuario.findOne({
      where: { id: cargaJwt.sub, activo: true },
      relations: { rolEntidad: { permisos: true }, permisosDirectos: true },
    });

    if (!usuario) {
      throw new UnauthorizedException('Token inválido o usuario no encontrado');
    }

    // Super admin = correo reservado + sesión en el tenant de la plataforma
    const esSuperAdmin = esSuperAdminPlataforma(usuario.correoElectronico, req.tenant);
    const permisos = calcularPermisosConsolidados(usuario, esSuperAdmin);

    return {
      ...usuario,
      permisos,
      esSuperAdmin,
      pacienteId: cargaJwt.pacienteId,
      tipoDocumento: cargaJwt.tipoDocumento,
      numeroDocumento: cargaJwt.numeroDocumento,
    };
  }
}
