import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Scope,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';
import { FindOptionsWhere, In, Not } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Usuario, RolUsuario } from '../autenticacion/entities/usuario.entity';
import { Rol } from '../roles/entities/rol.entity';
import { Permiso } from '../permisos/entities/permiso.entity';
import { CrearUsuarioDto } from './dto/crear-usuario.dto';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto';
import { CambiarContrasenaDto } from './dto/cambiar-contrasena.dto';
import { RespuestaApi } from '../common/interfaces/respuesta-api.interface';
import { calcularPermisosConsolidados } from '../permisos/permisos.utils';
import {
  esCorreoSuperAdmin,
  obtenerCorreosSuperAdmin,
} from '../common/utils/super-admin.util';

/** Usuario autenticado tal como lo deja la estrategia JWT en req.user. */
interface UsuarioAutenticado {
  id?: string;
  permisos?: string[];
  esSuperAdmin?: boolean;
}

/** Relaciones necesarias para calcular los permisos efectivos de un usuario. */
const RELACIONES_PERMISOS = { rolEntidad: { permisos: true }, permisosDirectos: true } as const;

@Injectable({ scope: Scope.REQUEST })
export class UsuariosService {
  private readonly RONDAS_HASH = 12;

  constructor(@Inject(REQUEST) private readonly request: Request) {}

  private get repositorioUsuario() {
    return this.request.tenantConexion!.getRepository(Usuario);
  }

  private get repositorioRol() {
    return this.request.tenantConexion!.getRepository(Rol);
  }

  private get repositorioPermiso() {
    return this.request.tenantConexion!.getRepository(Permiso);
  }

  private get usuarioAutenticado(): UsuarioAutenticado | undefined {
    const usuario: UsuarioAutenticado | undefined = this.request.user;
    return usuario;
  }

  /**
   * Indica si quien hace la petición es super administrador de la plataforma
   * (flag calculado en la estrategia JWT: correo reservado + tenant plataforma).
   *
   * @returns true si es super administrador.
   * @author calvarez
   * @modified calvarez 2026-12-01 - Ya no se determina comparando el correo.
   */
  private get esSuperAdmin(): boolean {
    return this.usuarioAutenticado?.esSuperAdmin === true;
  }

  /**
   * Permisos efectivos de quien hace la petición.
   *
   * @returns Códigos de permiso del usuario autenticado.
   * @author calvarez
   */
  private get permisosActor(): string[] {
    const permisos = this.usuarioAutenticado?.permisos;
    return Array.isArray(permisos) ? permisos : [];
  }

  /**
   * Impide otorgar permisos que el usuario autenticado no tiene (escalamiento de privilegios).
   *
   * @param codigos Códigos de permiso que se pretenden otorgar.
   * @author calvarez
   */
  private validarPermisosOtorgables(codigos: string[]): void {
    const permisosActor = this.permisosActor;
    if (permisosActor.includes('*')) return;

    const noPermitidos = codigos.filter((codigo) => !permisosActor.includes(codigo));
    if (noPermitidos.length > 0) {
      throw new ForbiddenException(
        `No puedes otorgar permisos que no tienes: ${noPermitidos.join(', ')}`,
      );
    }
  }

  /**
   * Impide gestionar (editar, cambiar contraseña, eliminar) a un usuario con más privilegios
   * que quien hace la petición, p. ej. tomar la cuenta del administrador.
   *
   * @param objetivo Usuario a gestionar, con relaciones de permisos cargadas.
   * @author calvarez
   */
  private validarPuedeGestionar(objetivo: Usuario): void {
    if (this.permisosActor.includes('*')) return;

    const permisosObjetivo = calcularPermisosConsolidados(objetivo);
    if (permisosObjetivo.includes('*')) {
      throw new ForbiddenException('No puedes gestionar un usuario con más privilegios que tú.');
    }
    try {
      this.validarPermisosOtorgables(permisosObjetivo);
    } catch {
      throw new ForbiddenException('No puedes gestionar un usuario con más privilegios que tú.');
    }
  }

  /**
   * Indica si una cuenta está protegida (correo reservado del super administrador) y por lo
   * tanto oculta y no gestionable por quien no es super administrador.
   *
   * @param usuario Usuario a evaluar.
   * @returns true si la cuenta está protegida para el usuario autenticado.
   * @author calvarez
   */
  private esCuentaProtegida(usuario: Usuario): boolean {
    return !this.esSuperAdmin && esCorreoSuperAdmin(usuario.correoElectronico);
  }

  /**
   * Traduce el código del rol al enum legacy. Los roles creados por la clínica quedan como
   * PERSONALIZADO: antes se guardaban como ADMINISTRADOR y heredaban acceso total.
   *
   * @param codigoRol Código del rol asignado.
   * @returns Valor del enum de rol.
   * @author calvarez
   */
  private mapearRolEnum(codigoRol: string): RolUsuario {
    switch (codigoRol) {
      case 'administrador':
        return RolUsuario.ADMINISTRADOR;
      case 'medico':
        return RolUsuario.MEDICO;
      case 'recepcionista':
        return RolUsuario.RECEPCIONISTA;
      case 'paciente':
        return RolUsuario.PACIENTE;
      default:
        return RolUsuario.PERSONALIZADO;
    }
  }

  /**
   * Busca un rol con sus permisos y valida que el usuario autenticado pueda asignarlo.
   *
   * @param rolId Identificador del rol.
   * @returns Rol encontrado.
   * @author calvarez
   */
  private async obtenerRolAsignable(rolId: string): Promise<Rol> {
    const rol = await this.repositorioRol.findOne({
      where: { id: rolId },
      relations: { permisos: true },
    });
    if (!rol) {
      throw new NotFoundException('El rol especificado no existe');
    }
    const codigos = (rol.permisos ?? []).filter((p) => p?.activo).map((p) => p.codigo);
    this.validarPermisosOtorgables(codigos);
    return rol;
  }

  /**
   * Busca permisos directos y valida que el usuario autenticado pueda otorgarlos.
   *
   * @param permisoIds Identificadores de permisos.
   * @returns Permisos encontrados.
   * @author calvarez
   */
  private async obtenerPermisosAsignables(permisoIds: string[]): Promise<Permiso[]> {
    if (permisoIds.length === 0) return [];
    const permisos = await this.repositorioPermiso.findBy({ id: In(permisoIds) });
    this.validarPermisosOtorgables(permisos.map((p) => p.codigo));
    return permisos;
  }

  /**
   * Obtiene la lista de usuarios de plataforma (excluyendo pacientes de portal por defecto)
   *
   * @param incluirPacientes Si se incluyen los usuarios con rol paciente.
   * @returns Usuarios sin contraseña, con sus permisos consolidados.
   * @author calvarez
   * @modified calvarez 2026-12-01 - Cuentas protegidas según SUPER_ADMIN_CORREOS.
   */
  async obtenerUsuarios(incluirPacientes = false): Promise<RespuestaApi<any[]>> {
    const condicion: FindOptionsWhere<Usuario> = {};
    if (!incluirPacientes) {
      condicion.rol = Not(RolUsuario.PACIENTE);
    }
    const correosProtegidos = obtenerCorreosSuperAdmin();
    if (!this.esSuperAdmin && correosProtegidos.length > 0) {
      condicion.correoElectronico = Not(In(correosProtegidos));
    }

    const usuarios = await this.repositorioUsuario.find({
      where: condicion,
      relations: RELACIONES_PERMISOS,
      order: { creadoEn: 'DESC' },
    });

    const usuariosMapeados = usuarios.map((u) => {
      const { contrasena: _, ...resto } = u;
      return {
        ...resto,
        permisosConsolidados: calcularPermisosConsolidados(u),
      };
    });

    return {
      exito: true,
      mensaje: 'Usuarios obtenidos exitosamente',
      datos: usuariosMapeados,
    };
  }

  /**
   * Obtiene un usuario por id.
   *
   * @param id Identificador del usuario.
   * @returns Usuario sin contraseña.
   * @author calvarez
   * @modified calvarez 2026-12-01 - Cuentas protegidas según SUPER_ADMIN_CORREOS.
   */
  async obtenerPorId(id: string): Promise<RespuestaApi<any>> {
    const usuario = await this.repositorioUsuario.findOne({
      where: { id },
      relations: RELACIONES_PERMISOS,
    });

    if (!usuario || this.esCuentaProtegida(usuario)) {
      throw new NotFoundException(`Usuario con ID "${id}" no encontrado`);
    }

    const { contrasena: _, ...resto } = usuario;

    return {
      exito: true,
      mensaje: 'Usuario obtenido exitosamente',
      datos: {
        ...resto,
        permisosConsolidados: calcularPermisosConsolidados(usuario),
      },
    };
  }

  /**
   * Crea un usuario administrativo.
   *
   * @param crearUsuarioDto Datos del usuario.
   * @returns Usuario creado sin contraseña.
   * @author calvarez
   * @modified calvarez 2026-12-01 - Solo se otorgan permisos que el creador tiene, correos
   *   reservados bloqueados y roles personalizados sin acceso de administrador.
   */
  async crear(crearUsuarioDto: CrearUsuarioDto): Promise<RespuestaApi<any>> {
    const correoLimpio = crearUsuarioDto.correoElectronico.trim().toLowerCase();

    if (esCorreoSuperAdmin(correoLimpio) && !this.esSuperAdmin) {
      throw new ForbiddenException('El correo indicado está reservado.');
    }

    const existe = await this.repositorioUsuario.findOne({
      where: { correoElectronico: correoLimpio },
    });

    if (existe) {
      throw new ConflictException(`Ya existe un usuario con el correo "${correoLimpio}"`);
    }

    const rol = await this.obtenerRolAsignable(crearUsuarioDto.rolId);
    const permisosDirectos = await this.obtenerPermisosAsignables(crearUsuarioDto.permisoIds ?? []);

    const contrasenaHasheada = await bcrypt.hash(crearUsuarioDto.contrasena, this.RONDAS_HASH);

    const nuevoUsuario = this.repositorioUsuario.create({
      nombres: crearUsuarioDto.nombres.trim(),
      apellidos: crearUsuarioDto.apellidos.trim(),
      correoElectronico: correoLimpio,
      contrasena: contrasenaHasheada,
      rol: this.mapearRolEnum(rol.codigo),
      rolId: rol.id,
      rolEntidad: rol,
      permisosDirectos,
      activo: crearUsuarioDto.activo !== undefined ? crearUsuarioDto.activo : true,
    });

    const guardado = await this.repositorioUsuario.save(nuevoUsuario);
    const { contrasena: _, ...resto } = guardado;

    return {
      exito: true,
      mensaje: 'Usuario administrativo creado exitosamente',
      datos: {
        ...resto,
        permisosConsolidados: calcularPermisosConsolidados(guardado),
      },
    };
  }

  /**
   * Actualiza un usuario administrativo.
   *
   * @param id Identificador del usuario.
   * @param actualizarUsuarioDto Datos a actualizar.
   * @returns Usuario actualizado sin contraseña.
   * @author calvarez
   * @modified calvarez 2026-12-01 - No se puede editar a alguien con más privilegios ni el propio
   *   rol/permisos; solo se otorgan permisos que el editor tiene; correos reservados bloqueados.
   */
  async actualizar(id: string, actualizarUsuarioDto: ActualizarUsuarioDto): Promise<RespuestaApi<any>> {
    const usuario = await this.repositorioUsuario.findOne({
      where: { id },
      relations: RELACIONES_PERMISOS,
    });

    if (!usuario || this.esCuentaProtegida(usuario)) {
      throw new NotFoundException(`Usuario con ID "${id}" no encontrado`);
    }

    this.validarPuedeGestionar(usuario);

    const esElMismo = usuario.id === this.usuarioAutenticado?.id;
    if (
      esElMismo &&
      (actualizarUsuarioDto.rolId !== undefined ||
        actualizarUsuarioDto.permisoIds !== undefined ||
        actualizarUsuarioDto.activo === false)
    ) {
      throw new ForbiddenException('No puedes modificar tu propio rol, permisos ni estado.');
    }

    if (actualizarUsuarioDto.correoElectronico) {
      const correoLimpio = actualizarUsuarioDto.correoElectronico.trim().toLowerCase();
      if (correoLimpio !== usuario.correoElectronico) {
        if (esCorreoSuperAdmin(usuario.correoElectronico)) {
          throw new BadRequestException('No se puede modificar el correo del super administrador');
        }
        if (esCorreoSuperAdmin(correoLimpio) && !this.esSuperAdmin) {
          throw new ForbiddenException('El correo indicado está reservado.');
        }

        const existeOtro = await this.repositorioUsuario.findOne({
          where: { correoElectronico: correoLimpio, id: Not(id) },
        });

        if (existeOtro) {
          throw new ConflictException(`Ya existe otro usuario con el correo "${correoLimpio}"`);
        }
        usuario.correoElectronico = correoLimpio;
      }
    }

    if (actualizarUsuarioDto.nombres !== undefined) usuario.nombres = actualizarUsuarioDto.nombres.trim();
    if (actualizarUsuarioDto.apellidos !== undefined) usuario.apellidos = actualizarUsuarioDto.apellidos.trim();

    if (actualizarUsuarioDto.contrasena && actualizarUsuarioDto.contrasena.trim().length >= 10) {
      usuario.contrasena = await bcrypt.hash(actualizarUsuarioDto.contrasena.trim(), this.RONDAS_HASH);
    }

    if (actualizarUsuarioDto.activo !== undefined) {
      if (esCorreoSuperAdmin(usuario.correoElectronico) && !actualizarUsuarioDto.activo) {
        throw new BadRequestException('No se puede desactivar al super administrador');
      }
      usuario.activo = actualizarUsuarioDto.activo;
    }

    if (actualizarUsuarioDto.rolId !== undefined) {
      const rol = await this.obtenerRolAsignable(actualizarUsuarioDto.rolId);
      usuario.rolId = rol.id;
      usuario.rolEntidad = rol;
      usuario.rol = this.mapearRolEnum(rol.codigo);
    }

    if (actualizarUsuarioDto.permisoIds !== undefined) {
      usuario.permisosDirectos = await this.obtenerPermisosAsignables(actualizarUsuarioDto.permisoIds);
    }

    const guardado = await this.repositorioUsuario.save(usuario);
    const { contrasena: _, ...resto } = guardado;

    return {
      exito: true,
      mensaje: 'Usuario actualizado exitosamente',
      datos: {
        ...resto,
        permisosConsolidados: calcularPermisosConsolidados(guardado),
      },
    };
  }

  /**
   * Cambia la contraseña de un usuario.
   *
   * @param id Identificador del usuario.
   * @param dto Nueva contraseña.
   * @returns Respuesta sin datos.
   * @author calvarez
   * @modified calvarez 2026-12-01 - No se puede cambiar la contraseña de alguien con más privilegios
   *   (toma de la cuenta del administrador).
   */
  async cambiarContrasena(id: string, dto: CambiarContrasenaDto): Promise<RespuestaApi<null>> {
    const usuario = await this.repositorioUsuario.findOne({
      where: { id },
      relations: RELACIONES_PERMISOS,
    });
    if (!usuario || this.esCuentaProtegida(usuario)) {
      throw new NotFoundException(`Usuario con ID "${id}" no encontrado`);
    }

    this.validarPuedeGestionar(usuario);

    usuario.contrasena = await bcrypt.hash(dto.nuevaContrasena.trim(), this.RONDAS_HASH);
    await this.repositorioUsuario.save(usuario);

    return {
      exito: true,
      mensaje: 'Contraseña actualizada exitosamente',
      datos: null,
    };
  }

  /**
   * Elimina un usuario.
   *
   * @param id Identificador del usuario.
   * @returns Respuesta sin datos.
   * @author calvarez
   * @modified calvarez 2026-12-01 - No se puede eliminar a alguien con más privilegios ni a sí mismo.
   */
  async eliminar(id: string): Promise<RespuestaApi<null>> {
    const usuario = await this.repositorioUsuario.findOne({
      where: { id },
      relations: RELACIONES_PERMISOS,
    });
    if (!usuario || this.esCuentaProtegida(usuario)) {
      throw new NotFoundException(`Usuario con ID "${id}" no encontrado`);
    }

    if (esCorreoSuperAdmin(usuario.correoElectronico)) {
      throw new BadRequestException('No se puede eliminar al super administrador de la plataforma');
    }
    if (usuario.id === this.usuarioAutenticado?.id) {
      throw new ForbiddenException('No puedes eliminar tu propia cuenta.');
    }

    this.validarPuedeGestionar(usuario);

    await this.repositorioUsuario.remove(usuario);

    return {
      exito: true,
      mensaje: 'Usuario eliminado exitosamente',
      datos: null,
    };
  }
}
