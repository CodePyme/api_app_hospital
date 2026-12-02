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
var IntegracionXeroService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.IntegracionXeroService = void 0;
const parametros_integracion_service_1 = require("../../parametros-integracion/parametros-integracion.service");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
let IntegracionXeroService = class IntegracionXeroService {
    static { IntegracionXeroService_1 = this; }
    configService;
    parametros;
    logger = new common_1.Logger(IntegracionXeroService_1.name);
    static PATRON_TICKET_VALIDO = /^[A-Za-z0-9%._~+\-/=]{4,512}$/;
    static PATRON_NUMERO_DOCUMENTO = /^[A-Za-z0-9-]{3,20}$/;
    static PATRON_TIPO_DOCUMENTO = /^[A-Za-z]{1,4}$/;
    static PATRON_NUMERO_ACCESO = /^[A-Za-z0-9-]{1,64}$/;
    constructor(configService, parametros) {
        this.configService = configService;
        this.parametros = parametros;
    }
    obtenerVariableObligatoria(nombre) {
        const valor = this.parametros.obtener(nombre);
        if (!valor || !String(valor).trim()) {
            this.logger.error(`❌ La variable ${nombre} no está configurada en el archivo .env`);
            throw new common_1.ServiceUnavailableException('El visor de imágenes diagnósticas no está configurado. Comuníquese con la institución.');
        }
        return String(valor).trim();
    }
    obtenerVariable(nombre, valorPorDefecto) {
        const valor = this.parametros.obtener(nombre);
        return valor && String(valor).trim()
            ? String(valor).trim()
            : valorPorDefecto;
    }
    obtenerDuracionTicket() {
        const duracion = parseInt(this.obtenerVariable('XERO_DURACION_TICKET_SEG', '600'), 10);
        return Number.isFinite(duracion) && duracion > 0 ? duracion : 600;
    }
    obtenerTimeout() {
        const timeout = parseInt(this.obtenerVariable('XERO_TIMEOUT_MS', '10000'), 10);
        return Number.isFinite(timeout) && timeout > 0 ? timeout : 10000;
    }
    validarUrlSegura(valor, nombreVariable) {
        let url;
        try {
            url = new URL(valor);
        }
        catch {
            this.logger.error(`❌ ${nombreVariable} no es una URL válida`);
            throw new common_1.ServiceUnavailableException('El visor de imágenes diagnósticas no está configurado correctamente.');
        }
        const entorno = (this.configService.get('ENTORNO') || '').toLowerCase();
        const esDesarrollo = ['development', 'desarrollo', 'local'].includes(entorno);
        const protocoloInvalido = url.protocol !== 'https:' && !(esDesarrollo && url.protocol === 'http:');
        if (protocoloInvalido || url.username || url.password) {
            this.logger.error(`❌ ${nombreVariable} debe usar HTTPS y no incluir credenciales en la URL`);
            throw new common_1.ServiceUnavailableException('El visor de imágenes diagnósticas no está configurado correctamente.');
        }
        url.hash = '';
        return url;
    }
    construirIdentificadorPaciente(tipoDocumento, numeroDocumento) {
        const formato = this.obtenerVariable('XERO_FORMATO_ID_PACIENTE', '{numeroDocumento}');
        const tipo = (tipoDocumento || '').trim().toUpperCase();
        const numero = (numeroDocumento || '').trim();
        if (!IntegracionXeroService_1.PATRON_NUMERO_DOCUMENTO.test(numero) ||
            (formato.includes('{tipoDocumento}') &&
                !IntegracionXeroService_1.PATRON_TIPO_DOCUMENTO.test(tipo))) {
            throw new common_1.BadRequestException('El documento del paciente en sesión no tiene un formato válido.');
        }
        return formato
            .replaceAll('{tipoDocumento}', tipo)
            .replaceAll('{numeroDocumento}', numero);
    }
    construirUrlTicket(solicitud) {
        const urlTicket = this.obtenerVariableObligatoria('XERO_URL_TICKET');
        const usuario = this.obtenerVariableObligatoria('XERO_USUARIO');
        const esEstudio = Boolean(solicitud.numeroAcceso);
        const tema = esEstudio
            ? this.obtenerVariable('XERO_TEMA_ESTUDIO', 'xeroportal_sharing')
            : this.obtenerVariable('XERO_TEMA_PACIENTE', 'appEprDisplayPatient');
        const restricciones = new URLSearchParams({
            PatientID: solicitud.identificadorPaciente,
        });
        if (esEstudio)
            restricciones.set('AccessionNumber', solicitud.numeroAcceso);
        const visualizacionInicial = new URLSearchParams({ theme: tema });
        restricciones.forEach((valor, clave) => visualizacionInicial.set(clave, valor));
        const url = this.validarUrlSegura(urlTicket, 'XERO_URL_TICKET');
        url.searchParams.set('ticketUser', usuario);
        url.searchParams.set('ticketDuration', String(this.obtenerDuracionTicket()));
        url.searchParams.set('ticketRoles', this.obtenerVariable('XERO_ROLES_TICKET', 'EprUser'));
        url.searchParams.set('uriEncodedTicket', 'true');
        url.searchParams.set('queryConstraints', restricciones.toString());
        url.searchParams.set('initialDisplay', visualizacionInicial.toString());
        return url;
    }
    construirUrlVisor(ticket) {
        const url = this.validarUrlSegura(this.obtenerVariableObligatoria('XERO_URL_VISOR'), 'XERO_URL_VISOR');
        url.search = '';
        return `${url.toString()}?ticket=${ticket}`;
    }
    async generarAccesoVisor(solicitud) {
        if (!solicitud.identificadorPaciente) {
            throw new common_1.BadRequestException('No se encontró la identificación del paciente.');
        }
        if (solicitud.numeroAcceso &&
            !IntegracionXeroService_1.PATRON_NUMERO_ACCESO.test(solicitud.numeroAcceso)) {
            throw new common_1.BadRequestException('El número de acceso no es válido.');
        }
        const url = this.construirUrlTicket(solicitud);
        const usuario = this.obtenerVariableObligatoria('XERO_USUARIO');
        const clave = this.obtenerVariableObligatoria('XERO_CLAVE');
        const credenciales = Buffer.from(`${usuario}:${clave}`).toString('base64');
        const modo = solicitud.numeroAcceso ? 'estudio' : 'paciente';
        this.logger.log(`🩻 Solicitando ticket Xero (${modo}) en ${url.origin}${url.pathname}`);
        let respuesta;
        try {
            respuesta = await fetch(url, {
                method: 'GET',
                redirect: 'error',
                headers: {
                    Authorization: `Basic ${credenciales}`,
                    Accept: 'text/plain, */*',
                },
                signal: AbortSignal.timeout(this.obtenerTimeout()),
            });
        }
        catch (error) {
            const detalle = error instanceof Error ? error.message : String(error);
            this.logger.error(`❌ No fue posible conectar con Xero: ${detalle}`);
            throw new common_1.ServiceUnavailableException('No fue posible conectar con el visor de imágenes diagnósticas. Intente más tarde.');
        }
        const cuerpo = (await respuesta.text().catch(() => '')).trim();
        if (!respuesta.ok) {
            this.logger.error(`❌ Xero respondió HTTP ${respuesta.status} al solicitar el ticket`);
            throw new common_1.ServiceUnavailableException(`El visor de imágenes diagnósticas no pudo generar el acceso (HTTP ${respuesta.status}).`);
        }
        const ticket = cuerpo.replace(/^"|"$/g, '');
        if (!IntegracionXeroService_1.PATRON_TICKET_VALIDO.test(ticket)) {
            this.logger.error('❌ Xero devolvió un ticket vacío o con formato inesperado');
            throw new common_1.ServiceUnavailableException('El visor de imágenes diagnósticas devolvió una respuesta no válida.');
        }
        return {
            urlVisor: this.construirUrlVisor(ticket),
            duracionSegundos: this.obtenerDuracionTicket(),
            modo,
        };
    }
};
exports.IntegracionXeroService = IntegracionXeroService;
exports.IntegracionXeroService = IntegracionXeroService = IntegracionXeroService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        parametros_integracion_service_1.ParametrosIntegracionService])
], IntegracionXeroService);
//# sourceMappingURL=integracion-xero.service.js.map