"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.esEntornoDesarrollo = esEntornoDesarrollo;
exports.esDominioLocal = esDominioLocal;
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
//# sourceMappingURL=entorno.util.js.map