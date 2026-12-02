/** Límite máximo de registros por página en los listados. */
export const LIMITE_MAXIMO_PAGINA = 100;

/**
 * Normaliza página y límite recibidos por query string, acotando el límite para evitar
 * consultas masivas (descarga de toda la base de pacientes en una petición).
 *
 * @param pagina Página solicitada.
 * @param limite Registros por página solicitados.
 * @param limitePorDefecto Límite si no se envía.
 * @returns Página (>= 1) y límite (1..LIMITE_MAXIMO_PAGINA).
 * @author calvarez
 */
export function normalizarPaginacion(
  pagina?: string | number,
  limite?: string | number,
  limitePorDefecto = 10,
): { pagina: number; limite: number } {
  const paginaNumero = parseInt(String(pagina ?? ''), 10);
  const limiteNumero = parseInt(String(limite ?? ''), 10);
  return {
    pagina:
      Number.isFinite(paginaNumero) && paginaNumero > 0 ? paginaNumero : 1,
    limite: Math.min(
      LIMITE_MAXIMO_PAGINA,
      Number.isFinite(limiteNumero) && limiteNumero > 0
        ? limiteNumero
        : limitePorDefecto,
    ),
  };
}
