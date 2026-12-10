"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.esEntornoDesarrollo = esEntornoDesarrollo;
exports.esDominioLocal = esDominioLocal;
exports.obtenerCorreoOverride = obtenerCorreoOverride;
function esEntornoDesarrollo() {
    const entorno = (process.env.ENTORNO ?? '').trim().toLowerCase();
    return ['development', 'desarrollo', 'local'].includes(entorno);
}
function esDominioLocal(dominio) {
    const valor = (dominio ?? '').trim().toLowerCase();
    return (valor === 'localhost' ||
        valor === '127.0.0.1' ||
        valor === '::1' ||
        valor === '[::1]' ||
        valor.endsWith('.localhost'));
}
function obtenerCorreoOverride(valorConfigurado) {
    const correo = (valorConfigurado ?? '').trim();
    if (!correo || !esEntornoDesarrollo())
        return undefined;
    return correo;
}
//# sourceMappingURL=entorno.util.js.map