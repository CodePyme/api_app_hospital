import { RolUsuario, Usuario } from '../autenticacion/entities/usuario.entity';
import { calcularPermisosConsolidados } from './permisos.utils';

/**
 * Crea un usuario de prueba con los campos usados por el cálculo de permisos.
 *
 * @param datos Campos a sobrescribir.
 * @returns Usuario de prueba.
 * @author calvarez
 */
function crearUsuario(datos: Partial<Usuario>): Usuario {
  return {
    permisosDirectos: [],
    rolEntidad: null,
    rolId: null,
    ...datos,
  } as Usuario;
}

describe('calcularPermisosConsolidados', () => {
  it('el correo admin@codepyme.com ya no otorga acceso total por sí solo', () => {
    const usuario = crearUsuario({
      correoElectronico: 'admin@codepyme.com',
      rol: RolUsuario.MEDICO,
      rolId: 'r1',
    });
    expect(calcularPermisosConsolidados(usuario)).not.toContain('*');
  });

  it('otorga acceso total solo cuando el servidor indica super admin', () => {
    expect(calcularPermisosConsolidados(crearUsuario({}), true)).toEqual(['*']);
  });

  it('un rol personalizado sin permisos (enum legacy ADMINISTRADOR) NO obtiene acceso total', () => {
    const usuario = crearUsuario({
      rol: RolUsuario.ADMINISTRADOR,
      rolId: 'rol-personalizado',
      rolEntidad: { activo: false, permisos: [] } as never,
    });
    expect(calcularPermisosConsolidados(usuario)).toEqual([]);
  });

  it('mantiene el fallback legacy para administradores sin rol asignado', () => {
    expect(
      calcularPermisosConsolidados(
        crearUsuario({ rol: RolUsuario.ADMINISTRADOR }),
      ),
    ).toEqual(['*']);
  });
});
