import { DefinicionParametro } from '../constantes/catalogo-parametros';
export declare function validarValorParametro(definicion: DefinicionParametro, valor: string): string | null;
export declare function validarUrlIntegracion(etiqueta: string, valor: string): string | null;
export declare function origenDeUrl(valor: string | undefined | null): string | null;
