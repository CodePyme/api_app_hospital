import type { Request, Response } from 'express';
import { ResultadosService } from './resultados.service';
import { ConsultarOrdenesDto } from './dto/consultar-ordenes.dto';
import { ObtenerDetalleOrdenDto } from './dto/obtener-detalle-orden.dto';
import { DescargarPdfOrdenDto } from './dto/descargar-pdf-orden.dto';
export declare class ResultadosController {
    private readonly resultadosService;
    constructor(resultadosService: ResultadosService);
    obtenerOrdenesLaboratorio(req: Request, consulta: ConsultarOrdenesDto): Promise<{
        exito: boolean;
        mensaje: string;
        datos: any;
        totalRegistros: any;
        status: any;
    }>;
    obtenerDetalleOrden(req: Request, dto: ObtenerDetalleOrdenDto): Promise<{
        exito: boolean;
        mensaje: string;
        datos: any;
        status: any;
    }>;
    descargarPdf(req: Request, dto: DescargarPdfOrdenDto, res: Response): Promise<void>;
}
