export declare const LIMITE_MAXIMO_PAGINA = 100;
export declare function normalizarPaginacion(pagina?: string | number, limite?: string | number, limitePorDefecto?: number): {
    pagina: number;
    limite: number;
};
