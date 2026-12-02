import * as crypto from 'crypto';

const PREFIJO = 'v1:';

/**
 * Deriva la llave AES-256 a partir de PARAMETROS_CLAVE_CIFRADO. Sin esa variable no se pueden
 * guardar ni leer secretos desde la BD (falla cerrado: se usa el .env).
 *
 * @returns Llave de 32 bytes o null si no está configurada.
 * @author calvarez
 */
function obtenerLlave(): Buffer | null {
  const frase = (process.env.PARAMETROS_CLAVE_CIFRADO ?? '').trim();
  if (frase.length < 16) return null;
  return crypto.createHash('sha256').update(frase).digest();
}

/**
 * Indica si el cifrado de secretos está disponible.
 *
 * @returns true si PARAMETROS_CLAVE_CIFRADO está configurada (mínimo 16 caracteres).
 * @author calvarez
 */
export function cifradoDisponible(): boolean {
  return obtenerLlave() !== null;
}

/**
 * Cifra un texto con AES-256-GCM (IV aleatorio de 12 bytes + etiqueta de autenticación).
 *
 * @param texto Valor en claro.
 * @returns Texto cifrado con prefijo de versión.
 * @author calvarez
 */
export function cifrarValor(texto: string): string {
  const llave = obtenerLlave();
  if (!llave) throw new Error('PARAMETROS_CLAVE_CIFRADO no está configurada');
  const iv = crypto.randomBytes(12);
  const cifrador = crypto.createCipheriv('aes-256-gcm', llave, iv);
  const cifrado = Buffer.concat([
    cifrador.update(texto, 'utf8'),
    cifrador.final(),
  ]);
  const etiqueta = cifrador.getAuthTag();
  return PREFIJO + Buffer.concat([iv, etiqueta, cifrado]).toString('base64');
}

/**
 * Descifra un valor producido por cifrarValor.
 *
 * @param valorCifrado Texto con prefijo de versión.
 * @returns Valor en claro, o null si no se puede descifrar (llave ausente o distinta, dato alterado).
 * @author calvarez
 */
export function descifrarValor(valorCifrado: string): string | null {
  const llave = obtenerLlave();
  if (!llave || !valorCifrado?.startsWith(PREFIJO)) return null;
  try {
    const datos = Buffer.from(valorCifrado.slice(PREFIJO.length), 'base64');
    const iv = datos.subarray(0, 12);
    const etiqueta = datos.subarray(12, 28);
    const cifrado = datos.subarray(28);
    const descifrador = crypto.createDecipheriv('aes-256-gcm', llave, iv);
    descifrador.setAuthTag(etiqueta);
    return Buffer.concat([
      descifrador.update(cifrado),
      descifrador.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}
