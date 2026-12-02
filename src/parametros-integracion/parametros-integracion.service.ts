import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Scope,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { In } from 'typeorm';
import {
  CATALOGO_INTEGRACIONES,
  DefinicionIntegracion,
} from './constantes/catalogo-parametros';
import { ParametroIntegracion } from './entities/parametro-integracion.entity';
import { AuditoriaParametro } from './entities/auditoria-parametro.entity';
import { ParametrosCacheService } from './parametros-cache.service';
import { cifradoDisponible, cifrarValor } from './utils/cifrado-parametros';
import {
  origenDeUrl,
  validarValorParametro,
} from './utils/validacion-parametros';
import { RespuestaApi } from '../common/interfaces/respuesta-api.interface';

/** Origen del valor efectivo de un parámetro. */
export type FuenteParametro = 'bd' | 'env' | 'sin_configurar';

export interface ParametroVista {
  clave: string;
  etiqueta: string;
  descripcion: string;
  tipo: string;
  minimo?: number;
  maximo?: number;
  /** Valor efectivo; null para los secretos (nunca se devuelven). */
  valor: string | null;
  configurado: boolean;
  fuente: FuenteParametro;
  actualizadoEn: Date | null;
}

export interface IntegracionVista {
  codigo: string;
  nombre: string;
  descripcion: string;
  parametros: ParametroVista[];
}

interface UsuarioSesion {
  id?: string;
  correoElectronico?: string;
}

const MASCARA_SECRETO = '********';

@Injectable({ scope: Scope.REQUEST })
export class ParametrosIntegracionService {
  private readonly logger = new Logger(ParametrosIntegracionService.name);

  constructor(
    @Inject(REQUEST) private readonly request: Request,
    private readonly configService: ConfigService,
    private readonly cache: ParametrosCacheService,
  ) {}

  private get repositorioParametro() {
    return this.request.tenantConexion!.getRepository(ParametroIntegracion);
  }

  private get repositorioAuditoria() {
    return this.request.tenantConexion!.getRepository(AuditoriaParametro);
  }

  /**
   * Valor efectivo de un parámetro de integración: el guardado en la BD del tenant y, si no
   * existe, la variable del .env con el mismo nombre. Reemplaza a configService.get en las
   * integraciones, con la misma firma.
   *
   * @param clave Nombre del parámetro (igual a la variable del .env).
   * @param defecto Valor si no está ni en BD ni en el .env.
   * @returns Valor efectivo.
   * @author calvarez
   */
  obtener<T = string>(clave: string, defecto?: T): T {
    const guardado = this.request?.parametrosIntegracion?.[clave];
    if (guardado !== undefined && guardado !== '')
      return guardado as unknown as T;
    const delEntorno = this.configService.get<T>(clave);
    if (
      delEntorno !== undefined &&
      delEntorno !== null &&
      (delEntorno as unknown) !== ''
    )
      return delEntorno;
    return defecto as T;
  }

  /**
   * Valor que tendría el parámetro solo con el .env (sin la BD).
   *
   * @param clave Nombre del parámetro.
   * @returns Valor del .env o undefined.
   * @author calvarez
   */
  private valorEntorno(clave: string): string | undefined {
    const valor = this.configService.get<string>(clave);
    return valor !== undefined && valor !== null && String(valor) !== ''
      ? String(valor)
      : undefined;
  }

  /**
   * Busca una integración del catálogo.
   *
   * @param codigo Código de la integración.
   * @returns Definición de la integración.
   * @author calvarez
   */
  private obtenerIntegracion(codigo: string): DefinicionIntegracion {
    const integracion = CATALOGO_INTEGRACIONES.find((i) => i.codigo === codigo);
    if (!integracion)
      throw new NotFoundException('La integración indicada no existe.');
    return integracion;
  }

  /**
   * Lista todas las integraciones con el valor efectivo y el origen de cada parámetro.
   * Los secretos nunca se devuelven: solo si están configurados.
   *
   * @returns Integraciones con sus parámetros.
   * @author calvarez
   */
  async listar(): Promise<
    RespuestaApi<{
      integraciones: IntegracionVista[];
      cifradoDisponible: boolean;
    }>
  > {
    const filas = await this.repositorioParametro.find();
    const porClave = new Map(filas.map((f) => [f.clave, f]));
    const guardados = this.request.parametrosIntegracion ?? {};

    const integraciones = CATALOGO_INTEGRACIONES.map((integracion) => ({
      codigo: integracion.codigo,
      nombre: integracion.nombre,
      descripcion: integracion.descripcion,
      parametros: integracion.parametros.map((definicion): ParametroVista => {
        const fila = porClave.get(definicion.clave);
        const enBd =
          fila !== undefined && guardados[definicion.clave] !== undefined;
        const delEntorno = this.valorEntorno(definicion.clave);
        const efectivo = enBd ? guardados[definicion.clave] : delEntorno;
        const fuente: FuenteParametro = enBd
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
      datos: { integraciones, cifradoDisponible: cifradoDisponible() },
    };
  }

  /**
   * Guarda o restablece (valor null = volver al .env) parámetros de una integración.
   * Controles: tipo y formato de cada valor, destinos permitidos, secretos cifrados, y si cambia
   * el servidor de la integración se exige ingresar de nuevo sus secretos (así nadie puede
   * redirigir la integración a otro servidor y recibir las credenciales guardadas).
   *
   * @param codigoIntegracion Código de la integración.
   * @param valores Mapa clave → valor nuevo (null = restablecer al .env).
   * @param usuario Usuario que hace el cambio.
   * @param ip IP de origen.
   * @returns Integraciones actualizadas.
   * @author calvarez
   */
  async actualizar(
    codigoIntegracion: string,
    valores: Record<string, string | null>,
    usuario: UsuarioSesion,
    ip?: string,
  ): Promise<
    RespuestaApi<{
      integraciones: IntegracionVista[];
      cifradoDisponible: boolean;
    }>
  > {
    const integracion = this.obtenerIntegracion(codigoIntegracion);
    const claves = Object.keys(valores ?? {});
    if (claves.length === 0)
      throw new BadRequestException(
        'No se enviaron parámetros para actualizar.',
      );

    const definiciones = new Map(
      integracion.parametros.map((p) => [p.clave, p]),
    );
    const errores: string[] = [];
    for (const clave of claves) {
      const definicion = definiciones.get(clave);
      if (!definicion) {
        errores.push(`${clave}: no pertenece a ${integracion.nombre}.`);
        continue;
      }
      const valor = valores[clave];
      if (valor === null) continue;
      const error = validarValorParametro(definicion, valor);
      if (error) errores.push(error);
      if (definicion.tipo === 'secreto' && !cifradoDisponible()) {
        errores.push(
          `${definicion.etiqueta}: para guardar contraseñas en el portal se debe configurar PARAMETROS_CLAVE_CIFRADO en el servidor.`,
        );
      }
    }
    if (errores.length > 0) throw new BadRequestException(errores);

    // Cambio de servidor → se exigen de nuevo los secretos configurados de la integración
    const guardados = this.request.parametrosIntegracion ?? {};
    const efectivo = (clave: string) =>
      guardados[clave] ?? this.valorEntorno(clave);
    const cambiaDestino = integracion.parametros
      .filter((p) => p.tipo === 'url' && incluyeClave(claves, p.clave))
      .some((p) => {
        const nuevo =
          valores[p.clave] === null
            ? this.valorEntorno(p.clave)
            : (valores[p.clave] as string).trim();
        return origenDeUrl(nuevo) !== origenDeUrl(efectivo(p.clave));
      });
    if (cambiaDestino) {
      const secretosFaltantes = integracion.parametros.filter(
        (p) =>
          p.tipo === 'secreto' &&
          efectivo(p.clave) !== undefined &&
          typeof valores[p.clave] !== 'string',
      );
      if (secretosFaltantes.length > 0) {
        throw new BadRequestException(
          `Al cambiar el servidor de ${integracion.nombre} debe ingresar de nuevo: ${secretosFaltantes
            .map((p) => p.etiqueta)
            .join(', ')}.`,
        );
      }
    }

    const filasActuales = await this.repositorioParametro.find({
      where: { clave: In(claves) },
    });
    const actuales = new Map(filasActuales.map((f) => [f.clave, f]));

    await this.request.tenantConexion!.transaction(async (gestor) => {
      for (const clave of claves) {
        const definicion = definiciones.get(clave)!;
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
              .getRepository(ParametroIntegracion)
              .delete({ id: anterior.id });
        } else {
          const valorGuardado = esSecreto ? cifrarValor(nuevo) : nuevo.trim();
          await gestor.getRepository(ParametroIntegracion).save({
            ...(anterior ? { id: anterior.id } : {}),
            clave,
            valor: valorGuardado,
            esSecreto,
            actualizadoPorId: usuario?.id ?? null,
          });
        }

        await gestor.getRepository(AuditoriaParametro).save({
          clave,
          accion: nuevo === null ? 'restablecer' : 'actualizar',
          valorAnterior: valorAnteriorAuditado,
          valorNuevo:
            nuevo === null ? null : esSecreto ? MASCARA_SECRETO : nuevo.trim(),
          usuarioId: usuario?.id ?? null,
          usuarioCorreo: usuario?.correoElectronico ?? null,
          ip: ip ? String(ip).slice(0, 64) : null,
        });
      }
    });

    this.logger.log(
      `⚙️ [AUDITORÍA] Usuario ${usuario?.id} actualizó ${claves.length} parámetro(s) de ${integracion.codigo}`,
    );

    // Recargar para esta misma respuesta y descartar la caché del tenant
    const idTenant = this.request.tenant?.id as string;
    this.cache.invalidar(idTenant);
    this.request.parametrosIntegracion = await this.cache.obtener(
      idTenant,
      this.request.tenantConexion!,
    );
    return this.listar();
  }

  /**
   * Últimos cambios de parámetros (más recientes primero).
   *
   * @param limite Cantidad máxima de registros (1 a 200).
   * @returns Registros de auditoría.
   * @author calvarez
   */
  async auditoria(limite = 50): Promise<RespuestaApi<AuditoriaParametro[]>> {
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
}

/**
 * Indica si una clave está en la lista.
 *
 * @param claves Lista de claves.
 * @param clave Clave a buscar.
 * @returns true si está.
 * @author calvarez
 */
function incluyeClave(claves: string[], clave: string): boolean {
  return claves.includes(clave);
}
