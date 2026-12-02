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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ParametroIntegracion = void 0;
const typeorm_1 = require("typeorm");
let ParametroIntegracion = class ParametroIntegracion {
    id;
    clave;
    valor;
    esSecreto;
    actualizadoPorId;
    creadoEn;
    actualizadoEn;
};
exports.ParametroIntegracion = ParametroIntegracion;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], ParametroIntegracion.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'clave', type: 'varchar', length: 100, unique: true }),
    __metadata("design:type", String)
], ParametroIntegracion.prototype, "clave", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'valor', type: 'text' }),
    __metadata("design:type", String)
], ParametroIntegracion.prototype, "valor", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'es_secreto', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], ParametroIntegracion.prototype, "esSecreto", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'actualizado_por_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], ParametroIntegracion.prototype, "actualizadoPorId", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'creado_en', type: 'timestamptz' }),
    __metadata("design:type", Date)
], ParametroIntegracion.prototype, "creadoEn", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'actualizado_en', type: 'timestamptz' }),
    __metadata("design:type", Date)
], ParametroIntegracion.prototype, "actualizadoEn", void 0);
exports.ParametroIntegracion = ParametroIntegracion = __decorate([
    (0, typeorm_1.Entity)({ name: 'parametros_integracion' })
], ParametroIntegracion);
//# sourceMappingURL=parametro-integracion.entity.js.map