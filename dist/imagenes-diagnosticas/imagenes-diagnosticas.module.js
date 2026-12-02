"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImagenesDiagnosticasModule = void 0;
const common_1 = require("@nestjs/common");
const autenticacion_module_1 = require("../autenticacion/autenticacion.module");
const imagenes_diagnosticas_controller_1 = require("./imagenes-diagnosticas.controller");
const imagenes_diagnosticas_service_1 = require("./imagenes-diagnosticas.service");
const integracion_xero_service_1 = require("./services/integracion-xero.service");
let ImagenesDiagnosticasModule = class ImagenesDiagnosticasModule {
};
exports.ImagenesDiagnosticasModule = ImagenesDiagnosticasModule;
exports.ImagenesDiagnosticasModule = ImagenesDiagnosticasModule = __decorate([
    (0, common_1.Module)({
        imports: [autenticacion_module_1.AutenticacionModule],
        controllers: [imagenes_diagnosticas_controller_1.ImagenesDiagnosticasController],
        providers: [imagenes_diagnosticas_service_1.ImagenesDiagnosticasService, integracion_xero_service_1.IntegracionXeroService],
    })
], ImagenesDiagnosticasModule);
//# sourceMappingURL=imagenes-diagnosticas.module.js.map