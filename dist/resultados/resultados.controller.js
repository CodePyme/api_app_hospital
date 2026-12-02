"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResultadosController = void 0;
const common_1 = require("@nestjs/common");
const jwt_autenticacion_guard_1 = require("../common/guards/jwt-autenticacion.guard");
const permisos_guard_1 = require("../common/guards/permisos.guard");
const permisos_decorator_1 = require("../common/decorators/permisos.decorator");
const resultados_service_1 = require("./resultados.service");
const consultar_ordenes_dto_1 = require("./dto/consultar-ordenes.dto");
const obtener_detalle_orden_dto_1 = require("./dto/obtener-detalle-orden.dto");
const descargar_pdf_orden_dto_1 = require("./dto/descargar-pdf-orden.dto");
let ResultadosController = class ResultadosController {
    resultadosService;
    constructor(resultadosService) {
        this.resultadosService = resultadosService;
    }
    async obtenerOrdenesLaboratorio(req, consulta) {
        return this.resultadosService.obtenerOrdenesLaboratorio(req.user, consulta);
    }
    async obtenerDetalleOrden(req, dto) {
        return this.resultadosService.obtenerDetalleOrden(dto.internalNumber, dto.clientCode, req.user);
    }
    async descargarPdf(req, dto, res) {
        return this.resultadosService.descargarPdfOrden(dto.internalNumber, req.user, res);
    }
};
exports.ResultadosController = ResultadosController;
__decorate([
    (0, common_1.Get)(),
    (0, permisos_decorator_1.RequierePermisos)('resultados.ver'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, consultar_ordenes_dto_1.ConsultarOrdenesDto]),
    __metadata("design:returntype", Promise)
], ResultadosController.prototype, "obtenerOrdenesLaboratorio", null);
__decorate([
    (0, common_1.Post)('detalle'),
    (0, permisos_decorator_1.RequierePermisos)('resultados.ver'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, obtener_detalle_orden_dto_1.ObtenerDetalleOrdenDto]),
    __metadata("design:returntype", Promise)
], ResultadosController.prototype, "obtenerDetalleOrden", null);
__decorate([
    (0, common_1.Get)('pdf'),
    (0, permisos_decorator_1.RequierePermisos)('resultados.descargar'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, descargar_pdf_orden_dto_1.DescargarPdfOrdenDto, Object]),
    __metadata("design:returntype", Promise)
], ResultadosController.prototype, "descargarPdf", null);
exports.ResultadosController = ResultadosController = __decorate([
    (0, common_1.Controller)('resultados'),
    (0, common_1.UseGuards)(jwt_autenticacion_guard_1.GuardJwtAutenticacion, permisos_guard_1.PermisosGuard),
    __metadata("design:paramtypes", [resultados_service_1.ResultadosService])
], ResultadosController);
//# sourceMappingURL=resultados.controller.js.map