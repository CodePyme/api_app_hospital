import {
  Injectable,
  UnauthorizedException,
    BadRequestException,
  Inject,
  Scope,
  Logger,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { MoreThan } from 'typeorm';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Usuario, RolUsuario } from './entities/usuario.entity';
import { CodigoOtp } from './entities/codigo-otp.entity';
import { Paciente, EstadoPaciente, GeneroPaciente } from '../pacientes/entities/paciente.entity';
import { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import { ConfigService } from '@nestjs/config';
import { SolicitarOtpDto } from './dto/solicitar-otp.dto';
import { VerificarOtpDto } from './dto/verificar-otp.dto';
import { RespuestaApi } from '../common/interfaces/respuesta-api.interface';
import { CorreoService } from './services/correo.service';
import { IntegracionHospitalService } from './services/integracion-hospital.service';
import { calcularPermisosConsolidados } from '../permisos/permisos.utils';
import { esSuperAdminPlataforma } from '../common/utils/super-admin.util';
import { obtenerCorreoOverride } from '../common/utils/entorno.util';

@Injectable({ scope: Scope.REQUEST })
export class AutenticacionService {
  private readonly logger = new Logger(AutenticacionService.name);
  private readonly RONDAS_HASH = 12;
  private readonly MINUTOS_EXPIRACION_OTP = 10;
  private readonly MAX_INTENTOS_OTP = 3;
  private readonly LONGITUD_OTP = 6;
  /** Máximo de claves OTP que se pueden solicitar por documento en una hora. */
  private readonly MAX_SOLICITUDES_OTP_HORA = 5;
  private readonly MENSAJE_DATOS_NO_VALIDOS =
    'No fue posible validar tus datos. Verifica tu tipo y número de documento y tu fecha de nacimiento.';

  constructor(
    @Inject(REQUEST) private readonly request: Request,
    private readonly servicioJwt: JwtService,
    private readonly correoService: CorreoService,
    private readonly hospitalService: IntegracionHospitalService,
    private readonly configService: ConfigService,
  ) {}

  private get repositorioUsuario() {
    return this.request.tenantConexion!.getRepository(Usuario);
  }

  private get repositorioOtp() {
    return this.request.tenantConexion!.getRepository(CodigoOtp);
  }

  private get repositorioPaciente() {
    return this.request.tenantConexion!.getRepository(Paciente);
  }

  /**
   * Calcula el HMAC-SHA256 de un código OTP ligado al documento. El código nunca se guarda
   * en claro: quien lea la BD no puede usarlo.
   *
   * @param tipoDocumento Tipo de documento del paciente.
   * @param numeroDocumento Número de documento del paciente.
   * @param codigo Código OTP en claro.
   * @returns HMAC truncado en base64url (10 caracteres).
   * @author calvarez
   */
  private hashearOtp(tipoDocumento: string, numeroDocumento: string, codigo: string): string {
    const secreto =
      this.configService.get<string>('OTP_SECRETO') || this.configService.get<string>('JWT_SECRETO') || '';
    return crypto
      .createHmac('sha256', secreto)
      .update(`${tipoDocumento}|${numeroDocumento}|${codigo}`)
      .digest('base64url')
      // 10 caracteres (60 bits) caben en la columna existente sin cambio de esquema; sin el
      // secreto del servidor no se puede derivar el código a partir del hash.
      .slice(0, 10);
  }

  /**
   * Compara dos hashes en tiempo constante (evita ataques de temporización).
   *
   * @param hashA Primer hash hexadecimal.
   * @param hashB Segundo hash hexadecimal.
   * @returns true si son iguales.
   * @author calvarez
   */
  private hashesIguales(hashA: string, hashB: string): boolean {
    const bufferA = Buffer.from(hashA || '', 'utf8');
    const bufferB = Buffer.from(hashB || '', 'utf8');
    return bufferA.length === bufferB.length && crypto.timingSafeEqual(bufferA, bufferB);
  }

  /**
   * Limita las solicitudes de OTP por documento (no solo por IP): frena el envío masivo de
   * correos a un paciente y la fuerza bruta rotando IPs.
   *
   * @param tipoDocumento Tipo de documento.
   * @param numeroDocumento Número de documento.
   * @author calvarez
   */
  private async validarLimiteSolicitudesOtp(tipoDocumento: string, numeroDocumento: string): Promise<void> {
    const haceUnaHora = new Date(Date.now() - 60 * 60 * 1000);
    const solicitudesRecientes = await this.repositorioOtp.count({
      where: { tipoDocumento, numeroDocumento, creadoEn: MoreThan(haceUnaHora) },
    });
    if (solicitudesRecientes >= this.MAX_SOLICITUDES_OTP_HORA) {
      throw new HttpException(
        'Has solicitado demasiadas claves dinámicas. Intenta de nuevo más tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Solicita el código OTP de 6 dígitos para un paciente
   * 1. Consulta datos demográficos al servicio hospitalario/SAP
   * 2. Genera código de 6 dígitos criptográficamente seguro
   * 3. Guarda el hash del OTP con TTL de 10 min y límite de intentos
   * 4. Envía correo corporativo personalizado con branding del tenant
   *
   * @modified calvarez 2026-12-01 - OTP de 6 dígitos guardado como HMAC, límite de solicitudes
   *   por documento y mensaje de error único (no revela si el documento existe ni si la fecha
   *   de nacimiento coincide).
   * @modified calvarez 2026-12-10 - Si SAP devuelve el paciente sin correo, en desarrollo se
   *   envía al MAIL_OVERRIDE_DESTINATARIO (ignorado en producción); el registro del OTP guarda el
   *   correo real del paciente y el override solo se usa como destino del envío.
   */
  async solicitarOtp(
    solicitarOtpDto: SolicitarOtpDto,
  ): Promise<RespuestaApi<{ correoDestino?: string; correoEnmascarado: string; telefonoEnmascarado: string | null; expiraEn: Date }>> {
    const { tipoDocumento, numeroDocumento, fechaNacimiento, aceptaTratamientoDatos } = solicitarOtpDto;
    const numeroDocLimpio = String(numeroDocumento).trim();

    // Validación de autorización de tratamiento de datos personales
    if (aceptaTratamientoDatos === false) {
      throw new BadRequestException(
        'Debes autorizar el tratamiento de datos personales para continuar y recibir la clave dinámica.',
      );
    }

    await this.validarLimiteSolicitudesOtp(tipoDocumento, numeroDocLimpio);

    let datosDemograficos: any = null;

    // 1. Consultar el servicio de integración hospitalario SAP PO
    try {
      datosDemograficos = await this.hospitalService.consultarDatosDemograficos({
        tipoDocumento,
        numeroDocumento,
        fechaNacimiento,
      });
    } catch (errApi: any) {
      this.logger.warn(
        `⚠️ Error al consultar SAP PO (${errApi?.status ?? 'sin estado'}). Intentando localización en BD local...`,
      );

      // Fallback: Si el paciente ya existe en nuestra base de datos local
      const pacienteLocal = await this.repositorioPaciente.findOne({
        where: { tipoDocumento, numeroDocumento: numeroDocLimpio },
      });

      if (pacienteLocal) {
        // Validar fecha de nacimiento si está especificada
        if (fechaNacimiento && pacienteLocal.fechaNacimiento) {
          const fechaIngresadaNorm = this.hospitalService.normalizarFecha(fechaNacimiento);
          const fechaBdNorm = this.hospitalService.normalizarFecha(
            new Date(pacienteLocal.fechaNacimiento).toISOString().slice(0, 10),
          );

          if (fechaIngresadaNorm && fechaBdNorm && fechaIngresadaNorm !== fechaBdNorm) {
            throw new BadRequestException(this.MENSAJE_DATOS_NO_VALIDOS);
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
      } else if (errApi instanceof BadRequestException || errApi?.status === 404) {
        // Mismo mensaje si el documento no existe o la fecha no coincide (evita enumeración)
        throw new BadRequestException(this.MENSAJE_DATOS_NO_VALIDOS);
      } else {
        throw new ServiceUnavailableException(
          'El servicio de validación de pacientes no está disponible. Intenta de nuevo en unos minutos.',
        );
      }
    }

    // SAP puede devolver al paciente sin correo. En desarrollo, MAIL_OVERRIDE_DESTINATARIO
    // permite recibir la clave igualmente; en producción el override se ignora.
    const correoPaciente = String(datosDemograficos?.correoElectronico ?? '').trim();
    const correoOverride = obtenerCorreoOverride(
      this.configService.get<string>('MAIL_OVERRIDE_DESTINATARIO'),
    );
    const correoEnvio = correoOverride || correoPaciente;

    if (!datosDemograficos || !correoEnvio) {
      throw new BadRequestException(this.MENSAJE_DATOS_NO_VALIDOS);
    }

    // En el registro del OTP (y luego en el paciente y el usuario) va el correo real del
    // paciente; el de override solo se usa cuando SAP no tiene ninguno.
    const correoFinal = correoPaciente || correoEnvio;

    // 2. Generar código de 6 dígitos (criptográficamente seguro)
    const codigoOtp = crypto.randomInt(0, 10 ** this.LONGITUD_OTP).toString().padStart(this.LONGITUD_OTP, '0');
    const expiraEn = new Date(Date.now() + this.MINUTOS_EXPIRACION_OTP * 60 * 1000);

    // 3. Invalidar códigos previos no utilizados para este documento
    await this.repositorioOtp.update(
      { tipoDocumento, numeroDocumento: numeroDocLimpio, usado: false },
      { usado: true },
    );

    // 4. Guardar nuevo registro de OTP en la base de datos del tenant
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

    // 5. Extraer configuración de branding del tenant actual
    const tenant = (this.request as any).tenant;
    const nombreEntidad = tenant?.nombreEntidad || 'Portal Paciente';
    const logoUrl = tenant?.logoUrl || '';
    const colorPrimario = tenant?.colorPrimario || '#075c39';
    const colorSecundario = tenant?.colorSecundario || '#9cc516';

    // 6. Enviar correo corporativo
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

  /**
   * Verifica el código OTP de 6 dígitos ingresado por el paciente o administrador
   * 1. Valida expiración, intentos y concordancia
   * 2. Sincroniza al paciente en la base de datos
   * 3. Sincroniza o crea el usuario correspondiente con su respectivo rol
   * 4. Emite el token JWT de sesión
   *
   * @modified calvarez 2026-12-01 - Intentos con incremento atómico (antes N peticiones simultáneas
   *   saltaban el límite), comparación de hash en tiempo constante, consumo atómico del código y
   *   búsqueda del paciente por tipo y número de documento.
   * @modified calvarez 2026-12-10 - Rechaza la sesión si el correo del OTP pertenece a una cuenta
   *   del personal (la clave dinámica solo emite sesiones con rol paciente).
   */
  async verificarOtp(
    verificarOtpDto: VerificarOtpDto,
  ): Promise<RespuestaApi<{ token: string; usuario: Omit<Usuario, 'contrasena'>; paciente: Paciente }>> {
    const { tipoDocumento, numeroDocumento, codigoOtp } = verificarOtpDto;

    const registroOtp = await this.repositorioOtp.findOne({
      where: { tipoDocumento, numeroDocumento: String(numeroDocumento).trim(), usado: false },
      order: { creadoEn: 'DESC' },
    });

    if (!registroOtp) {
      throw new UnauthorizedException(
        'No hay un código OTP activo para este documento. Por favor solicita uno nuevo.',
      );
    }

    // Verificar si expiró
    if (new Date() > new Date(registroOtp.expiraEn)) {
      registroOtp.usado = true;
      await this.repositorioOtp.save(registroOtp);
      throw new UnauthorizedException(
        'La clave dinámica ha expirado. Por favor solicita una nueva.',
      );
    }

    // Incremento ATÓMICO del intento: solo cuenta si el código sigue activo, vigente y con
    // intentos disponibles. Evita que peticiones simultáneas prueben varios códigos.
    const resultadoIntento = await this.repositorioOtp
      .createQueryBuilder()
      .update(CodigoOtp)
      .set({ intentos: () => 'intentos + 1' })
      .where('id = :id AND usado = false AND intentos < max_intentos AND expira_en > now()', {
        id: registroOtp.id,
      })
      .execute();

    if (!resultadoIntento.affected) {
      await this.repositorioOtp.update({ id: registroOtp.id }, { usado: true });
      throw new UnauthorizedException(
        'Has superado el número máximo de intentos permitidos. Por favor solicita un nuevo código.',
      );
    }

    // El incremento ya quedó registrado de forma atómica; se relee para informar lo restante
    const registroActualizado = await this.repositorioOtp.findOne({ where: { id: registroOtp.id } });
    const intentosRestantes =
      (registroActualizado?.maxIntentos ?? 0) - (registroActualizado?.intentos ?? Number.MAX_SAFE_INTEGER);

    // Verificar coincidencia de código (hash en tiempo constante)
    const hashIngresado = this.hashearOtp(registroOtp.tipoDocumento, registroOtp.numeroDocumento, codigoOtp);
    if (!this.hashesIguales(hashIngresado, registroOtp.codigo)) {
      if (intentosRestantes <= 0) {
        await this.repositorioOtp.update({ id: registroOtp.id }, { usado: true });
        throw new UnauthorizedException(
          'Código dinámico incorrecto. Has agotado tus intentos, solicita una nueva clave.',
        );
      }
      throw new UnauthorizedException(
        `Código dinámico incorrecto. Te quedan ${intentosRestantes} intento(s).`,
      );
    }

    // Consumir el código de forma atómica (un mismo código no puede abrir dos sesiones)
    const resultadoConsumo = await this.repositorioOtp.update(
      { id: registroOtp.id, usado: false },
      { usado: true },
    );
    if (!resultadoConsumo.affected) {
      throw new UnauthorizedException('La clave dinámica ya fue utilizada. Por favor solicita una nueva.');
    }

    // El usuario se identifica por correo: si ese correo es de una cuenta del personal, la
    // clave dinámica no puede abrir una sesión con ese rol. Se valida antes de tocar al
    // paciente o al usuario para no dejar cambios a medias.
    const usuarioExistente = await this.repositorioUsuario.findOne({
      where: { correoElectronico: registroOtp.correo },
    });
    if (usuarioExistente && usuarioExistente.rol !== RolUsuario.PACIENTE) {
      this.logger.warn('⛔ Clave dinámica rechazada: el correo pertenece a una cuenta del personal.');
      throw new UnauthorizedException(
        'No fue posible iniciar sesión con la clave dinámica. Comunícate con la institución.',
      );
    }

    // Sincronizar Paciente en BD
    const datosDemograficos = registroOtp.datosPaciente || {};
    let paciente = await this.repositorioPaciente.findOne({
      where: { tipoDocumento, numeroDocumento: String(numeroDocumento).trim() },
    });

    if (!paciente) {
      let generoParsed = GeneroPaciente.OTRO;
      if (datosDemograficos.genero === 'masculino' || datosDemograficos.genero === 'M' || datosDemograficos.genero === 'FEMENINO') {
        generoParsed = datosDemograficos.genero === 'FEMENINO' ? GeneroPaciente.FEMENINO : GeneroPaciente.MASCULINO;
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
        estado: EstadoPaciente.ACTIVO,
      });
      paciente = await this.repositorioPaciente.save(paciente);
    } else {
      // Actualizar datos con la información
      if (datosDemograficos.nombres) paciente.nombres = datosDemograficos.nombres;
      if (datosDemograficos.apellidos !== undefined) paciente.apellidos = datosDemograficos.apellidos;
      if (datosDemograficos.direccion) paciente.direccion = datosDemograficos.direccion;
      if (datosDemograficos.ciudad) paciente.ciudad = datosDemograficos.ciudad;
      if (datosDemograficos.telefono) paciente.telefono = datosDemograficos.telefono;
      if (registroOtp.correo) paciente.correoElectronico = registroOtp.correo;
      paciente = await this.repositorioPaciente.save(paciente);
    }

    // Sincronizar o crear usuario en BD.
    // El acceso vía OTP siempre corresponde al rol PACIENTE; los roles de personal
    // (ADMINISTRADOR, MEDICO, RECEPCIONISTA) se otorgan por gestión administrativa,
    // nunca automáticamente a partir de un documento o correo en el flujo de OTP.
    let usuario = usuarioExistente;

    if (!usuario) {
      const contrasenaGenerica = await bcrypt.hash(crypto.randomUUID(), this.RONDAS_HASH);
      usuario = this.repositorioUsuario.create({
        nombres: paciente.nombres,
        apellidos: paciente.apellidos,
        correoElectronico: registroOtp.correo,
        contrasena: contrasenaGenerica,
        rol: RolUsuario.PACIENTE,
        activo: true,
      });
      usuario = await this.repositorioUsuario.save(usuario);
    } else {
      usuario.nombres = paciente.nombres;
      usuario.apellidos = paciente.apellidos;
      usuario = await this.repositorioUsuario.save(usuario);
    }

    // Generar JWT
    const cargaJwt = {
      sub: usuario.id,
      // El token queda atado al tenant que lo emitió (no se puede reutilizar en otro)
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
    const esSuperAdmin = esSuperAdminPlataforma(usuario.correoElectronico, this.request.tenant);
    const permisosUsuario = calcularPermisosConsolidados(usuario, esSuperAdmin);

    return {
      exito: true,
      mensaje: 'Autenticación exitosa',
      datos: {
        token,
        usuario: {
          ...usuarioSinContrasena,
          permisos: permisosUsuario,
          esSuperAdmin,
        } as any,
        paciente,
      },
    };
  }


  async iniciarSesion(
    iniciarSesionDto: IniciarSesionDto,
  ): Promise<RespuestaApi<{ token: string; usuario: any }>> {
    const usuario = await this.repositorioUsuario.findOne({
      where: { correoElectronico: iniciarSesionDto.correoElectronico, activo: true },
      relations: { rolEntidad: { permisos: true }, permisosDirectos: true },
    });

    if (!usuario) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    const contrasenaValida = await bcrypt.compare(
      iniciarSesionDto.contrasena,
      usuario.contrasena,
    );

    if (!contrasenaValida) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    const esSuperAdmin = esSuperAdminPlataforma(usuario.correoElectronico, this.request.tenant);
    const permisosUsuario = calcularPermisosConsolidados(usuario, esSuperAdmin);

    const cargaJwt = {
      sub: usuario.id,
      // El token queda atado al tenant que lo emitió (no se puede reutilizar en otro)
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

  async obtenerPerfilUsuario(
    usuario: Usuario & { permisos?: string[]; esSuperAdmin?: boolean },
  ): Promise<RespuestaApi<any>> {
    const { contrasena: _contrasena, ...perfilUsuario } = usuario;
    const esSuperAdmin = usuario.esSuperAdmin === true;
    const permisosUsuario = Array.isArray(usuario.permisos)
      ? usuario.permisos
      : calcularPermisosConsolidados(usuario, esSuperAdmin);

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

  private enmascararCorreo(correo: string): string {
    if (!correo || !correo.includes('@')) return '******';
    const partes = correo.trim().split('@');
    if (partes.length !== 2) return '******';

    const [nombre, dominioCompleto] = partes;

    // Enmascarar nombre (ej: "johndoe" -> "jo************")
    let nombreEnmascarado = '';
    if (nombre.length <= 2) {
      nombreEnmascarado = `${nombre[0] || '*'}${ '*'.repeat(10) }`;
    } else {
      const parteVisible = nombre.slice(0, 2);
      const asteriscos = '*'.repeat(Math.max(10, nombre.length));
      nombreEnmascarado = `${parteVisible}${asteriscos}`;
    }

    // Enmascarar dominio (ej: "sanvicentefundacion.com" -> "sanvicen****.com")
    const partesDominio = dominioCompleto.split('.');
    if (partesDominio.length >= 2) {
      const extension = partesDominio.slice(1).join('.');
      const nombreDominio = partesDominio[0];
      let domVisible = '';
      if (nombreDominio.length <= 3) {
        domVisible = `${nombreDominio.slice(0, 1)}****`;
      } else if (nombreDominio.length <= 6) {
        domVisible = `${nombreDominio.slice(0, 2)}****`;
      } else {
        const numVisibles = Math.min(8, Math.max(3, Math.floor(nombreDominio.length * 0.6)));
        domVisible = `${nombreDominio.slice(0, numVisibles)}****`;
      }
      return `${nombreEnmascarado}@${domVisible}.${extension}`;
    }

    return `${nombreEnmascarado}@****`;
  }

  private enmascararTelefono(telefono: string): string {
    if (!telefono) return '';
    const limpio = telefono.replace(/\D/g, '');
    if (limpio.length <= 3) return '*********';
    const primerDigito = limpio.slice(0, 1);
    const ultimosDos = limpio.slice(-2);
    const asteriscos = '*'.repeat(Math.max(9, limpio.length - 3));
    return `${primerDigito}${asteriscos}${ultimosDos}`;
  }
}
