import { ParametrosIntegracionService } from '../parametros-integracion/parametros-integracion.service';
import {
  Injectable,
  Logger,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Inject,
  Scope,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REQUEST } from '@nestjs/core';
import type { Request, Response } from 'express';
import { Paciente } from '../pacientes/entities/paciente.entity';

export interface FiltroLabcore {
  Property: string;
  Operator: string;
  Value: string;
}

@Injectable({ scope: Scope.REQUEST })
export class ResultadosService {
  private readonly logger = new Logger(ResultadosService.name);

  public static readonly MENSAJE_CONFIDENCIAL =
    'EL RESULTADO ESTÁ LISTO PERO DEBE RECLAMARSE DE FORMA PRESENCIAL EN LA INSTITUCIÓN';

  private static readonly PATRONES_CONFIDENCIALES: RegExp[] = [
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

  public static esConfidencial(texto: string): boolean {
    if (!texto) return false;
    return ResultadosService.PATRONES_CONFIDENCIALES.some((reg) =>
      reg.test(texto),
    );
  }

  // Caché de tokens de Labcore por servidor + usuario: cada clínica puede tener sus propias
  // credenciales, así que nunca se reutiliza el token de una en otra.
  private static tokensPorCredencial = new Map<
    string,
    { authKey: string; cookie: string; expiraEn: number }
  >();

  /** Llave de la caché de token para las credenciales vigentes. */
  private get llaveCacheToken(): string {
    return `${this.baseApiUrl}|${this.login}`;
  }

  constructor(
    @Inject(REQUEST) private readonly request: Request,
    private readonly configService: ConfigService,
    private readonly parametros: ParametrosIntegracionService,
  ) {}

  private get baseApiUrl(): string {
    const url = this.parametros.obtener<string>('LABCORE_API_URL');
    if (!url) {
      this.logger.error(
        '❌ La variable LABCORE_API_URL no está configurada en el archivo .env',
      );
      throw new BadRequestException(
        'El servicio de laboratorios no está configurado (LABCORE_API_URL faltante en .env).',
      );
    }
    return url.trim().replace(/\/+$/, '');
  }

  private get login(): string {
    const login = this.parametros.obtener<string>('LABCORE_LOGIN');
    if (!login) {
      this.logger.error(
        '❌ La variable LABCORE_LOGIN no está configurada en el archivo .env',
      );
      throw new BadRequestException(
        'Credenciales de laboratorios no configuradas (LABCORE_LOGIN faltante en .env).',
      );
    }
    return login.trim();
  }

  private get password(): string {
    const pass = this.parametros.obtener<string>('LABCORE_PASSWORD');
    if (!pass) {
      this.logger.error(
        '❌ La variable LABCORE_PASSWORD no está configurada en el archivo .env',
      );
      throw new BadRequestException(
        'Credenciales de laboratorios no configuradas (LABCORE_PASSWORD faltante en .env).',
      );
    }
    return pass.trim();
  }

  private get timeoutMs(): number {
    const val = this.parametros.obtener<string | number>('LABCORE_TIMEOUT_MS');
    return val ? parseInt(String(val), 10) : 10000;
  }

  /**
   * Autentica con el API de Integración de Labcore y obtiene el AuthKey y la Cookie
   */
  async autenticar(): Promise<{ authKey: string; cookie: string }> {
    const ahora = Date.now();
    const tokenGuardado = ResultadosService.tokensPorCredencial.get(this.llaveCacheToken);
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
        this.logger.error(
          `❌ Error autenticación Labcore HTTP ${resp.status}: ${errorText}`,
        );
        throw new BadRequestException(
          `Error de autenticación con el servicio de laboratorios (HTTP ${resp.status})`,
        );
      }

      const datos = await resp.json();
      const authKey = datos?.AuthKey || '';

      // Extraer Cookie de los headers
      let cookie = '';
      const setCookie = resp.headers.get('set-cookie');
      if (setCookie) {
        const match = setCookie.match(/(X-ACCESS-TOKEN=[^;]+)/i);
        if (match) {
          cookie = match[1];
        } else {
          cookie = setCookie.split(';')[0];
        }
      }

      if (!authKey) {
        throw new BadRequestException(
          'El servicio de laboratorios no retornó una clave de autenticación válida.',
        );
      }

      // Guardar en caché por 8 minutos (el token suele durar 10 min)
      ResultadosService.tokensPorCredencial.set(this.llaveCacheToken, {
        authKey,
        cookie,
        expiraEn: ahora + 8 * 60 * 1000,
      });

      this.logger.log('✅ Autenticación exitosa con Labcore API');
      return { authKey, cookie };
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      this.logger.error(
        `❌ Excepción al autenticar en Labcore: ${err.message}`,
      );
      throw new BadRequestException(
        'No fue posible conectar con el servicio de laboratorio.',
      );
    }
  }

  /**
   * Obtiene los encabezados HTTP necesarios para las peticiones a Labcore
   */
  private async obtenerHeadersPeticion(): Promise<Record<string, string>> {
    const { authKey, cookie } = await this.autenticar();
    const headers: Record<string, string> = {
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

  /**
   * Obtiene las órdenes de laboratorio para el paciente autenticado
   */
  async obtenerOrdenesLaboratorio(usuario: any, query: any) {
    let tipoDocumento = usuario?.tipoDocumento;
    let numeroDocumento =
      usuario?.numeroDocumento || usuario?.documentoIdentidad;

    // Si el usuario en sesión no trae el número de documento, buscarlo en la BD del tenant
    // Solo por el pacienteId firmado en el JWT: nunca por correo.
    if (
      !numeroDocumento &&
      usuario?.pacienteId &&
      this.request?.tenantConexion
    ) {
      try {
        const repoPaciente =
          this.request.tenantConexion.getRepository(Paciente);
        const pacienteBd = await repoPaciente.findOne({
          where: { id: usuario.pacienteId },
        });
        if (pacienteBd) {
          tipoDocumento = pacienteBd.tipoDocumento;
          numeroDocumento = pacienteBd.numeroDocumento;
        }
      } catch (err: any) {
        this.logger.warn(`No se pudo consultar paciente en BD: ${err.message}`);
      }
    }

    if (!numeroDocumento) {
      throw new BadRequestException(
        'No se encontró el documento del paciente en la sesión actual.',
      );
    }

    const tipoDocFormateado = (tipoDocumento || 'CC').trim().toUpperCase();
    const numDocFormateado = String(numeroDocumento).trim();

    const headers = await this.obtenerHeadersPeticion();
    const url = `${this.baseApiUrl}/OrderInformation`;

    const bodyPeticion = {
      Page: Math.max(1, parseInt(query?.pagina, 10) || 1),
      // Límite acotado (evita consultas masivas a Labcore)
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

    this.logger.log(
      `🔍 Consultando órdenes de laboratorio del usuario ${usuario?.id}`,
    );

    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPeticion),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!resp.ok) {
        const errorText = await resp.text().catch(() => '');
        this.logger.error(
          `❌ Error en OrderInformation (${resp.status}): ${errorText}`,
        );
        throw new BadRequestException(
          `Error al consultar órdenes de laboratorio (HTTP ${resp.status})`,
        );
      }

      const datos = await resp.json();
      const ordenesProcesadas = (datos?.Orders || []).map((ord: any) => {
        const estudios = ord.Studies || [];
        const esConfidencial = estudios.some(
          (est: any) =>
            ResultadosService.esConfidencial(est.StudyName) ||
            ResultadosService.esConfidencial(est.Code),
        );
        if (esConfidencial) {
          // Confidencial (VIH, TB, hepatitis, sífilis…): se entrega presencialmente. No se
          // envían PDF ni resultados al navegador, tampoco en el listado.
          return {
            ...ord,
            ResultPdf: null,
            Studies: estudios.map((est: any) => ({
              ...est,
              Analytes: [],
              EsConfidencial: true,
            })),
            EsConfidencial: true,
            MensajeConfidencial: ResultadosService.MENSAJE_CONFIDENCIAL,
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
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      this.logger.error(
        `❌ Excepción al obtener órdenes de laboratorio: ${err.message}`,
      );
      throw new BadRequestException(
        'No fue posible consultar los resultados en este momento.',
      );
    }
  }

  /**
   * Obtiene el detalle (estudios, analitos, PDF) de una o más órdenes.
   * Si quien consulta tiene rol paciente, se valida que la orden pertenezca a su propia
   * lista de órdenes antes de continuar (evita IDOR sobre resultados de otros pacientes).
   */
  async obtenerDetalleOrden(
    internalNumber: string,
    clientCode = '',
    usuario?: any,
  ) {
    if (!internalNumber) {
      throw new BadRequestException(
        'El identificador de la orden (InternalNumber) es requerido.',
      );
    }

    // Solo el personal con permiso explícito consulta órdenes de cualquier paciente; el resto
    // (pacientes y roles personalizados) solo las propias.
    const permisosUsuario: string[] = Array.isArray(usuario?.permisos)
      ? usuario.permisos
      : [];
    const consultaCualquierPaciente =
      permisosUsuario.includes('*') ||
      permisosUsuario.includes('resultados.consultar_pacientes');
    if (!consultaCualquierPaciente) {
      const esPropia = await this.ordenPerteneceAlPaciente(
        internalNumber,
        usuario,
      );
      if (!esPropia) {
        throw new ForbiddenException(
          'La orden solicitada no pertenece al paciente autenticado.',
        );
      }
    } else {
      this.logger.log(
        `🩺 [AUDITORÍA] Usuario ${usuario?.id} consultó la orden ${internalNumber}`,
      );
    }

    const headers = await this.obtenerHeadersPeticion();
    const url = `${this.baseApiUrl}/OrderDetail`;

    const codeReporte =
      this.parametros.obtener<string>('LABCORE_REPORT_CODE') || 'RP001';
    const bodyPeticion: any = {
      ClientCode: clientCode || '',
      Orders: [internalNumber],
      ReportInfo: {
        Code: codeReporte,
        OnlyURL: false,
      },
    };

    this.logger.log(
      `📄 Consultando detalle de orden ${internalNumber} en ${url} con ReportInfo (Code: ${codeReporte}, OnlyURL: false)`,
    );

    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPeticion),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      const responseText = await resp.text().catch(() => '');
      let datos: any = null;
      try {
        datos = JSON.parse(responseText);
      } catch (e) {}

      const ordenes = datos?.Orders || [];
      const detalle = ordenes.length > 0 ? ordenes[0] : null;

      if (detalle?.ResultPdf) {
        const esBase64 =
          detalle.ResultPdf.startsWith('JVBERi') ||
          detalle.ResultPdf.length > 200;
        this.logger.log(
          `📑 [PDF BASE64 OFICIAL DE LABCORE RECIBIDO]: EsBase64: ${esBase64} | Longitud: ${detalle.ResultPdf.length}`,
        );
      }

      // Evaluar confidencialidad de la orden o sus analitos (VIH, tuberculosis, hepatitis, etc.)
      if (detalle) {
        let esConfidencial = false;
        if (Array.isArray(detalle.Studies)) {
          for (const estudio of detalle.Studies) {
            if (ResultadosService.esConfidencial(estudio.StudyName)) {
              esConfidencial = true;
              break;
            }
            if (Array.isArray(estudio.Analytes)) {
              for (const ana of estudio.Analytes) {
                if (
                  ResultadosService.esConfidencial(ana.AnalyteName) ||
                  ResultadosService.esConfidencial(ana.Method)
                ) {
                  esConfidencial = true;
                  break;
                }
              }
            }
            if (esConfidencial) break;
          }
        }

        if (esConfidencial) {
          detalle.EsConfidencial = true;
          detalle.MensajeConfidencial = ResultadosService.MENSAJE_CONFIDENCIAL;
          detalle.ResultPdf = null; // Suprimir descarga de PDF en línea

          // Ocultar valores detallados de analitos para evitar exposición
          if (Array.isArray(detalle.Studies)) {
            detalle.Studies.forEach((estudio: any) => {
              estudio.EsConfidencial = true;
              if (Array.isArray(estudio.Analytes)) {
                estudio.Analytes.forEach((ana: any) => {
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

      // Si Labcore entregó el objeto Orders con los analitos
      if (detalle || (datos && datos.Status?.Success === true)) {
        if (detalle && detalle.ResultPdf) {
          if (
            detalle.ResultPdf.includes('id=0') ||
            detalle.ResultPdf.endsWith('urlKey=')
          ) {
            detalle.ResultPdf = null;
          }
        }

        this.logger.log(
          `✅ Detalle de orden procesado con ${detalle?.Studies?.length || 0} estudio(s)`,
        );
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
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      this.logger.error(
        `❌ Excepción al obtener detalle de la orden: ${err.message}`,
      );
      throw new BadRequestException(
        'No fue posible consultar el detalle del resultado en este momento.',
      );
    }
  }

  /**
   * Entrega el PDF del resultado de una orden. El cliente solo envía el número de orden: el
   * PDF (base64 o URL de Labcore) se obtiene en el servidor con la validación de propiedad y
   * confidencialidad de obtenerDetalleOrden. Antes se hacía proxy de cualquier URL enviada por
   * el cliente con las credenciales de la integración.
   *
   * @param internalNumber Número interno de la orden.
   * @param usuario Usuario autenticado.
   * @param res Respuesta HTTP donde se escribe el PDF.
   * @returns void
   * @author calvarez
   */
  async descargarPdfOrden(internalNumber: string, usuario: any, res: Response) {
    const respuestaDetalle = await this.obtenerDetalleOrden(
      internalNumber,
      '',
      usuario,
    );
    const detalle: any = respuestaDetalle?.datos;

    if (detalle?.EsConfidencial) {
      throw new ForbiddenException(ResultadosService.MENSAJE_CONFIDENCIAL);
    }
    const pdf: string | null = detalle?.ResultPdf || null;
    if (!pdf) {
      throw new NotFoundException(
        'El PDF de este resultado aún no está disponible.',
      );
    }

    let contenido: Buffer;
    if (
      pdf.startsWith('data:application/pdf') ||
      pdf.startsWith('JVBERi') ||
      (!pdf.includes('/') && pdf.length > 100)
    ) {
      contenido = Buffer.from(
        pdf.replace(/^data:application\/pdf;base64,/, ''),
        'base64',
      );
    } else {
      contenido = await this.descargarPdfDesdeLabcore(pdf);
    }

    // Verificar que realmente sea un PDF antes de entregarlo
    if (contenido.subarray(0, 4).toString('latin1') !== '%PDF') {
      this.logger.error(
        `❌ El documento de la orden ${internalNumber} no es un PDF válido`,
      );
      throw new BadRequestException(
        'No fue posible obtener el PDF del resultado.',
      );
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'inline; filename="Resultado_Laboratorio.pdf"',
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(contenido);
  }

  /**
   * Descarga un PDF desde Labcore. La ruta proviene de la respuesta de Labcore (nunca del
   * cliente) y debe pertenecer al mismo origen configurado.
   *
   * @param rutaPdf URL o ruta relativa del PDF entregada por Labcore.
   * @returns Contenido binario del PDF.
   * @author calvarez
   */
  private async descargarPdfDesdeLabcore(rutaPdf: string): Promise<Buffer> {
    const urlCompleta = rutaPdf.startsWith('http')
      ? rutaPdf
      : `${this.baseApiUrl}${rutaPdf.startsWith('/') ? '' : '/'}${rutaPdf}`;

    let origenSolicitado: string;
    try {
      origenSolicitado = new URL(urlCompleta).origin;
    } catch {
      throw new BadRequestException(
        'No fue posible obtener el PDF del resultado.',
      );
    }
    if (origenSolicitado !== new URL(this.baseApiUrl).origin) {
      this.logger.warn(
        `🚫 Labcore entregó un PDF de un origen no autorizado: ${origenSolicitado}`,
      );
      throw new BadRequestException(
        'No fue posible obtener el PDF del resultado.',
      );
    }

    try {
      // Según Labcore, RecuperarDocumento es anónimo; si falla se reintenta autenticado.
      let resp = await fetch(urlCompleta, {
        redirect: 'error',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!resp.ok) {
        const { authKey, cookie } = await this.autenticar();
        const headers: Record<string, string> = {
          Authorization: authKey.startsWith('Bearer ')
            ? authKey
            : `Bearer ${authKey}`,
        };
        if (cookie) headers['Cookie'] = cookie;
        resp = await fetch(urlCompleta, {
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(this.timeoutMs),
        });
      }
      if (!resp.ok) {
        this.logger.error(
          `❌ Labcore respondió HTTP ${resp.status} al descargar el PDF`,
        );
        throw new BadRequestException(
          'No fue posible obtener el PDF del resultado.',
        );
      }
      return Buffer.from(await resp.arrayBuffer());
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      this.logger.error(`❌ Excepción al descargar PDF: ${err?.message}`);
      throw new BadRequestException(
        'No fue posible obtener el PDF del resultado.',
      );
    }
  }

  /**
   * Verifica que una orden (InternalNumber) esté entre las órdenes propias del paciente,
   * consultando su propio listado en Labcore antes de permitir ver el detalle.
   */
  private async ordenPerteneceAlPaciente(
    internalNumber: string,
    usuario: any,
  ): Promise<boolean> {
    try {
      const respuesta = await this.obtenerOrdenesLaboratorio(usuario, {
        limite: 500,
      });
      const ordenes: any[] = respuesta?.datos || [];
      return ordenes.some((orden) => {
        const clave = Object.keys(orden || {}).find(
          (k) => k.toLowerCase() === 'internalnumber',
        );
        return clave ? String(orden[clave]) === String(internalNumber) : false;
      });
    } catch (err: any) {
      this.logger.warn(
        `No fue posible validar la propiedad de la orden ${internalNumber}: ${err.message}`,
      );
      return false;
    }
  }
}
