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
var ParametrosIntegracionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ParametrosIntegracionService = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const config_1 = require("@nestjs/config");
const typeorm_1 = require("typeorm");
const catalogo_parametros_1 = require("./constantes/catalogo-parametros");
const parametro_integracion_entity_1 = require("./entities/parametro-integracion.entity");
const auditoria_parametro_entity_1 = require("./entities/auditoria-parametro.entity");
const parametros_cache_service_1 = require("./parametros-cache.service");
const cifrado_parametros_1 = require("./utils/cifrado-parametros");
const validacion_parametros_1 = require("./utils/validacion-parametros");
const MASCARA_SECRETO = '********';
let ParametrosIntegracionService = ParametrosIntegracionService_1 = class ParametrosIntegracionService {
    request;
    configService;
    cache;
    logger = new common_1.Logger(ParametrosIntegracionService_1.name);
    constructor(request, configService, cache) {
        this.request = request;
        this.configService = configService;
        this.cache = cache;
    }
    get repositorioParametro() {
        return this.request.tenantConexion.getRepository(parametro_integracion_entity_1.ParametroIntegracion);
    }
    get repositorioAuditoria() {
        return this.request.tenantConexion.getRepository(auditoria_parametro_entity_1.AuditoriaParametro);
    }
    obtener(clave, defecto) {
        const guardado = this.request?.parametrosIntegracion?.[clave];
        if (guardado !== undefined && guardado !== '')
            return guardado;
        const delEntorno = this.configService.get(clave);
        if (delEntorno !== undefined &&
            delEntorno !== null &&
            delEntorno !== '')
            return delEntorno;
        return defecto;
    }
    valorEntorno(clave) {
        const valor = this.configService.get(clave);
        return valor !== undefined && valor !== null && String(valor) !== ''
            ? String(valor)
            : undefined;
    }
    obtenerIntegracion(codigo) {
        const integracion = catalogo_parametros_1.CATALOGO_INTEGRACIONES.find((i) => i.codigo === codigo);
        if (!integracion)
            throw new common_1.NotFoundException('La integración indicada no existe.');
        return integracion;
    }
    async listar() {
        const filas = await this.repositorioParametro.find();
        const porClave = new Map(filas.map((f) => [f.clave, f]));
        const guardados = this.request.parametrosIntegracion ?? {};
        const integraciones = catalogo_parametros_1.CATALOGO_INTEGRACIONES.map((integracion) => ({
            codigo: integracion.codigo,
            nombre: integracion.nombre,
            descripcion: integracion.descripcion,
            parametros: integracion.parametros.map((definicion) => {
                const fila = porClave.get(definicion.clave);
                const enBd = fila !== undefined && guardados[definicion.clave] !== undefined;
                const delEntorno = this.valorEntorno(definicion.clave);
                const efectivo = enBd ? guardados[definicion.clave] : delEntorno;
                const fuente = enBd
                    ? 'bd'
                    : delEntorno !== undefined
                        ? 'env'
                        : 'sin_configurar';
                return {
                    clave: definicion.clave,
                    etiqueta: definicion.etiqueta,
                    descripcion: definicion.descripcion,
                    tipo: definicion.tipo,
                    minimo: definicion.minimo,
                    maximo: definicion.maximo,
                    valor: definicion.tipo === 'secreto' ? null : (efectivo ?? null),
                    configurado: efectivo !== undefined,
                    fuente,
                    actualizadoEn: fila?.actualizadoEn ?? null,
                };
            }),
        }));
        return {
            exito: true,
            mensaje: 'Parámetros de integración obtenidos',
            datos: { integraciones, cifradoDisponible: (0, cifrado_parametros_1.cifradoDisponible)() },
        };
    }
    async actualizar(codigoIntegracion, valores, usuario, ip) {
        const integracion = this.obtenerIntegracion(codigoIntegracion);
        const claves = Object.keys(valores ?? {});
        if (claves.length === 0)
            throw new common_1.BadRequestException('No se enviaron parámetros para actualizar.');
        const definiciones = new Map(integracion.parametros.map((p) => [p.clave, p]));
        const errores = [];
        for (const clave of claves) {
            const definicion = definiciones.get(clave);
            if (!definicion) {
                errores.push(`${clave}: no pertenece a ${integracion.nombre}.`);
                continue;
            }
            const valor = valores[clave];
            if (valor === null)
                continue;
            const error = (0, validacion_parametros_1.validarValorParametro)(definicion, valor);
            if (error)
                errores.push(error);
            if (definicion.tipo === 'secreto' && !(0, cifrado_parametros_1.cifradoDisponible)()) {
                errores.push(`${definicion.etiqueta}: para guardar contraseñas en el portal se debe configurar PARAMETROS_CLAVE_CIFRADO en el servidor.`);
            }
        }
        if (errores.length > 0)
            throw new common_1.BadRequestException(errores);
        const guardados = this.request.parametrosIntegracion ?? {};
        const efectivo = (clave) => guardados[clave] ?? this.valorEntorno(clave);
        const cambiaDestino = integracion.parametros
            .filter((p) => p.tipo === 'url' && incluyeClave(claves, p.clave))
            .some((p) => {
            const nuevo = valores[p.clave] === null
                ? this.valorEntorno(p.clave)
                : valores[p.clave].trim();
            return (0, validacion_parametros_1.origenDeUrl)(nuevo) !== (0, validacion_parametros_1.origenDeUrl)(efectivo(p.clave));
        });
        if (cambiaDestino) {
            const secretosFaltantes = integracion.parametros.filter((p) => p.tipo === 'secreto' &&
                efectivo(p.clave) !== undefined &&
                typeof valores[p.clave] !== 'string');
            if (secretosFaltantes.length > 0) {
                throw new common_1.BadRequestException(`Al cambiar el servidor de ${integracion.nombre} debe ingresar de nuevo: ${secretosFaltantes
                    .map((p) => p.etiqueta)
                    .join(', ')}.`);
            }
        }
        const filasActuales = await this.repositorioParametro.find({
            where: { clave: (0, typeorm_1.In)(claves) },
        });
        const actuales = new Map(filasActuales.map((f) => [f.clave, f]));
        await this.request.tenantConexion.transaction(async (gestor) => {
            for (const clave of claves) {
                const definicion = definiciones.get(clave);
                const esSecreto = definicion.tipo === 'secreto';
                const nuevo = valores[clave];
                const anterior = actuales.get(clave);
                const valorAnteriorAuditado = esSecreto
                    ? anterior || this.valorEntorno(clave)
                        ? MASCARA_SECRETO
                        : null
                    : (guardados[clave] ?? this.valorEntorno(clave) ?? null);
                if (nuevo === null) {
                    if (anterior)
                        await gestor
                            .getRepository(parametro_integracion_entity_1.ParametroIntegracion)
                            .delete({ id: anterior.id });
                }
                else {
                    const valorGuardado = esSecreto ? (0, cifrado_parametros_1.cifrarValor)(nuevo) : nuevo.trim();
                    await gestor.getRepository(parametro_integracion_entity_1.ParametroIntegracion).save({
                        ...(anterior ? { id: anterior.id } : {}),
                        clave,
                        valor: valorGuardado,
                        esSecreto,
                        actualizadoPorId: usuario?.id ?? null,
                    });
                }
                await gestor.getRepository(auditoria_parametro_entity_1.AuditoriaParametro).save({
                    clave,
                    accion: nuevo === null ? 'restablecer' : 'actualizar',
                    valorAnterior: valorAnteriorAuditado,
                    valorNuevo: nuevo === null ? null : esSecreto ? MASCARA_SECRETO : nuevo.trim(),
                    usuarioId: usuario?.id ?? null,
                    usuarioCorreo: usuario?.correoElectronico ?? null,
                    ip: ip ? String(ip).slice(0, 64) : null,
                });
            }
        });
        this.logger.log(`⚙️ [AUDITORÍA] Usuario ${usuario?.id} actualizó ${claves.length} parámetro(s) de ${integracion.codigo}`);
        const idTenant = this.request.tenant?.id;
        this.cache.invalidar(idTenant);
        this.request.parametrosIntegracion = await this.cache.obtener(idTenant, this.request.tenantConexion);
        return this.listar();
    }
    async auditoria(limite = 50) {
        const registros = await this.repositorioAuditoria.find({
            order: { creadoEn: 'DESC' },
            take: Math.min(200, Math.max(1, limite)),
        });
        return {
            exito: true,
            mensaje: 'Auditoría de parámetros obtenida',
            datos: registros,
        };
    }
};
exports.ParametrosIntegracionService = ParametrosIntegracionService;
exports.ParametrosIntegracionService = ParametrosIntegracionService = ParametrosIntegracionService_1 = __decorate([
    (0, common_1.Injectable)({ scope: common_1.Scope.REQUEST }),
    __param(0, (0, common_1.Inject)(core_1.REQUEST)),
    __metadata("design:paramtypes", [Object, config_1.ConfigService,
        parametros_cache_service_1.ParametrosCacheService])
], ParametrosIntegracionService);
function incluyeClave(claves, clave) {
    return claves.includes(clave);
}
//# sourceMappingURL=parametros-integracion.service.js.map