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
exports.AuditoriaParametro = void 0;
const typeorm_1 = require("typeorm");
let AuditoriaParametro = class AuditoriaParametro {
    id;
    clave;
    accion;
    valorAnterior;
    valorNuevo;
    usuarioId;
    usuarioCorreo;
    ip;
    creadoEn;
};
exports.AuditoriaParametro = AuditoriaParametro;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], AuditoriaParametro.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ name: 'clave', type: 'varchar', length: 100 }),
    __metadata("design:type", String)
], AuditoriaParametro.prototype, "clave", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'accion', type: 'varchar', length: 20 }),
    __metadata("design:type", String)
], AuditoriaParametro.prototype, "accion", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'valor_anterior', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], AuditoriaParametro.prototype, "valorAnterior", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'valor_nuevo', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], AuditoriaParametro.prototype, "valorNuevo", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'usuario_id', type: 'uuid', nullable: true }),
    __metadata("design:type", Object)
], AuditoriaParametro.prototype, "usuarioId", void 0);
__decorate([
    (0, typeorm_1.Column)({
        name: 'usuario_correo',
        type: 'varchar',
        length: 150,
        nullable: true,
    }),
    __metadata("design:type", Object)
], AuditoriaParametro.prototype, "usuarioCorreo", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'ip', type: 'varchar', length: 64, nullable: true }),
    __metadata("design:type", Object)
], AuditoriaParametro.prototype, "ip", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'creado_en', type: 'timestamptz' }),
    __metadata("design:type", Date)
], AuditoriaParametro.prototype, "creadoEn", void 0);
exports.AuditoriaParametro = AuditoriaParametro = __decorate([
    (0, typeorm_1.Entity)({ name: 'auditoria_parametros_integracion' })
], AuditoriaParametro);
//# sourceMappingURL=auditoria-parametro.entity.js.map