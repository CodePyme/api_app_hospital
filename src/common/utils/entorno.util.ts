/**
 * Indica si la aplicación corre en un entorno de desarrollo (ENTORNO=development|desarrollo|local).
 * Todo lo que relaje la seguridad (tenant localhost, OTP en consola, CORS abierto) debe
 * condicionarse a esta función: por defecto se asume producción (falla cerrado).
 *
 * @returns true si es desarrollo.
 * @author calvarez
 */
export function esEntornoDesarrollo(): boolean {
  const entorno = (process.env.ENTORNO ?? '').trim().toLowerCase();
  return ['development', 'desarrollo', 'local'].includes(entorno);
}

/**
 * Indica si un dominio corresponde a un host local (localhost, 127.0.0.1, ::1 o *.localhost).
 *
 * @param dominio Dominio sin puerto.
 * @returns true si es local.
 * @author calvarez
 */
export function esDominioLocal(dominio: string): boolean {
  const valor = (dominio ?? '').trim().toLowerCase();
  return (
    valor === 'localhost' ||
    valor === '127.0.0.1' ||
    valor === '::1' ||
    valor === '[::1]' ||
    valor.endsWith('.localhost')
  );
}

/**
 * Devuelve el correo de redirección de pruebas (MAIL_OVERRIDE_DESTINATARIO) solo en desarrollo.
 * Fuera de desarrollo se ignora: si quedara configurado en producción, todas las claves OTP
 * llegarían a un mismo buzón y quien lo lea podría ingresar como cualquier paciente.
 *
 * @param valorConfigurado Valor de MAIL_OVERRIDE_DESTINATARIO leído de la configuración.
 * @returns Correo de redirección o undefined si no aplica.
 * @author calvarez
 */
export function obtenerCorreoOverride(
  valorConfigurado?: string | null,
): string | undefined {
  const correo = (valorConfigurado ?? '').trim();
  if (!correo || !esEntornoDesarrollo()) return undefined;
  return correo;
}
