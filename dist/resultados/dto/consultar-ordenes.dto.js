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
exports.ConsultarOrdenesDto = void 0;
const class_validator_1 = require("class-validator");
class ConsultarOrdenesDto {
    pagina;
    limite;
    clientCode;
}
exports.ConsultarOrdenesDto = ConsultarOrdenesDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[0-9]{1,5}$/, { message: 'La página debe ser un número' }),
    __metadata("design:type", String)
], ConsultarOrdenesDto.prototype, "pagina", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[0-9]{1,3}$/, {
        message: 'El límite debe ser un número de máximo 3 dígitos',
    }),
    __metadata("design:type", String)
], ConsultarOrdenesDto.prototype, "limite", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[A-Za-z0-9-]{0,30}$/, {
        message: 'El código de cliente no es válido',
    }),
    __metadata("design:type", String)
], ConsultarOrdenesDto.prototype, "clientCode", void 0);
//# sourceMappingURL=consultar-ordenes.dto.js.map