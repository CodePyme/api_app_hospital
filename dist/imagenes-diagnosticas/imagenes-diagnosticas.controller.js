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
exports.ImagenesDiagnosticasController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const jwt_autenticacion_guard_1 = require("../common/guards/jwt-autenticacion.guard");
const permisos_guard_1 = require("../common/guards/permisos.guard");
const permisos_decorator_1 = require("../common/decorators/permisos.decorator");
const imagenes_diagnosticas_service_1 = require("./imagenes-diagnosticas.service");
const solicitar_visor_imagenes_dto_1 = require("./dto/solicitar-visor-imagenes.dto");
let ImagenesDiagnosticasController = class ImagenesDiagnosticasController {
    imagenesDiagnosticasService;
    constructor(imagenesDiagnosticasService) {
        this.imagenesDiagnosticasService = imagenesDiagnosticasService;
    }
    async generarAccesoVisor(req, dto) {
        return this.imagenesDiagnosticasService.generarAccesoVisor(req.user, dto.numeroAcceso);
    }
};
exports.ImagenesDiagnosticasController = ImagenesDiagnosticasController;
__decorate([
    (0, common_1.Post)('visor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, permisos_decorator_1.RequierePermisos)('imagenes.ver'),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    (0, common_1.Header)('Pragma', 'no-cache'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, solicitar_visor_imagenes_dto_1.SolicitarVisorImagenesDto]),
    __metadata("design:returntype", Promise)
], ImagenesDiagnosticasController.prototype, "generarAccesoVisor", null);
exports.ImagenesDiagnosticasController = ImagenesDiagnosticasController = __decorate([
    (0, common_1.Controller)('imagenes-diagnosticas'),
    (0, common_1.UseGuards)(jwt_autenticacion_guard_1.GuardJwtAutenticacion, permisos_guard_1.PermisosGuard),
    __metadata("design:paramtypes", [imagenes_diagnosticas_service_1.ImagenesDiagnosticasService])
], ImagenesDiagnosticasController);
//# sourceMappingURL=imagenes-diagnosticas.controller.js.map