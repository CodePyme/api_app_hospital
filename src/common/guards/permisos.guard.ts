import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISOS_KEY } from '../decorators/permisos.decorator';

@Injectable()
export class PermisosGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const permisosRequeridos = this.reflector.getAllAndOverride<string[]>(PERMISOS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!permisosRequeridos || permisosRequeridos.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      throw new ForbiddenException('No tienes permisos para acceder a este recurso.');
    }

    // Permisos asignados al usuario (directos + rol)
    const permisosUsuario: string[] = Array.isArray(user.permisos) ? user.permisos : [];

    // Si tiene el comodín '*' tiene todos los permisos
    if (permisosUsuario.includes('*')) {
      return true;
    }

    // Comprobar si el usuario tiene al menos uno de los permisos requeridos
    const tienePermiso = permisosRequeridos.some((p) => permisosUsuario.includes(p));

    // Sin excepciones por correo ni por enum de rol: el acceso sale solo de los permisos
    // calculados en el servidor (el super admin recibe '*' en la estrategia JWT).
    if (!tienePermiso) {
      throw new ForbiddenException(
        `Permiso denegado. Se requiere alguno de los siguientes permisos: ${permisosRequeridos.join(', ')}`,
      );
    }

    return true;
  }
}
