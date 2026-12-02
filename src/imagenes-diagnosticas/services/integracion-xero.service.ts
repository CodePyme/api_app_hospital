import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Parámetros de entrada para solicitar un ticket de visualización a Xero.
 */
export interface SolicitudTicketXero {
  /** Identificador del paciente en Enterprise Imaging (PatientID). */
  identificadorPaciente: string;
  /** Número de acceso del estudio (AccessionNumber). Si no se envía, se muestran todos los estudios. */
  numeroAcceso?: string;
}

/**
 * Resultado de la generación del ticket: URL lista para incrustar en un iframe o abrir en ventana.
 */
export interface ResultadoVisorXero {
  urlVisor: string;
  duracionSegundos: number;
  modo: 'paciente' | 'estudio';
}

/**
 * Cliente HTTP de la API de tickets de Agfa Xero Viewer (Enterprise Imaging 8.2).
 * Toda la configuración (URLs, credenciales, tema, rol, duración) se toma del .env
 * para que pueda cambiarse por entorno o por cambio de proveedor sin tocar código.
 */
@Injectable()
export class IntegracionXeroService {
  private readonly logger = new Logger(IntegracionXeroService.name);

  /** Caracteres permitidos en un ticket ya codificado para URI (evita inyectar parámetros en la URL del visor). */
  private static readonly PATRON_TICKET_VALIDO =
    /^[A-Za-z0-9%._~+\-/=]{4,512}$/;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Lee una variable de entorno obligatoria y lanza un error claro si falta.
   *
   * @param nombre Nombre de la variable de entorno.
   * @returns Valor de la variable sin espacios al inicio/fin.
   * @author calvarez
   */
  private obtenerVariableObligatoria(nombre: string): string {
    const valor = this.configService.get<string>(nombre);
    if (!valor || !String(valor).trim()) {
      this.logger.error(
        `❌ La variable ${nombre} no está configurada en el archivo .env`,
      );
      throw new ServiceUnavailableException(
        'El visor de imágenes diagnósticas no está configurado. Comuníquese con la institución.',
      );
    }
    return String(valor).trim();
  }

  /**
   * Lee una variable de entorno opcional devolviendo un valor por defecto.
   *
   * @param nombre Nombre de la variable de entorno.
   * @param valorPorDefecto Valor usado si la variable no existe o está vacía.
   * @returns Valor configurado o el valor por defecto.
   * @author calvarez
   */
  private obtenerVariable(nombre: string, valorPorDefecto: string): string {
    const valor = this.configService.get<string>(nombre);
    return valor && String(valor).trim()
      ? String(valor).trim()
      : valorPorDefecto;
  }

  /**
   * Duración del ticket en segundos (XERO_DURACION_TICKET_SEG).
   *
   * @returns Segundos de vigencia del ticket.
   * @author calvarez
   */
  private obtenerDuracionTicket(): number {
    const duracion = parseInt(
      this.obtenerVariable('XERO_DURACION_TICKET_SEG', '600'),
      10,
    );
    return Number.isFinite(duracion) && duracion > 0 ? duracion : 600;
  }

  /**
   * Tiempo máximo de espera de la petición al servidor Xero (XERO_TIMEOUT_MS).
   *
   * @returns Milisegundos de timeout.
   * @author calvarez
   */
  private obtenerTimeout(): number {
    const timeout = parseInt(
      this.obtenerVariable('XERO_TIMEOUT_MS', '10000'),
      10,
    );
    return Number.isFinite(timeout) && timeout > 0 ? timeout : 10000;
  }

  /**
   * Construye el identificador de paciente que espera Xero a partir del formato
   * configurado en XERO_FORMATO_ID_PACIENTE (ej. "{numeroDocumento}" o "{tipoDocumento}{numeroDocumento}").
   *
   * @param tipoDocumento Tipo de documento del paciente (CC, TI, ...).
   * @param numeroDocumento Número de documento del paciente.
   * @returns Identificador del paciente para Enterprise Imaging.
   * @author calvarez
   */
  construirIdentificadorPaciente(
    tipoDocumento: string,
    numeroDocumento: string,
  ): string {
    const formato = this.obtenerVariable(
      'XERO_FORMATO_ID_PACIENTE',
      '{numeroDocumento}',
    );
    return formato
      .replaceAll('{tipoDocumento}', (tipoDocumento || '').trim().toUpperCase())
      .replaceAll('{numeroDocumento}', (numeroDocumento || '').trim());
  }

  /**
   * Arma la URL de la API de tickets con los parámetros definidos en el documento
   * "SVF - Agfa Nola - Integración Xero E.I. 8.2" (ticketUser, ticketDuration,
   * ticketRoles, uriEncodedTicket, queryConstraints e initialDisplay).
   *
   * @param solicitud Paciente y, opcionalmente, número de acceso del estudio.
   * @returns URL completa para solicitar el ticket.
   * @author calvarez
   */
  private construirUrlTicket(solicitud: SolicitudTicketXero): URL {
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
      restricciones.set('AccessionNumber', solicitud.numeroAcceso as string);

    const visualizacionInicial = new URLSearchParams({ theme: tema });
    restricciones.forEach((valor, clave) =>
      visualizacionInicial.set(clave, valor),
    );

    let url: URL;
    try {
      url = new URL(urlTicket);
    } catch {
      this.logger.error(
        `❌ XERO_URL_TICKET no es una URL válida: ${urlTicket}`,
      );
      throw new ServiceUnavailableException(
        'La URL del servicio de imágenes diagnósticas no es válida.',
      );
    }

    url.searchParams.set('ticketUser', usuario);
    url.searchParams.set(
      'ticketDuration',
      String(this.obtenerDuracionTicket()),
    );
    url.searchParams.set(
      'ticketRoles',
      this.obtenerVariable('XERO_ROLES_TICKET', 'EprUser'),
    );
    url.searchParams.set('uriEncodedTicket', 'true');
    url.searchParams.set('queryConstraints', restricciones.toString());
    url.searchParams.set('initialDisplay', visualizacionInicial.toString());
    return url;
  }

  /**
   * Construye la URL de redención del ticket sobre el visor (o el reverse proxy configurado).
   *
   * @param ticket Ticket devuelto por Xero, ya codificado para URI.
   * @returns URL del visor con el ticket.
   * @author calvarez
   */
  private construirUrlVisor(ticket: string): string {
    const urlVisor = this.obtenerVariableObligatoria('XERO_URL_VISOR');
    try {
      const url = new URL(urlVisor);
      url.search = '';
      return `${url.toString()}?ticket=${ticket}`;
    } catch {
      this.logger.error(`❌ XERO_URL_VISOR no es una URL válida: ${urlVisor}`);
      throw new ServiceUnavailableException(
        'La URL del visor de imágenes diagnósticas no es válida.',
      );
    }
  }

  /**
   * Solicita a Xero un ticket de un solo uso y devuelve la URL del visor para el paciente
   * (todos sus estudios) o para un estudio puntual si se envía el número de acceso.
   *
   * @param solicitud Paciente y, opcionalmente, número de acceso del estudio.
   * @returns URL del visor, vigencia del ticket y modo de visualización.
   * @author calvarez
   */
  async generarAccesoVisor(
    solicitud: SolicitudTicketXero,
  ): Promise<ResultadoVisorXero> {
    if (!solicitud.identificadorPaciente) {
      throw new BadRequestException(
        'No se encontró la identificación del paciente.',
      );
    }

    const url = this.construirUrlTicket(solicitud);
    const usuario = this.obtenerVariableObligatoria('XERO_USUARIO');
    const clave = this.obtenerVariableObligatoria('XERO_CLAVE');
    const credenciales = Buffer.from(`${usuario}:${clave}`).toString('base64');
    const modo = solicitud.numeroAcceso ? 'estudio' : 'paciente';

    this.logger.log(
      `🩻 Solicitando ticket Xero (${modo}) en ${url.origin}${url.pathname}`,
    );

    let respuesta: globalThis.Response;
    try {
      respuesta = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Basic ${credenciales}`,
          Accept: 'text/plain, */*',
        },
        signal: AbortSignal.timeout(this.obtenerTimeout()),
      });
    } catch (error: unknown) {
      const detalle = error instanceof Error ? error.message : String(error);
      this.logger.error(`❌ No fue posible conectar con Xero: ${detalle}`);
      throw new ServiceUnavailableException(
        'No fue posible conectar con el visor de imágenes diagnósticas. Intente más tarde.',
      );
    }

    const cuerpo = (await respuesta.text().catch(() => '')).trim();

    if (!respuesta.ok) {
      this.logger.error(
        `❌ Xero respondió HTTP ${respuesta.status} al solicitar el ticket`,
      );
      throw new ServiceUnavailableException(
        `El visor de imágenes diagnósticas no pudo generar el acceso (HTTP ${respuesta.status}).`,
      );
    }

    const ticket = cuerpo.replace(/^"|"$/g, '');
    if (!IntegracionXeroService.PATRON_TICKET_VALIDO.test(ticket)) {
      this.logger.error(
        '❌ Xero devolvió un ticket vacío o con formato inesperado',
      );
      throw new ServiceUnavailableException(
        'El visor de imágenes diagnósticas devolvió una respuesta no válida.',
      );
    }

    return {
      urlVisor: this.construirUrlVisor(ticket),
      duracionSegundos: this.obtenerDuracionTicket(),
      modo,
    };
  }
}
