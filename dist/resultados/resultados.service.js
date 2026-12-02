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
var ResultadosService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResultadosService = void 0;
const parametros_integracion_service_1 = require("../parametros-integracion/parametros-integracion.service");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const paciente_entity_1 = require("../pacientes/entities/paciente.entity");
let ResultadosService = class ResultadosService {
    static { ResultadosService_1 = this; }
    request;
    configService;
    parametros;
    logger = new common_1.Logger(ResultadosService_1.name);
    static MENSAJE_CONFIDENCIAL = 'EL RESULTADO ESTÁ LISTO PERO DEBE RECLAMARSE DE FORMA PRESENCIAL EN LA INSTITUCIÓN';
    static PATRONES_CONFIDENCIALES = [
        /\b(vih|hiv)\b/i,
        /inmunodeficiencia\s+humana/i,
        /carga\s+viral.*(vih|hiv)/i,
        /western\s+blot/i,
        /tuberculosis/i,
        /\btbc\b/i,
        /\bbk\b/i,
        /baciloscop/i,
        /mycobacterium/i,
        /hepatitis/i,
        /\b(hbsag|anti-hcv|anti-vhc|vhb|vhc)\b/i,
        /\b(sifilis|sífilis|treponema|vdrl|rpr)\b/i,
    ];
    static esConfidencial(texto) {
        if (!texto)
            return false;
        return ResultadosService_1.PATRONES_CONFIDENCIALES.some((reg) => reg.test(texto));
    }
    static tokensPorCredencial = new Map();
    get llaveCacheToken() {
        return `${this.baseApiUrl}|${this.login}`;
    }
    constructor(request, configService, parametros) {
        this.request = request;
        this.configService = configService;
        this.parametros = parametros;
    }
    get baseApiUrl() {
        const url = this.parametros.obtener('LABCORE_API_URL');
        if (!url) {
            this.logger.error('❌ La variable LABCORE_API_URL no está configurada en el archivo .env');
            throw new common_1.BadRequestException('El servicio de laboratorios no está configurado (LABCORE_API_URL faltante en .env).');
        }
        return url.trim().replace(/\/+$/, '');
    }
    get login() {
        const login = this.parametros.obtener('LABCORE_LOGIN');
        if (!login) {
            this.logger.error('❌ La variable LABCORE_LOGIN no está configurada en el archivo .env');
            throw new common_1.BadRequestException('Credenciales de laboratorios no configuradas (LABCORE_LOGIN faltante en .env).');
        }
        return login.trim();
    }
    get password() {
        const pass = this.parametros.obtener('LABCORE_PASSWORD');
        if (!pass) {
            this.logger.error('❌ La variable LABCORE_PASSWORD no está configurada en el archivo .env');
            throw new common_1.BadRequestException('Credenciales de laboratorios no configuradas (LABCORE_PASSWORD faltante en .env).');
        }
        return pass.trim();
    }
    get timeoutMs() {
        const val = this.parametros.obtener('LABCORE_TIMEOUT_MS');
        return val ? parseInt(String(val), 10) : 10000;
    }
    async autenticar() {
        const ahora = Date.now();
        const tokenGuardado = ResultadosService_1.tokensPorCredencial.get(this.llaveCacheToken);
        if (tokenGuardado && tokenGuardado.expiraEn > ahora) {
            return { authKey: tokenGuardado.authKey, cookie: tokenGuardado.cookie };
        }
        const url = `${this.baseApiUrl}/Authenticate`;
        this.logger.log(`🔑 Autenticando con Labcore API en ${url}`);
        try {
            const resp = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    Login: this.login,
                    Password: this.password,
                }),
                signal: AbortSignal.timeout(this.timeoutMs),
            });
            if (!resp.ok) {
                const errorText = await resp.text().catch(() => '');
                this.logger.error(`❌ Error autenticación Labcore HTTP ${resp.status}: ${errorText}`);
                throw new common_1.BadRequestException(`Error de autenticación con el servicio de laboratorios (HTTP ${resp.status})`);
            }
            const datos = await resp.json();
            const authKey = datos?.AuthKey || '';
            let cookie = '';
            const setCookie = resp.headers.get('set-cookie');
            if (setCookie) {
                const match = setCookie.match(/(X-ACCESS-TOKEN=[^;]+)/i);
                if (match) {
                    cookie = match[1];
                }
                else {
                    cookie = setCookie.split(';')[0];
                }
            }
            if (!authKey) {
                throw new common_1.BadRequestException('El servicio de laboratorios no retornó una clave de autenticación válida.');
            }
            ResultadosService_1.tokensPorCredencial.set(this.llaveCacheToken, {
                authKey,
                cookie,
                expiraEn: ahora + 8 * 60 * 1000,
            });
            this.logger.log('✅ Autenticación exitosa con Labcore API');
            return { authKey, cookie };
        }
        catch (err) {
            if (err instanceof common_1.BadRequestException)
                throw err;
            this.logger.error(`❌ Excepción al autenticar en Labcore: ${err.message}`);
            throw new common_1.BadRequestException('No fue posible conectar con el servicio de laboratorio.');
        }
    }
    async obtenerHeadersPeticion() {
        const { authKey, cookie } = await this.autenticar();
        const headers = {
            'Content-Type': 'application/json',
            Authorization: authKey.startsWith('Bearer ')
                ? authKey
                : `Bearer ${authKey}`,
        };
        if (cookie) {
            headers['Cookie'] = cookie;
        }
        return headers;
    }
    async obtenerOrdenesLaboratorio(usuario, query) {
        let tipoDocumento = usuario?.tipoDocumento;
        let numeroDocumento = usuario?.numeroDocumento || usuario?.documentoIdentidad;
        if (!numeroDocumento &&
            usuario?.pacienteId &&
            this.request?.tenantConexion) {
            try {
                const repoPaciente = this.request.tenantConexion.getRepository(paciente_entity_1.Paciente);
                const pacienteBd = await repoPaciente.findOne({
                    where: { id: usuario.pacienteId },
                });
                if (pacienteBd) {
                    tipoDocumento = pacienteBd.tipoDocumento;
                    numeroDocumento = pacienteBd.numeroDocumento;
                }
            }
            catch (err) {
                this.logger.warn(`No se pudo consultar paciente en BD: ${err.message}`);
            }
        }
        if (!numeroDocumento) {
            throw new common_1.BadRequestException('No se encontró el documento del paciente en la sesión actual.');
        }
        const tipoDocFormateado = (tipoDocumento || 'CC').trim().toUpperCase();
        const numDocFormateado = String(numeroDocumento).trim();
        const headers = await this.obtenerHeadersPeticion();
        const url = `${this.baseApiUrl}/OrderInformation`;
        const bodyPeticion = {
            Page: Math.max(1, parseInt(query?.pagina, 10) || 1),
            Limit: Math.min(500, Math.max(1, parseInt(query?.limite, 10) || 50)),
            ClientCode: query?.clientCode || '',
            Filters: [
                {
                    Property: 'DocumentType',
                    Operator: '=',
                    Value: tipoDocFormateado,
                },
                {
                    Property: 'DocumentNumber',
                    Operator: '=',
                    Value: numDocFormateado,
                },
            ],
        };
        this.logger.log(`🔍 Consultando órdenes de laboratorio del usuario ${usuario?.id}`);
        try {
            const resp = await fetch(url, {
                method: 'POST',
                headers,
                body: JSON.stringify(bodyPeticion),
                signal: AbortSignal.timeout(this.timeoutMs),
            });
            if (!resp.ok) {
                const errorText = await resp.text().catch(() => '');
                this.logger.error(`❌ Error en OrderInformation (${resp.status}): ${errorText}`);
                throw new common_1.BadRequestException(`Error al consultar órdenes de laboratorio (HTTP ${resp.status})`);
            }
            const datos = await resp.json();
            const ordenesProcesadas = (datos?.Orders || []).map((ord) => {
                const estudios = ord.Studies || [];
                const esConfidencial = estudios.some((est) => ResultadosService_1.esConfidencial(est.StudyName) ||
                    ResultadosService_1.esConfidencial(est.Code));
                if (esConfidencial) {
                    return {
                        ...ord,
                        ResultPdf: null,
                        Studies: estudios.map((est) => ({
                            ...est,
                            Analytes: [],
                            EsConfidencial: true,
                        })),
                        EsConfidencial: true,
                        MensajeConfidencial: ResultadosService_1.MENSAJE_CONFIDENCIAL,
                    };
                }
                return {
                    ...ord,
                    EsConfidencial: false,
                };
            });
            return {
                exito: true,
                mensaje: 'Órdenes de laboratorio obtenidas correctamente',
                datos: ordenesProcesadas,
                totalRegistros: datos?.TotalRecords || ordenesProcesadas.length,
                status: datos?.Status || {},
            };
        }
        catch (err) {
            if (err instanceof common_1.BadRequestException)
                throw err;
            this.logger.error(`❌ Excepción al obtener órdenes de laboratorio: ${err.message}`);
            throw new common_1.BadRequestException('No fue posible consultar los resultados en este momento.');
        }
    }
    async obtenerDetalleOrden(internalNumber, clientCode = '', usuario) {
        if (!internalNumber) {
            throw new common_1.BadRequestException('El identificador de la orden (InternalNumber) es requerido.');
        }
        const permisosUsuario = Array.isArray(usuario?.permisos)
            ? usuario.permisos
            : [];
        const consultaCualquierPaciente = permisosUsuario.includes('*') ||
            permisosUsuario.includes('resultados.consultar_pacientes');
        if (!consultaCualquierPaciente) {
            const esPropia = await this.ordenPerteneceAlPaciente(internalNumber, usuario);
            if (!esPropia) {
                throw new common_1.ForbiddenException('La orden solicitada no pertenece al paciente autenticado.');
            }
        }
        else {
            this.logger.log(`🩺 [AUDITORÍA] Usuario ${usuario?.id} consultó la orden ${internalNumber}`);
        }
        const headers = await this.obtenerHeadersPeticion();
        const url = `${this.baseApiUrl}/OrderDetail`;
        const codeReporte = this.parametros.obtener('LABCORE_REPORT_CODE') || 'RP001';
        const bodyPeticion = {
            ClientCode: clientCode || '',
            Orders: [internalNumber],
            ReportInfo: {
                Code: codeReporte,
                OnlyURL: false,
            },
        };
        this.logger.log(`📄 Consultando detalle de orden ${internalNumber} en ${url} con ReportInfo (Code: ${codeReporte}, OnlyURL: false)`);
        try {
            const resp = await fetch(url, {
                method: 'POST',
                headers,
                body: JSON.stringify(bodyPeticion),
                signal: AbortSignal.timeout(this.timeoutMs),
            });
            const responseText = await resp.text().catch(() => '');
            let datos = null;
            try {
                datos = JSON.parse(responseText);
            }
            catch (e) { }
            const ordenes = datos?.Orders || [];
            const detalle = ordenes.length > 0 ? ordenes[0] : null;
            if (detalle?.ResultPdf) {
                const esBase64 = detalle.ResultPdf.startsWith('JVBERi') ||
                    detalle.ResultPdf.length > 200;
                this.logger.log(`📑 [PDF BASE64 OFICIAL DE LABCORE RECIBIDO]: EsBase64: ${esBase64} | Longitud: ${detalle.ResultPdf.length}`);
            }
            if (detalle) {
                let esConfidencial = false;
                if (Array.isArray(detalle.Studies)) {
                    for (const estudio of detalle.Studies) {
                        if (ResultadosService_1.esConfidencial(estudio.StudyName)) {
                            esConfidencial = true;
                            break;
                        }
                        if (Array.isArray(estudio.Analytes)) {
                            for (const ana of estudio.Analytes) {
                                if (ResultadosService_1.esConfidencial(ana.AnalyteName) ||
                                    ResultadosService_1.esConfidencial(ana.Method)) {
                                    esConfidencial = true;
                                    break;
                                }
                            }
                        }
                        if (esConfidencial)
                            break;
                    }
                }
                if (esConfidencial) {
                    detalle.EsConfidencial = true;
                    detalle.MensajeConfidencial = ResultadosService_1.MENSAJE_CONFIDENCIAL;
                    detalle.ResultPdf = null;
                    if (Array.isArray(detalle.Studies)) {
                        detalle.Studies.forEach((estudio) => {
                            estudio.EsConfidencial = true;
                            if (Array.isArray(estudio.Analytes)) {
                                estudio.Analytes.forEach((ana) => {
                                    ana.Result = '';
                                    ana.ResultInterpretation = '';
                                    ana.TextualReference = '';
                                    ana.ReferencesRanges = null;
                                    ana.EsConfidencial = true;
                                });
                            }
                        });
                    }
                }
            }
            if (detalle || (datos && datos.Status?.Success === true)) {
                if (detalle && detalle.ResultPdf) {
                    if (detalle.ResultPdf.includes('id=0') ||
                        detalle.ResultPdf.endsWith('urlKey=')) {
                        detalle.ResultPdf = null;
                    }
                }
                this.logger.log(`✅ Detalle de orden procesado con ${detalle?.Studies?.length || 0} estudio(s)`);
                return {
                    exito: true,
                    mensaje: 'Detalle de la orden obtenido correctamente',
                    datos: detalle,
                    status: datos?.Status || {},
                };
            }
            return {
                exito: true,
                mensaje: 'Detalle de la orden obtenido correctamente',
                datos: detalle,
                status: datos?.Status || {},
            };
        }
        catch (err) {
            if (err instanceof common_1.BadRequestException)
                throw err;
            this.logger.error(`❌ Excepción al obtener detalle de la orden: ${err.message}`);
            throw new common_1.BadRequestException('No fue posible consultar el detalle del resultado en este momento.');
        }
    }
    async descargarPdfOrden(internalNumber, usuario, res) {
        const respuestaDetalle = await this.obtenerDetalleOrden(internalNumber, '', usuario);
        const detalle = respuestaDetalle?.datos;
        if (detalle?.EsConfidencial) {
            throw new common_1.ForbiddenException(ResultadosService_1.MENSAJE_CONFIDENCIAL);
        }
        const pdf = detalle?.ResultPdf || null;
        if (!pdf) {
            throw new common_1.NotFoundException('El PDF de este resultado aún no está disponible.');
        }
        let contenido;
        if (pdf.startsWith('data:application/pdf') ||
            pdf.startsWith('JVBERi') ||
            (!pdf.includes('/') && pdf.length > 100)) {
            contenido = Buffer.from(pdf.replace(/^data:application\/pdf;base64,/, ''), 'base64');
        }
        else {
            contenido = await this.descargarPdfDesdeLabcore(pdf);
        }
        if (contenido.subarray(0, 4).toString('latin1') !== '%PDF') {
            this.logger.error(`❌ El documento de la orden ${internalNumber} no es un PDF válido`);
            throw new common_1.BadRequestException('No fue posible obtener el PDF del resultado.');
        }
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'inline; filename="Resultado_Laboratorio.pdf"');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.send(contenido);
    }
    async descargarPdfDesdeLabcore(rutaPdf) {
        const urlCompleta = rutaPdf.startsWith('http')
            ? rutaPdf
            : `${this.baseApiUrl}${rutaPdf.startsWith('/') ? '' : '/'}${rutaPdf}`;
        let origenSolicitado;
        try {
            origenSolicitado = new URL(urlCompleta).origin;
        }
        catch {
            throw new common_1.BadRequestException('No fue posible obtener el PDF del resultado.');
        }
        if (origenSolicitado !== new URL(this.baseApiUrl).origin) {
            this.logger.warn(`🚫 Labcore entregó un PDF de un origen no autorizado: ${origenSolicitado}`);
            throw new common_1.BadRequestException('No fue posible obtener el PDF del resultado.');
        }
        try {
            let resp = await fetch(urlCompleta, {
                redirect: 'error',
                signal: AbortSignal.timeout(this.timeoutMs),
            });
            if (!resp.ok) {
                const { authKey, cookie } = await this.autenticar();
                const headers = {
                    Authorization: authKey.startsWith('Bearer ')
                        ? authKey
                        : `Bearer ${authKey}`,
                };
                if (cookie)
                    headers['Cookie'] = cookie;
                resp = await fetch(urlCompleta, {
                    headers,
                    redirect: 'error',
                    signal: AbortSignal.timeout(this.timeoutMs),
                });
            }
            if (!resp.ok) {
                this.logger.error(`❌ Labcore respondió HTTP ${resp.status} al descargar el PDF`);
                throw new common_1.BadRequestException('No fue posible obtener el PDF del resultado.');
            }
            return Buffer.from(await resp.arrayBuffer());
        }
        catch (err) {
            if (err instanceof common_1.BadRequestException)
                throw err;
            this.logger.error(`❌ Excepción al descargar PDF: ${err?.message}`);
            throw new common_1.BadRequestException('No fue posible obtener el PDF del resultado.');
        }
    }
    async ordenPerteneceAlPaciente(internalNumber, usuario) {
        try {
            const respuesta = await this.obtenerOrdenesLaboratorio(usuario, {
                limite: 500,
            });
            const ordenes = respuesta?.datos || [];
            return ordenes.some((orden) => {
                const clave = Object.keys(orden || {}).find((k) => k.toLowerCase() === 'internalnumber');
                return clave ? String(orden[clave]) === String(internalNumber) : false;
            });
        }
        catch (err) {
            this.logger.warn(`No fue posible validar la propiedad de la orden ${internalNumber}: ${err.message}`);
            return false;
        }
    }
};
exports.ResultadosService = ResultadosService;
exports.ResultadosService = ResultadosService = ResultadosService_1 = __decorate([
    (0, common_1.Injectable)({ scope: common_1.Scope.REQUEST }),
    __param(0, (0, common_1.Inject)(core_1.REQUEST)),
    __metadata("design:paramtypes", [Object, config_1.ConfigService,
        parametros_integracion_service_1.ParametrosIntegracionService])
], ResultadosService);
//# sourceMappingURL=resultados.service.js.map