"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validarValorParametro = validarValorParametro;
exports.validarUrlIntegracion = validarUrlIntegracion;
exports.origenDeUrl = origenDeUrl;
const entorno_util_1 = require("../../common/utils/entorno.util");
function validarValorParametro(definicion, valor) {
    if (typeof valor !== 'string' || valor.trim().length === 0) {
        return `${definicion.etiqueta}: no puede estar vacío.`;
    }
    if (valor.length > 500)
        return `${definicion.etiqueta}: máximo 500 caracteres.`;
    if ([...valor].some((caracter) => caracter.charCodeAt(0) < 32 || caracter.charCodeAt(0) === 127))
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
function validarUrlIntegracion(etiqueta, valor) {
    let url;
    try {
        url = new URL(valor);
    }
    catch {
        return `${etiqueta}: no es una URL válida.`;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
        return `${etiqueta}: debe usar http o https.`;
    if (url.username || url.password)
        return `${etiqueta}: no debe incluir usuario ni contraseña en la URL.`;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!(0, entorno_util_1.esEntornoDesarrollo)()) {
        const local = host === 'localhost' ||
            host.endsWith('.localhost') ||
            host === '0.0.0.0' ||
            host === '::1' ||
            /^127\./.test(host) ||
            /^169\.254\./.test(host) ||
            host === 'metadata.google.internal';
        if (local)
            return `${etiqueta}: el destino no está permitido.`;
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
function origenDeUrl(valor) {
    if (!valor)
        return null;
    try {
        return new URL(valor).origin.toLowerCase();
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=validacion-parametros.js.map