import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';

/**
 * Guard que restringe el acceso exclusivamente al super-administrador de la plataforma.
 * El flag esSuperAdmin lo calcula la estrategia JWT (correo reservado + tenant plataforma).
 *
 * @author Cristian
 * @modified calvarez 2026-12-01 - Ya no se identifica solo por correo: con el correo en cualquier
 *   tenant se tomaba el control de todos los tenants.
 */
@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const solicitud = context.switchToHttp().getRequest();
    const usuario = solicitud.user;

    if (!usuario) {
      throw new ForbiddenException('Acceso denegado: se requiere autenticación');
    }

    if (usuario.esSuperAdmin !== true) {
      throw new ForbiddenException(
        'Acceso denegado: solo el super administrador puede gestionar los tenants',
      );
    }

    return true;
  }
}
