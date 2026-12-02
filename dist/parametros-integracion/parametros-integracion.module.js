"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ParametrosIntegracionModule = void 0;
const common_1 = require("@nestjs/common");
const autenticacion_module_1 = require("../autenticacion/autenticacion.module");
const parametros_integracion_controller_1 = require("./parametros-integracion.controller");
const parametros_integracion_service_1 = require("./parametros-integracion.service");
const parametros_cache_service_1 = require("./parametros-cache.service");
let ParametrosIntegracionModule = class ParametrosIntegracionModule {
};
exports.ParametrosIntegracionModule = ParametrosIntegracionModule;
exports.ParametrosIntegracionModule = ParametrosIntegracionModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [autenticacion_module_1.AutenticacionModule],
        controllers: [parametros_integracion_controller_1.ParametrosIntegracionController],
        providers: [parametros_integracion_service_1.ParametrosIntegracionService, parametros_cache_service_1.ParametrosCacheService],
        exports: [parametros_integracion_service_1.ParametrosIntegracionService, parametros_cache_service_1.ParametrosCacheService],
    })
], ParametrosIntegracionModule);
//# sourceMappingURL=parametros-integracion.module.js.map