"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LIMITE_MAXIMO_PAGINA = void 0;
exports.normalizarPaginacion = normalizarPaginacion;
exports.LIMITE_MAXIMO_PAGINA = 100;
function normalizarPaginacion(pagina, limite, limitePorDefecto = 10) {
    const paginaNumero = parseInt(String(pagina ?? ''), 10);
    const limiteNumero = parseInt(String(limite ?? ''), 10);
    return {
        pagina: Number.isFinite(paginaNumero) && paginaNumero > 0 ? paginaNumero : 1,
        limite: Math.min(exports.LIMITE_MAXIMO_PAGINA, Number.isFinite(limiteNumero) && limiteNumero > 0
            ? limiteNumero
            : limitePorDefecto),
    };
}
//# sourceMappingURL=paginacion.util.js.map