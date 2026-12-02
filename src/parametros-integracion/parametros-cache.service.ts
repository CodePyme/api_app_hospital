import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ParametroIntegracion } from './entities/parametro-integracion.entity';
import { descifrarValor } from './utils/cifrado-parametros';

interface EntradaCache {
  valores: Record<string, string>;
  expiraEn: number;
}

/**
 * Caché en memoria de los parámetros de integración por tenant (60 s). Evita consultar la BD
 * en cada petición; se invalida al guardar cambios.
 */
@Injectable()
export class ParametrosCacheService {
  private readonly logger = new Logger(ParametrosCacheService.name);
  private readonly TTL_MS = 60 * 1000;
  private readonly cache = new Map<string, EntradaCache>();

  /**
   * Devuelve los parámetros guardados del tenant, ya descifrados.
   *
   * @param idTenant Identificador del tenant.
   * @param conexion Conexión a la BD del tenant.
   * @returns Mapa clave → valor (solo los guardados en BD).
   * @author calvarez
   */
  async obtener(
    idTenant: string,
    conexion: DataSource,
  ): Promise<Record<string, string>> {
    const entrada = this.cache.get(idTenant);
    if (entrada && entrada.expiraEn > Date.now()) return entrada.valores;

    const valores: Record<string, string> = {};
    try {
      const filas = await conexion.getRepository(ParametroIntegracion).find();
      for (const fila of filas) {
        if (fila.esSecreto) {
          const claro = descifrarValor(fila.valor);
          if (claro === null) {
            this.logger.error(
              `❌ No se pudo descifrar el parámetro ${fila.clave}: se usará el .env`,
            );
            continue;
          }
          valores[fila.clave] = claro;
        } else {
          valores[fila.clave] = fila.valor;
        }
      }
    } catch (error: unknown) {
      // Tabla aún no creada (despliegue sin migración): se sigue con el .env
      const detalle = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `⚠️ No se pudieron leer los parámetros de integración: ${detalle}`,
      );
    }

    this.cache.set(idTenant, { valores, expiraEn: Date.now() + this.TTL_MS });
    return valores;
  }

  /**
   * Descarta la caché de un tenant (después de guardar cambios).
   *
   * @param idTenant Identificador del tenant.
   * @author calvarez
   */
  invalidar(idTenant: string): void {
    this.cache.delete(idTenant);
  }
}
