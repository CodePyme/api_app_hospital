import { Usuario, RolUsuario } from '../autenticacion/entities/usuario.entity';

/**
 * Permisos por defecto para roles de sistema cuando la base de datos
 * aún no ha sido poblada o no tiene relaciones creadas.
 */
const PERMISOS_DEFAULT_PACIENTE = [
  'dashboard.ver',
  'citas.ver',
  'citas.crear',
  'citas.cancelar',
  'resultados.ver',
  'resultados.descargar',
  'imagenes.ver',
  'historia.ver',
  'historia.descargar',
  'medicamentos.ver',
];

const PERMISOS_DEFAULT_MEDICO = [
  'dashboard.ver',
  'pacientes.ver',
  'pacientes.crear',
  'pacientes.editar',
  'citas.ver',
  'citas.gestionar',
  'resultados.ver',
  'resultados.descargar',
  'historia.ver',
  'historia.descargar',
  'medicamentos.ver',
];

const PERMISOS_DEFAULT_RECEPCIONISTA = [
  'dashboard.ver',
  'pacientes.ver',
  'pacientes.crear',
  'pacientes.editar',
  'citas.ver',
  'citas.crear',
  'citas.gestionar',
  'citas.cancelar',
];

/**
 * Calcula los permisos efectivos de un usuario (rol + permisos directos).
 *
 * @param usuario Usuario con rolEntidad.permisos y permisosDirectos cargados.
 * @param esSuperAdmin true si el usuario es super administrador de la plataforma
 *   (correo reservado + tenant plataforma, ver super-admin.util.ts).
 * @returns Códigos de permiso; '*' para el super administrador.
 * @author calvarez
 * @modified calvarez 2026-12-01 - El acceso total ya no se otorga por correo ni por el enum de rol
 *   de un usuario con rol asignado (escalamiento con roles personalizados).
 */
export function calcularPermisosConsolidados(
  usuario: Usuario,
  esSuperAdmin = false,
): string[] {
  const permisos = new Set<string>();

  // Super administrador de la plataforma (determinado por el servidor, nunca por el correo solo)
  if (esSuperAdmin) {
    permisos.add('*');
    return Array.from(permisos);
  }

  // Permisos del Rol asignado
  if (usuario.rolEntidad && usuario.rolEntidad.activo && Array.isArray(usuario.rolEntidad.permisos)) {
    for (const permiso of usuario.rolEntidad.permisos) {
      if (permiso && permiso.activo && permiso.codigo) {
        permisos.add(permiso.codigo);
      }
    }
  }

  // Permisos directos asignados al usuario
  if (Array.isArray(usuario.permisosDirectos)) {
    for (const permiso of usuario.permisosDirectos) {
      if (permiso && permiso.activo && permiso.codigo) {
        permisos.add(permiso.codigo);
      }
    }
  }

  // Fallbacks del enum legacy SOLO para usuarios sin rol asignado (rol_id vacío): un rol
  // personalizado sin permisos o desactivado no debe terminar con acceso total.
  if (permisos.size === 0 && !usuario.rolId) {
    if (usuario.rol === RolUsuario.ADMINISTRADOR) {
      permisos.add('*');
    } else if (usuario.rol === RolUsuario.PACIENTE) {
      PERMISOS_DEFAULT_PACIENTE.forEach((p) => permisos.add(p));
    } else if (usuario.rol === RolUsuario.MEDICO) {
      PERMISOS_DEFAULT_MEDICO.forEach((p) => permisos.add(p));
    } else if (usuario.rol === RolUsuario.RECEPCIONISTA) {
      PERMISOS_DEFAULT_RECEPCIONISTA.forEach((p) => permisos.add(p));
    }
  }

  return Array.from(permisos);
}
