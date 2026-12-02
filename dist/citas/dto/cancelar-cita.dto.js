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
exports.CancelarCitaDto = void 0;
const class_validator_1 = require("class-validator");
class CancelarCitaDto {
    idCita;
    idMotivo;
    observaciones;
    datosCita;
}
exports.CancelarCitaDto = CancelarCitaDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'El identificador de la cita (IdCita) es requerido' }),
    (0, class_validator_1.Matches)(/^[A-Za-z0-9-]{1,30}$/, { message: 'El identificador de la cita no es válido' }),
    __metadata("design:type", String)
], CancelarCitaDto.prototype, "idCita", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'El motivo de cancelación (IdMotivo) es requerido' }),
    (0, class_validator_1.MaxLength)(10, { message: 'El motivo de cancelación no es válido' }),
    __metadata("design:type", String)
], CancelarCitaDto.prototype, "idMotivo", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.MaxLength)(500, { message: 'Las observaciones no pueden superar 500 caracteres' }),
    __metadata("design:type", String)
], CancelarCitaDto.prototype, "observaciones", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)({ message: 'Los datos de la cita deben ser un objeto' }),
    __metadata("design:type", Object)
], CancelarCitaDto.prototype, "datosCita", void 0);
//# sourceMappingURL=cancelar-cita.dto.js.map