"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var ParametrosCacheService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ParametrosCacheService = void 0;
const common_1 = require("@nestjs/common");
const parametro_integracion_entity_1 = require("./entities/parametro-integracion.entity");
const cifrado_parametros_1 = require("./utils/cifrado-parametros");
let ParametrosCacheService = ParametrosCacheService_1 = class ParametrosCacheService {
    logger = new common_1.Logger(ParametrosCacheService_1.name);
    TTL_MS = 60 * 1000;
    cache = new Map();
    async obtener(idTenant, conexion) {
        const entrada = this.cache.get(idTenant);
        if (entrada && entrada.expiraEn > Date.now())
            return entrada.valores;
        const valores = {};
        try {
            const filas = await conexion.getRepository(parametro_integracion_entity_1.ParametroIntegracion).find();
            for (const fila of filas) {
                if (fila.esSecreto) {
                    const claro = (0, cifrado_parametros_1.descifrarValor)(fila.valor);
                    if (claro === null) {
                        this.logger.error(`❌ No se pudo descifrar el parámetro ${fila.clave}: se usará el .env`);
                        continue;
                    }
                    valores[fila.clave] = claro;
                }
                else {
                    valores[fila.clave] = fila.valor;
                }
            }
        }
        catch (error) {
            const detalle = error instanceof Error ? error.message : String(error);
            this.logger.warn(`⚠️ No se pudieron leer los parámetros de integración: ${detalle}`);
        }
        this.cache.set(idTenant, { valores, expiraEn: Date.now() + this.TTL_MS });
        return valores;
    }
    invalidar(idTenant) {
        this.cache.delete(idTenant);
    }
};
exports.ParametrosCacheService = ParametrosCacheService;
exports.ParametrosCacheService = ParametrosCacheService = ParametrosCacheService_1 = __decorate([
    (0, common_1.Injectable)()
], ParametrosCacheService);
//# sourceMappingURL=parametros-cache.service.js.map