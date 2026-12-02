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
exports.CitasController = void 0;
const paginacion_util_1 = require("../common/utils/paginacion.util");
const common_1 = require("@nestjs/common");
const citas_service_1 = require("./citas.service");
const crear_cita_dto_1 = require("./dto/crear-cita.dto");
const actualizar_cita_dto_1 = require("./dto/actualizar-cita.dto");
const cancelar_cita_dto_1 = require("./dto/cancelar-cita.dto");
const jwt_autenticacion_guard_1 = require("../common/guards/jwt-autenticacion.guard");
const permisos_guard_1 = require("../common/guards/permisos.guard");
const permisos_decorator_1 = require("../common/decorators/permisos.decorator");
let CitasController = class CitasController {
    citasService;
    constructor(citasService) {
        this.citasService = citasService;
    }
    async obtenerMisCitas(req) {
        return this.citasService.obtenerMisCitas(req.user);
    }
    async cancelarCitaPaciente(req, cancelarCitaDto) {
        const ip = req.ip || req.socket.remoteAddress;
        const userAgent = req.headers['user-agent'];
        return this.citasService.cancelarCitaPaciente(cancelarCitaDto, req.user, ip, userAgent);
    }
    async crearCita(crearCitaDto) {
        return this.citasService.crearCita(crearCitaDto);
    }
    async obtenerTodasLasCitas(req, pagina, limite) {
        const paginacion = (0, paginacion_util_1.normalizarPaginacion)(pagina, limite);
        return this.citasService.obtenerTodasLasCitas(paginacion.pagina, paginacion.limite, req.user);
    }
    async obtenerCitasPorPaciente(pacienteId) {
        return this.citasService.obtenerCitasPorPaciente(pacienteId);
    }
    async obtenerCitaPorId(id) {
        return this.citasService.obtenerCitaPorId(id);
    }
    async actualizarCita(id, actualizarCitaDto) {
        return this.citasService.actualizarCita(id, actualizarCitaDto);
    }
    async cancelarCita(id) {
        return this.citasService.cancelarCita(id);
    }
    async eliminarCita(id) {
        return this.citasService.eliminarCita(id);
    }
};
exports.CitasController = CitasController;
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.ver'),
    (0, common_1.Get)('mis-citas'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "obtenerMisCitas", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.cancelar'),
    (0, common_1.Post)('cancelar'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, cancelar_cita_dto_1.CancelarCitaDto]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "cancelarCitaPaciente", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.gestionar'),
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [crear_cita_dto_1.CrearCitaDto]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "crearCita", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.ver'),
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('pagina')),
    __param(2, (0, common_1.Query)('limite')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "obtenerTodasLasCitas", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.gestionar'),
    (0, common_1.Get)('paciente/:pacienteId'),
    __param(0, (0, common_1.Param)('pacienteId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "obtenerCitasPorPaciente", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.gestionar'),
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "obtenerCitaPorId", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.gestionar'),
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, actualizar_cita_dto_1.ActualizarCitaDto]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "actualizarCita", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.gestionar'),
    (0, common_1.Patch)(':id/cancelar'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "cancelarCita", null);
__decorate([
    (0, permisos_decorator_1.RequierePermisos)('citas.eliminar'),
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], CitasController.prototype, "eliminarCita", null);
exports.CitasController = CitasController = __decorate([
    (0, common_1.UseGuards)(jwt_autenticacion_guard_1.GuardJwtAutenticacion, permisos_guard_1.PermisosGuard),
    (0, common_1.Controller)('citas'),
    __metadata("design:paramtypes", [citas_service_1.CitasService])
], CitasController);
//# sourceMappingURL=citas.controller.js.map