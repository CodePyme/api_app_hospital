import { IsObject } from 'class-validator';

export class ActualizarParametrosDto {
  /**
   * Parámetros a cambiar: clave → valor nuevo, o null para volver al valor del .env.
   * Cada valor se valida contra el catálogo en el servicio (tipo, rango, URL y destino).
   */
  @IsObject({
    message: 'Los valores deben enviarse como un objeto clave → valor',
  })
  valores: Record<string, string | null>;
}
