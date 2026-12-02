export type TipoParametro = 'url' | 'texto' | 'numero' | 'secreto';
export interface DefinicionParametro {
    clave: string;
    etiqueta: string;
    descripcion: string;
    tipo: TipoParametro;
    minimo?: number;
    maximo?: number;
}
export interface DefinicionIntegracion {
    codigo: string;
    nombre: string;
    descripcion: string;
    parametros: DefinicionParametro[];
}
export declare const CATALOGO_INTEGRACIONES: DefinicionIntegracion[];
export declare function buscarDefinicionParametro(clave: string): {
    integracion: DefinicionIntegracion;
    parametro: DefinicionParametro;
} | undefined;
