"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AutenticacionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AutenticacionService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const bcrypt = __importStar(require("bcrypt"));
const crypto = __importStar(require("crypto"));
const usuario_entity_1 = require("./entities/usuario.entity");
const codigo_otp_entity_1 = require("./entities/codigo-otp.entity");
const paciente_entity_1 = require("../pacientes/entities/paciente.entity");
const config_1 = require("@nestjs/config");
const correo_service_1 = require("./services/correo.service");
const integracion_hospital_service_1 = require("./services/integracion-hospital.service");
const permisos_utils_1 = require("../permisos/permisos.utils");
const super_admin_util_1 = require("../common/utils/super-admin.util");
const entorno_util_1 = require("../common/utils/entorno.util");
let AutenticacionService = AutenticacionService_1 = class AutenticacionService {
    request;
    servicioJwt;
    correoService;
    hospitalService;
    configService;
    logger = new common_1.Logger(AutenticacionService_1.name);
    RONDAS_HASH = 12;
    MINUTOS_EXPIRACION_OTP = 10;
    MAX_INTENTOS_OTP = 3;
    LONGITUD_OTP = 6;
    MAX_SOLICITUDES_OTP_HORA = 5;
    MENSAJE_DATOS_NO_VALIDOS = 'No fue posible validar tus datos. Verifica tu tipo y número de documento y tu fecha de nacimiento.';
    constructor(request, servicioJwt, correoService, hospitalService, configService) {
        this.request = request;
        this.servicioJwt = servicioJwt;
        this.correoService = correoService;
        this.hospitalService = hospitalService;
        this.configService = configService;
    }
    get repositorioUsuario() {
        return this.request.tenantConexion.getRepository(usuario_entity_1.Usuario);
    }
    get repositorioOtp() {
        return this.request.tenantConexion.getRepository(codigo_otp_entity_1.CodigoOtp);
    }
    get repositorioPaciente() {
        return this.request.tenantConexion.getRepository(paciente_entity_1.Paciente);
    }
    hashearOtp(tipoDocumento, numeroDocumento, codigo) {
        const secreto = this.configService.get('OTP_SECRETO') || this.configService.get('JWT_SECRETO') || '';
        return crypto
            .createHmac('sha256', secreto)
            .update(`${tipoDocumento}|${numeroDocumento}|${codigo}`)
            .digest('base64url')
            .slice(0, 10);
    }
    hashesIguales(hashA, hashB) {
        const bufferA = Buffer.from(hashA || '', 'utf8');
        const bufferB = Buffer.from(hashB || '', 'utf8');
        return bufferA.length === bufferB.length && crypto.timingSafeEqual(bufferA, bufferB);
    }
    async validarLimiteSolicitudesOtp(tipoDocumento, numeroDocumento) {
        const haceUnaHora = new Date(Date.now() - 60 * 60 * 1000);
        const solicitudesRecientes = await this.repositorioOtp.count({
            where: { tipoDocumento, numeroDocumento, creadoEn: (0, typeorm_1.MoreThan)(haceUnaHora) },
        });
        if (solicitudesRecientes >= this.MAX_SOLICITUDES_OTP_HORA) {
            throw new common_1.HttpException('Has solicitado demasiadas claves dinámicas. Intenta de nuevo más tarde.', common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
    }
    async solicitarOtp(solicitarOtpDto) {
        const { tipoDocumento, numeroDocumento, fechaNacimiento, aceptaTratamientoDatos } = solicitarOtpDto;
        const numeroDocLimpio = String(numeroDocumento).trim();
        if (aceptaTratamientoDatos === false) {
            throw new common_1.BadRequestException('Debes autorizar el tratamiento de datos personales para continuar y recibir la clave dinámica.');
        }
        await this.validarLimiteSolicitudesOtp(tipoDocumento, numeroDocLimpio);
        let datosDemograficos = null;
        try {
            datosDemograficos = await this.hospitalService.consultarDatosDemograficos({
                tipoDocumento,
                numeroDocumento,
                fechaNacimiento,
            });
        }
        catch (errApi) {
            this.logger.warn(`⚠️ Error al consultar SAP PO (${errApi?.status ?? 'sin estado'}). Intentando localización en BD local...`);
            const pacienteLocal = await this.repositorioPaciente.findOne({
                where: { tipoDocumento, numeroDocumento: numeroDocLimpio },
            });
            if (pacienteLocal) {
                if (fechaNacimiento && pacienteLocal.fechaNacimiento) {
                    const fechaIngresadaNorm = this.hospitalService.normalizarFecha(fechaNacimiento);
                    const fechaBdNorm = this.hospitalService.normalizarFecha(new Date(pacienteLocal.fechaNacimiento).toISOString().slice(0, 10));
                    if (fechaIngresadaNorm && fechaBdNorm && fechaIngresadaNorm !== fechaBdNorm) {
                        throw new common_1.BadRequestException(this.MENSAJE_DATOS_NO_VALIDOS);
                    }
                }
                datosDemograficos = {
                    numeroPaciente: pacienteLocal.id,
                    nombres: pacienteLocal.nombres,
                    apellidos: pacienteLocal.apellidos,
                    nombreCompleto: `${pacienteLocal.nombres} ${pacienteLocal.apellidos}`.trim(),
                    tipoDocumento: pacienteLocal.tipoDocumento,
                    numeroDocumento: pacienteLocal.numeroDocumento,
                    fechaNacimiento: pacienteLocal.fechaNacimiento
                        ? new Date(pacienteLocal.fechaNacimiento).toISOString().slice(0, 10)
                        : fechaNacimiento,
                    correoElectronico: pacienteLocal.correoElectronico,
                    telefono: pacienteLocal.telefono,
                    direccion: pacienteLocal.direccion,
                    ciudad: pacienteLocal.ciudad,
                    genero: pacienteLocal.genero,
                };
                this.logger.log('✅ Paciente localizado en BD local para generación de OTP');
            }
            else if (errApi instanceof common_1.BadRequestException || errApi?.status === 404) {
                throw new common_1.BadRequestException(this.MENSAJE_DATOS_NO_VALIDOS);
            }
            else {
                throw new common_1.ServiceUnavailableException('El servicio de validación de pacientes no está disponible. Intenta de nuevo en unos minutos.');
            }
        }
        const correoPaciente = String(datosDemograficos?.correoElectronico ?? '').trim();
        const correoOverride = (0, entorno_util_1.obtenerCorreoOverride)(this.configService.get('MAIL_OVERRIDE_DESTINATARIO'));
        const correoEnvio = correoOverride || correoPaciente;
        if (!datosDemograficos || !correoEnvio) {
            throw new common_1.BadRequestException(this.MENSAJE_DATOS_NO_VALIDOS);
        }
        const correoFinal = correoPaciente || correoEnvio;
        const codigoOtp = crypto.randomInt(0, 10 ** this.LONGITUD_OTP).toString().padStart(this.LONGITUD_OTP, '0');
        const expiraEn = new Date(Date.now() + this.MINUTOS_EXPIRACION_OTP * 60 * 1000);
        await this.repositorioOtp.update({ tipoDocumento, numeroDocumento: numeroDocLimpio, usado: false }, { usado: true });
        const nuevoOtp = this.repositorioOtp.create({
            tipoDocumento,
            numeroDocumento: numeroDocLimpio,
            codigo: this.hashearOtp(tipoDocumento, numeroDocLimpio, codigoOtp),
            correo: correoFinal,
            telefono: datosDemograficos.telefono || null,
            datosPaciente: {
                ...datosDemograficos,
                aceptaTratamientoDatos: true,
                fechaAceptacionTratamientoDatos: new Date().toISOString(),
            },
            intentos: 0,
            maxIntentos: this.MAX_INTENTOS_OTP,
            expiraEn,
            usado: false,
        });
        await this.repositorioOtp.save(nuevoOtp);
        const tenant = this.request.tenant;
        const nombreEntidad = tenant?.nombreEntidad || 'Portal Paciente';
        const logoUrl = tenant?.logoUrl || '';
        const colorPrimario = tenant?.colorPrimario || '#075c39';
        const colorSecundario = tenant?.colorSecundario || '#9cc516';
        const nombreCompleto = `${datosDemograficos.nombres} ${datosDemograficos.apellidos}`.trim();
        await this.correoService.enviarCodigoOtp({
            destinatario: correoEnvio,
            nombrePaciente: nombreCompleto,
            codigoOtp,
            minutosValidez: this.MINUTOS_EXPIRACION_OTP,
            nombreEntidad,
            logoUrl,
            colorPrimario,
            colorSecundario,
        });
        const correoEnmascarado = this.enmascararCorreo(correoEnvio);
        const telefonoEnmascarado = datosDemograficos.telefono
            ? this.enmascararTelefono(datosDemograficos.telefono)
            : null;
        return {
            exito: true,
            mensaje: `Se ha enviado una clave dinámica de ${this.LONGITUD_OTP} dígitos a ${correoEnmascarado}`,
            datos: {
                correoDestino: correoEnmascarado,
                correoEnmascarado,
                telefonoEnmascarado,
                expiraEn,
            },
        };
    }
    async verificarOtp(verificarOtpDto) {
        const { tipoDocumento, numeroDocumento, codigoOtp } = verificarOtpDto;
        const registroOtp = await this.repositorioOtp.findOne({
            where: { tipoDocumento, numeroDocumento: String(numeroDocumento).trim(), usado: false },
            order: { creadoEn: 'DESC' },
        });
        if (!registroOtp) {
            throw new common_1.UnauthorizedException('No hay un código OTP activo para este documento. Por favor solicita uno nuevo.');
        }
        if (new Date() > new Date(registroOtp.expiraEn)) {
            registroOtp.usado = true;
            await this.repositorioOtp.save(registroOtp);
            throw new common_1.UnauthorizedException('La clave dinámica ha expirado. Por favor solicita una nueva.');
        }
        const resultadoIntento = await this.repositorioOtp
            .createQueryBuilder()
            .update(codigo_otp_entity_1.CodigoOtp)
            .set({ intentos: () => 'intentos + 1' })
            .where('id = :id AND usado = false AND intentos < max_intentos AND expira_en > now()', {
            id: registroOtp.id,
        })
            .execute();
        if (!resultadoIntento.affected) {
            await this.repositorioOtp.update({ id: registroOtp.id }, { usado: true });
            throw new common_1.UnauthorizedException('Has superado el número máximo de intentos permitidos. Por favor solicita un nuevo código.');
        }
        const registroActualizado = await this.repositorioOtp.findOne({ where: { id: registroOtp.id } });
        const intentosRestantes = (registroActualizado?.maxIntentos ?? 0) - (registroActualizado?.intentos ?? Number.MAX_SAFE_INTEGER);
        const hashIngresado = this.hashearOtp(registroOtp.tipoDocumento, registroOtp.numeroDocumento, codigoOtp);
        if (!this.hashesIguales(hashIngresado, registroOtp.codigo)) {
            if (intentosRestantes <= 0) {
                await this.repositorioOtp.update({ id: registroOtp.id }, { usado: true });
                throw new common_1.UnauthorizedException('Código dinámico incorrecto. Has agotado tus intentos, solicita una nueva clave.');
            }
            throw new common_1.UnauthorizedException(`Código dinámico incorrecto. Te quedan ${intentosRestantes} intento(s).`);
        }
        const resultadoConsumo = await this.repositorioOtp.update({ id: registroOtp.id, usado: false }, { usado: true });
        if (!resultadoConsumo.affected) {
            throw new common_1.UnauthorizedException('La clave dinámica ya fue utilizada. Por favor solicita una nueva.');
        }
        const usuarioExistente = await this.repositorioUsuario.findOne({
            where: { correoElectronico: registroOtp.correo },
        });
        if (usuarioExistente && usuarioExistente.rol !== usuario_entity_1.RolUsuario.PACIENTE) {
            this.logger.warn('⛔ Clave dinámica rechazada: el correo pertenece a una cuenta del personal.');
            throw new common_1.UnauthorizedException('No fue posible iniciar sesión con la clave dinámica. Comunícate con la institución.');
        }
        const datosDemograficos = registroOtp.datosPaciente || {};
        let paciente = await this.repositorioPaciente.findOne({
            where: { tipoDocumento, numeroDocumento: String(numeroDocumento).trim() },
        });
        if (!paciente) {
            let generoParsed = paciente_entity_1.GeneroPaciente.OTRO;
            if (datosDemograficos.genero === 'masculino' || datosDemograficos.genero === 'M' || datosDemograficos.genero === 'FEMENINO') {
                generoParsed = datosDemograficos.genero === 'FEMENINO' ? paciente_entity_1.GeneroPaciente.FEMENINO : paciente_entity_1.GeneroPaciente.MASCULINO;
            }
            paciente = this.repositorioPaciente.create({
                nombres: datosDemograficos.nombres || 'Paciente',
                apellidos: datosDemograficos.apellidos || '',
                tipoDocumento,
                numeroDocumento,
                fechaNacimiento: datosDemograficos.fechaNacimiento
                    ? new Date(datosDemograficos.fechaNacimiento)
                    : new Date('1990-01-01'),
                correoElectronico: registroOtp.correo,
                telefono: registroOtp.telefono || undefined,
                direccion: datosDemograficos.direccion || undefined,
                ciudad: datosDemograficos.ciudad || undefined,
                genero: generoParsed,
                estado: paciente_entity_1.EstadoPaciente.ACTIVO,
            });
            paciente = await this.repositorioPaciente.save(paciente);
        }
        else {
            if (datosDemograficos.nombres)
                paciente.nombres = datosDemograficos.nombres;
            if (datosDemograficos.apellidos !== undefined)
                paciente.apellidos = datosDemograficos.apellidos;
            if (datosDemograficos.direccion)
                paciente.direccion = datosDemograficos.direccion;
            if (datosDemograficos.ciudad)
                paciente.ciudad = datosDemograficos.ciudad;
            if (datosDemograficos.telefono)
                paciente.telefono = datosDemograficos.telefono;
            if (registroOtp.correo)
                paciente.correoElectronico = registroOtp.correo;
            paciente = await this.repositorioPaciente.save(paciente);
        }
        let usuario = usuarioExistente;
        if (!usuario) {
            const contrasenaGenerica = await bcrypt.hash(crypto.randomUUID(), this.RONDAS_HASH);
            usuario = this.repositorioUsuario.create({
                nombres: paciente.nombres,
                apellidos: paciente.apellidos,
                correoElectronico: registroOtp.correo,
                contrasena: contrasenaGenerica,
                rol: usuario_entity_1.RolUsuario.PACIENTE,
                activo: true,
            });
            usuario = await this.repositorioUsuario.save(usuario);
        }
        else {
            usuario.nombres = paciente.nombres;
            usuario.apellidos = paciente.apellidos;
            usuario = await this.repositorioUsuario.save(usuario);
        }
        const cargaJwt = {
            sub: usuario.id,
            tenant: this.request.tenant?.id,
            correoElectronico: usuario.correoElectronico,
            rol: usuario.rol,
            nombres: usuario.nombres,
            apellidos: usuario.apellidos,
            pacienteId: paciente.id,
            tipoDocumento: paciente.tipoDocumento,
            numeroDocumento: paciente.numeroDocumento,
        };
        const token = await this.servicioJwt.signAsync(cargaJwt);
        const { contrasena: _contrasena, ...usuarioSinContrasena } = usuario;
        const esSuperAdmin = (0, super_admin_util_1.esSuperAdminPlataforma)(usuario.correoElectronico, this.request.tenant);
        const permisosUsuario = (0, permisos_utils_1.calcularPermisosConsolidados)(usuario, esSuperAdmin);
        return {
            exito: true,
            mensaje: 'Autenticación exitosa',
            datos: {
                token,
                usuario: {
                    ...usuarioSinContrasena,
                    permisos: permisosUsuario,
                    esSuperAdmin,
                },
                paciente,
            },
        };
    }
    async iniciarSesion(iniciarSesionDto) {
        const usuario = await this.repositorioUsuario.findOne({
            where: { correoElectronico: iniciarSesionDto.correoElectronico, activo: true },
            relations: { rolEntidad: { permisos: true }, permisosDirectos: true },
        });
        if (!usuario) {
            throw new common_1.UnauthorizedException('Credenciales incorrectas');
        }
        const contrasenaValida = await bcrypt.compare(iniciarSesionDto.contrasena, usuario.contrasena);
        if (!contrasenaValida) {
            throw new common_1.UnauthorizedException('Credenciales incorrectas');
        }
        const esSuperAdmin = (0, super_admin_util_1.esSuperAdminPlataforma)(usuario.correoElectronico, this.request.tenant);
        const permisosUsuario = (0, permisos_utils_1.calcularPermisosConsolidados)(usuario, esSuperAdmin);
        const cargaJwt = {
            sub: usuario.id,
            tenant: this.request.tenant?.id,
            correoElectronico: usuario.correoElectronico,
            rol: usuario.rol,
        };
        const token = await this.servicioJwt.signAsync(cargaJwt);
        const { contrasena: _contrasena, ...usuarioSinContrasena } = usuario;
        return {
            exito: true,
            mensaje: 'Sesión iniciada exitosamente',
            datos: {
                token,
                usuario: {
                    ...usuarioSinContrasena,
                    permisos: permisosUsuario,
                    esSuperAdmin,
                },
            },
        };
    }
    async obtenerPerfilUsuario(usuario) {
        const { contrasena: _contrasena, ...perfilUsuario } = usuario;
        const esSuperAdmin = usuario.esSuperAdmin === true;
        const permisosUsuario = Array.isArray(usuario.permisos)
            ? usuario.permisos
            : (0, permisos_utils_1.calcularPermisosConsolidados)(usuario, esSuperAdmin);
        return {
            exito: true,
            mensaje: 'Perfil del usuario obtenido exitosamente',
            datos: {
                ...perfilUsuario,
                permisos: permisosUsuario,
                esSuperAdmin,
            },
        };
    }
    enmascararCorreo(correo) {
        if (!correo || !correo.includes('@'))
            return '******';
        const partes = correo.trim().split('@');
        if (partes.length !== 2)
            return '******';
        const [nombre, dominioCompleto] = partes;
        let nombreEnmascarado = '';
        if (nombre.length <= 2) {
            nombreEnmascarado = `${nombre[0] || '*'}${'*'.repeat(10)}`;
        }
        else {
            const parteVisible = nombre.slice(0, 2);
            const asteriscos = '*'.repeat(Math.max(10, nombre.length));
            nombreEnmascarado = `${parteVisible}${asteriscos}`;
        }
        const partesDominio = dominioCompleto.split('.');
        if (partesDominio.length >= 2) {
            const extension = partesDominio.slice(1).join('.');
            const nombreDominio = partesDominio[0];
            let domVisible = '';
            if (nombreDominio.length <= 3) {
                domVisible = `${nombreDominio.slice(0, 1)}****`;
            }
            else if (nombreDominio.length <= 6) {
                domVisible = `${nombreDominio.slice(0, 2)}****`;
            }
            else {
                const numVisibles = Math.min(8, Math.max(3, Math.floor(nombreDominio.length * 0.6)));
                domVisible = `${nombreDominio.slice(0, numVisibles)}****`;
            }
            return `${nombreEnmascarado}@${domVisible}.${extension}`;
        }
        return `${nombreEnmascarado}@****`;
    }
    enmascararTelefono(telefono) {
        if (!telefono)
            return '';
        const limpio = telefono.replace(/\D/g, '');
        if (limpio.length <= 3)
            return '*********';
        const primerDigito = limpio.slice(0, 1);
        const ultimosDos = limpio.slice(-2);
        const asteriscos = '*'.repeat(Math.max(9, limpio.length - 3));
        return `${primerDigito}${asteriscos}${ultimosDos}`;
    }
};
exports.AutenticacionService = AutenticacionService;
exports.AutenticacionService = AutenticacionService = AutenticacionService_1 = __decorate([
    (0, common_1.Injectable)({ scope: common_1.Scope.REQUEST }),
    __param(0, (0, common_1.Inject)(core_1.REQUEST)),
    __metadata("design:paramtypes", [Object, jwt_1.JwtService,
        correo_service_1.CorreoService,
        integracion_hospital_service_1.IntegracionHospitalService,
        config_1.ConfigService])
], AutenticacionService);
//# sourceMappingURL=autenticacion.service.js.map