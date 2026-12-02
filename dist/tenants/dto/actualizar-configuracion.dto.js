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
exports.ActualizarConfiguracionDto = void 0;
const class_validator_1 = require("class-validator");
class ActualizarConfiguracionDto {
    nombreEntidad;
    logoUrl;
    colorPrimario;
    colorSecundario;
}
exports.ActualizarConfiguracionDto = ActualizarConfiguracionDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)({ message: 'El nombre de la entidad debe ser un texto' }),
    (0, class_validator_1.MaxLength)(150, {
        message: 'El nombre de la entidad no puede superar 150 caracteres',
    }),
    __metadata("design:type", String)
], ActualizarConfiguracionDto.prototype, "nombreEntidad", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)({ protocols: ['https'], require_protocol: true }, { message: 'El logo debe ser una URL https válida' }),
    (0, class_validator_1.MaxLength)(500, {
        message: 'La URL del logo no puede superar 500 caracteres',
    }),
    __metadata("design:type", String)
], ActualizarConfiguracionDto.prototype, "logoUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsHexColor)({
        message: 'El color primario debe ser un color hexadecimal (ej. #075c39)',
    }),
    __metadata("design:type", String)
], ActualizarConfiguracionDto.prototype, "colorPrimario", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsHexColor)({
        message: 'El color secundario debe ser un color hexadecimal (ej. #9cc516)',
    }),
    __metadata("design:type", String)
], ActualizarConfiguracionDto.prototype, "colorSecundario", void 0);
//# sourceMappingURL=actualizar-configuracion.dto.js.map