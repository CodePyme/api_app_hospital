import { DefinicionParametro } from '../constantes/catalogo-parametros';
import { esEntornoDesarrollo } from '../../common/utils/entorno.util';

/**
 * Valida y normaliza el valor de un parámetro según su tipo.
 *
 * @param definicion Definición del parámetro en el catálogo.
 * @param valor Valor recibido.
 * @returns Mensaje de error, o null si es válido.
 * @author calvarez
 */
export function validarValorParametro(
  definicion: DefinicionParametro,
  valor: string,
): string | null {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    return `${definicion.etiqueta}: no puede estar vacío.`;
  }
  if (valor.length > 500)
    return `${definicion.etiqueta}: máximo 500 caracteres.`;
  // Sin caracteres de control (evita inyección de cabeceras en las peticiones salientes)
  if (
    [...valor].some(
      (caracter) =>
        caracter.charCodeAt(0) < 32 || caracter.charCodeAt(0) === 127,
    )
  )
    return `${definicion.etiqueta}: contiene caracteres no permitidos.`;

  switch (definicion.tipo) {
    case 'numero': {
      if (!/^\d+$/.test(valor.trim()))
        return `${definicion.etiqueta}: debe ser un número entero.`;
      const numero = Number(valor);
      if (definicion.minimo !== undefined && numero < definicion.minimo) {
        return `${definicion.etiqueta}: mínimo ${definicion.minimo}.`;
      }
      if (definicion.maximo !== undefined && numero > definicion.maximo) {
        return `${definicion.etiqueta}: máximo ${definicion.maximo}.`;
      }
      return null;
    }
    case 'url':
      return validarUrlIntegracion(definicion.etiqueta, valor.trim());
    default:
      return null;
  }
}

/**
 * Valida una URL de integración: http/https, sin credenciales embebidas y, fuera de desarrollo,
 * sin destinos locales o de metadatos de la nube (SSRF). Si INTEGRACIONES_HOSTS_PERMITIDOS está
 * configurada, el host debe estar en esa lista.
 *
 * @param etiqueta Nombre del parámetro para el mensaje.
 * @param valor URL a validar.
 * @returns Mensaje de error, o null si es válida.
 * @author calvarez
 */
export function validarUrlIntegracion(
  etiqueta: string,
  valor: string,
): string | null {
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    return `${etiqueta}: no es una URL válida.`;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    return `${etiqueta}: debe usar http o https.`;
  if (url.username || url.password)
    return `${etiqueta}: no debe incluir usuario ni contraseña en la URL.`;

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!esEntornoDesarrollo()) {
    const local =
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      /^127\./.test(host) ||
      /^169\.254\./.test(host) ||
      host === 'metadata.google.internal';
    if (local) return `${etiqueta}: el destino no está permitido.`;
  }

  const permitidos = (process.env.INTEGRACIONES_HOSTS_PERMITIDOS ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (permitidos.length > 0 && !permitidos.includes(host)) {
    return `${etiqueta}: el servidor ${host} no está en la lista de servidores permitidos.`;
  }
  return null;
}

/**
 * Origen (protocolo + host + puerto) de una URL, para detectar cambios de destino.
 *
 * @param valor URL.
 * @returns Origen o null si no es una URL válida.
 * @author calvarez
 */
export function origenDeUrl(valor: string | undefined | null): string | null {
  if (!valor) return null;
  try {
    return new URL(valor).origin.toLowerCase();
  } catch {
    return null;
  }
}
