/**
 * Identificación del super administrador de la plataforma.
 *
 * El super administrador gestiona TODOS los tenants (y sus conexiones de BD), por eso no
 * basta con el correo: solo es super administrador quien tiene un correo de
 * SUPER_ADMIN_CORREOS **y** está autenticado en el tenant de la plataforma
 * (SUPER_ADMIN_TENANT, por slug o dominio). En los tenants de las clínicas esas mismas
 * cuentas son usuarios normales. Si SUPER_ADMIN_TENANT no está configurado, nadie es
 * super administrador (falla cerrado).
 */

/** Datos mínimos del tenant necesarios para la validación. */
export interface TenantIdentificable {
  slug?: string | null;
  dominio?: string | null;
}

/**
 * Normaliza un texto para comparaciones (minúsculas y sin espacios).
 *
 * @param valor Texto a normalizar.
 * @returns Texto normalizado.
 * @author calvarez
 */
function normalizar(valor?: string | null): string {
  return (valor ?? '').trim().toLowerCase();
}

/**
 * Lista de correos reservados para el super administrador (SUPER_ADMIN_CORREOS, separados por coma).
 *
 * @returns Correos normalizados.
 * @author calvarez
 */
export function obtenerCorreosSuperAdmin(): string[] {
  return (process.env.SUPER_ADMIN_CORREOS ?? '')
    .split(',')
    .map((correo) => normalizar(correo))
    .filter(Boolean);
}

/**
 * Indica si un correo está reservado para el super administrador. Las cuentas con estos
 * correos quedan protegidas (no se pueden crear, editar ni eliminar desde los tenants).
 *
 * @param correo Correo a evaluar.
 * @returns true si el correo está reservado.
 * @author calvarez
 */
export function esCorreoSuperAdmin(correo?: string | null): boolean {
  const correoNormalizado = normalizar(correo);
  return (
    Boolean(correoNormalizado) &&
    obtenerCorreosSuperAdmin().includes(correoNormalizado)
  );
}

/**
 * Indica si el tenant es el de la plataforma (SUPER_ADMIN_TENANT, por slug o dominio).
 *
 * @param tenant Tenant resuelto por el middleware.
 * @returns true si es el tenant de la plataforma.
 * @author calvarez
 */
export function esTenantPlataforma(
  tenant?: TenantIdentificable | null,
): boolean {
  const tenantPlataforma = normalizar(process.env.SUPER_ADMIN_TENANT);
  if (!tenantPlataforma || !tenant) return false;
  return (
    normalizar(tenant.slug) === tenantPlataforma ||
    normalizar(tenant.dominio) === tenantPlataforma
  );
}

/**
 * Determina si el usuario es super administrador de la plataforma: correo reservado
 * y sesión en el tenant de la plataforma.
 *
 * @param correo Correo del usuario autenticado.
 * @param tenant Tenant de la petición.
 * @returns true si es super administrador.
 * @author calvarez
 */
export function esSuperAdminPlataforma(
  correo: string | null | undefined,
  tenant: TenantIdentificable | null | undefined,
): boolean {
  return esCorreoSuperAdmin(correo) && esTenantPlataforma(tenant);
}
