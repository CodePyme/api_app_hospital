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
exports.ParametrosIntegracionController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const jwt_autenticacion_guard_1 = require("../common/guards/jwt-autenticacion.guard");
const permisos_guard_1 = require("../common/guards/permisos.guard");
const permisos_decorator_1 = require("../common/decorators/permisos.decorator");
const parametros_integracion_service_1 = require("./parametros-integracion.service");
const actualizar_parametros_dto_1 = require("./dto/actualizar-parametros.dto");
let ParametrosIntegracionController = class ParametrosIntegracionController {
    parametrosService;
    constructor(parametrosService) {
        this.parametrosService = parametrosService;
    }
    async listar() {
        return this.parametrosService.listar();
    }
    async auditoria(limite) {
        return this.parametrosService.auditoria(parseInt(limite ?? '50', 10) || 50);
    }
    async actualizar(integracion, dto, req) {
        const usuario = req.user ?? {};
        return this.parametrosService.actualizar(integracion, dto.valores, usuario, req.ip);
    }
};
exports.ParametrosIntegracionController = ParametrosIntegracionController;
__decorate([
    (0, common_1.Get)(),
    (0, permisos_decorator_1.RequierePermisos)('parametros.ver'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ParametrosIntegracionController.prototype, "listar", null);
__decorate([
    (0, common_1.Get)('auditoria'),
    (0, permisos_decorator_1.RequierePermisos)('parametros.ver'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)('limite')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ParametrosIntegracionController.prototype, "auditoria", null);
__decorate([
    (0, common_1.Put)(':integracion'),
    (0, permisos_decorator_1.RequierePermisos)('parametros.editar'),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Param)('integracion')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, actualizar_parametros_dto_1.ActualizarParametrosDto, Object]),
    __metadata("design:returntype", Promise)
], ParametrosIntegracionController.prototype, "actualizar", null);
exports.ParametrosIntegracionController = ParametrosIntegracionController = __decorate([
    (0, common_1.Controller)('parametros-integracion'),
    (0, common_1.UseGuards)(jwt_autenticacion_guard_1.GuardJwtAutenticacion, permisos_guard_1.PermisosGuard),
    __metadata("design:paramtypes", [parametros_integracion_service_1.ParametrosIntegracionService])
], ParametrosIntegracionController);
//# sourceMappingURL=parametros-integracion.controller.js.map