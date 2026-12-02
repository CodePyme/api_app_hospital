import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermisosGuard } from './permisos.guard';

/**
 * Crea un contexto de ejecución con el usuario y los permisos requeridos indicados.
 *
 * @param usuario Usuario autenticado simulado.
 * @param requeridos Permisos exigidos por la ruta.
 * @returns Guard y contexto listos para evaluar.
 * @author calvarez
 */
function preparar(usuario: Record<string, unknown>, requeridos: string[]) {
  const reflector = {
    getAllAndOverride: () => requeridos,
  } as unknown as Reflector;
  const contexto = {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => ({ user: usuario }) }),
  } as unknown as ExecutionContext;
  return { guard: new PermisosGuard(reflector), contexto };
}

describe('PermisosGuard', () => {
  it('no deja pasar por correo de super admin sin el permiso', () => {
    const { guard, contexto } = preparar(
      { correoElectronico: 'admin@codepyme.com', permisos: [] },
      ['tenants.ver'],
    );
    expect(() => guard.canActivate(contexto)).toThrow(ForbiddenException);
  });

  it('no deja pasar por enum de rol administrador sin el permiso', () => {
    const { guard, contexto } = preparar(
      { rol: 'administrador', permisos: ['dashboard.ver'] },
      ['usuarios.editar'],
    );
    expect(() => guard.canActivate(contexto)).toThrow(ForbiddenException);
  });

  it('deja pasar con el permiso o con el comodín calculado por el servidor', () => {
    expect(
      preparar({ permisos: ['usuarios.editar'] }, [
        'usuarios.editar',
      ]).guard.canActivate(
        preparar({ permisos: ['usuarios.editar'] }, ['usuarios.editar'])
          .contexto,
      ),
    ).toBe(true);
    const { guard, contexto } = preparar({ permisos: ['*'] }, [
      'usuarios.editar',
    ]);
    expect(guard.canActivate(contexto)).toBe(true);
  });
});
