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
var ImagenesDiagnosticasService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImagenesDiagnosticasService = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const paciente_entity_1 = require("../pacientes/entities/paciente.entity");
const integracion_xero_service_1 = require("./services/integracion-xero.service");
let ImagenesDiagnosticasService = ImagenesDiagnosticasService_1 = class ImagenesDiagnosticasService {
    request;
    integracionXero;
    logger = new common_1.Logger(ImagenesDiagnosticasService_1.name);
    constructor(request, integracionXero) {
        this.request = request;
        this.integracionXero = integracionXero;
    }
    async obtenerDocumentoPaciente(usuario) {
        let tipoDocumento = usuario?.tipoDocumento;
        let numeroDocumento = usuario?.numeroDocumento;
        if (!numeroDocumento &&
            usuario?.pacienteId &&
            this.request?.tenantConexion) {
            try {
                const paciente = await this.request.tenantConexion
                    .getRepository(paciente_entity_1.Paciente)
                    .findOne({ where: { id: usuario.pacienteId } });
                if (paciente) {
                    tipoDocumento = paciente.tipoDocumento;
                    numeroDocumento = paciente.numeroDocumento;
                }
            }
            catch (error) {
                const detalle = error instanceof Error ? error.message : String(error);
                this.logger.warn(`No se pudo consultar el paciente en BD: ${detalle}`);
            }
        }
        if (!numeroDocumento) {
            throw new common_1.BadRequestException('No se encontró el documento del paciente en la sesión actual.');
        }
        return {
            tipoDocumento: tipoDocumento || 'CC',
            numeroDocumento: String(numeroDocumento),
        };
    }
    async generarAccesoVisor(usuario, numeroAcceso) {
        const { tipoDocumento, numeroDocumento } = await this.obtenerDocumentoPaciente(usuario);
        const identificadorPaciente = this.integracionXero.construirIdentificadorPaciente(tipoDocumento, numeroDocumento);
        const datos = await this.integracionXero.generarAccesoVisor({
            identificadorPaciente,
            numeroAcceso,
        });
        this.logger.log(`🩻 [AUDITORÍA] Acceso al visor Xero (${datos.modo}) generado para el usuario ${usuario?.id ?? 'desconocido'}`);
        return {
            exito: true,
            mensaje: 'Acceso al visor de imágenes generado correctamente',
            datos,
        };
    }
};
exports.ImagenesDiagnosticasService = ImagenesDiagnosticasService;
exports.ImagenesDiagnosticasService = ImagenesDiagnosticasService = ImagenesDiagnosticasService_1 = __decorate([
    (0, common_1.Injectable)({ scope: common_1.Scope.REQUEST }),
    __param(0, (0, common_1.Inject)(core_1.REQUEST)),
    __metadata("design:paramtypes", [Object, integracion_xero_service_1.IntegracionXeroService])
], ImagenesDiagnosticasService);
//# sourceMappingURL=imagenes-diagnosticas.service.js.map