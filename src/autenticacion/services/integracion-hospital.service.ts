import { ParametrosIntegracionService } from '../../parametros-integracion/parametros-integracion.service';
import { Injectable, Logger, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface DatosDemograficosPaciente {
  numeroPaciente?: string;
  nombres: string;
  apellidos: string;
  nombreCompleto: string;
  tipoDocumento: string;
  descDocumento?: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  edad?: string;
  sexo?: string;
  correoElectronico: string;
  telefono?: string;
  direccion?: string;
  ciudad?: string;
  departamento?: string;
  pais?: string;
  direccionCompleta?: string;
  genero?: string;
}

@Injectable()
export class IntegracionHospitalService {
  private readonly logger = new Logger(IntegracionHospitalService.name);

  constructor(private readonly configService: ConfigService,
    private readonly parametros: ParametrosIntegracionService,) {}

  /**
   * Mapea descripciones o nombres de documento a los códigos oficiales de 2 letras de SAP
   */
  private normalizarTipoDocumento(tipoDoc: string): string {
    if (!tipoDoc) return 'CC';
    const limpio = tipoDoc.trim().toUpperCase();

    const mapa: Record<string, string> = {
      CC: 'CC',
      CEDULA: 'CC',
      'CÉDULA': 'CC',
      'CÉDULA DE CIUDADANÍA': 'CC',
      'CEDULA DE CIUDADANIA': 'CC',
      'CÉD.CIUDADANÍA': 'CC',
      'CED.CIUDADANIA': 'CC',

      TI: 'TI',
      'TARJETA DE IDENTIDAD': 'TI',
      'TARJ. IDENTIDAD': 'TI',

      CE: 'CE',
      'CÉDULA DE EXTRANJERÍA': 'CE',
      'CEDULA DE EXTRANJERIA': 'CE',
      'CÉD.EXTRANJERÍA': 'CE',

      RC: 'RC',
      'REGISTRO CIVIL': 'RC',

      PA: 'PA',
      PASAPORTE: 'PA',

      PT: 'PT',
      'PROTECCIÓN TEMPORAL': 'PT',
      'PROTECCION TEMPORAL': 'PT',
      'PERMISO POR PROTECCIÓN TEMPORAL': 'PT',

      PE: 'PE',
      'PERMISO ESPECIAL': 'PE',
      'PERMISO ESPECIAL DE PERMANENCIA': 'PE',

      AS: 'AS',
      'ADULTO SIN ID': 'AS',
      'ADULTO SIN IDENTIFICACIÓN': 'AS',

      MS: 'MS',
      'MENOR SIN ID': 'MS',
      'MENOR SIN IDENTIFICACIÓN': 'MS',

      CD: 'CD',
      'CARNET DIPLOMAT': 'CD',

      CN: 'CN',
      'CERT NACID VIVO': 'CN',

      SC: 'SC',
      SALVOCONDUCTO: 'SC',

      DE: 'DE',
      'DOC. EXTRANJERO': 'DE',
    };

    return mapa[limpio] || limpio.slice(0, 2);
  }

  /**
   * Normaliza fechas para comparación (soporta YYYY-MM-DD, DD/MM/YYYY, YYYYMMDD, etc.)
   */
  public normalizarFecha(fecha: string): string {
    if (!fecha) return '';
    const limpia = fecha.trim();

    // Si viene en formato YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(limpia)) {
      return limpia;
    }

    // Si viene en formato DD/MM/YYYY o DD-MM-YYYY
    if (/^\d{2}[\/\-]\d{2}[\/\-]\d{4}$/.test(limpia)) {
      const partes = limpia.split(/[\/\-]/);
      return `${partes[2]}-${partes[1]}-${partes[0]}`;
    }

    // Si viene en formato YYYYMMDD o DDMMYYYY
    const soloDigitos = limpia.replace(/\D/g, '');
    if (soloDigitos.length === 8) {
      if (soloDigitos.startsWith('19') || soloDigitos.startsWith('20')) {
        return `${soloDigitos.slice(0, 4)}-${soloDigitos.slice(4, 6)}-${soloDigitos.slice(6, 8)}`;
      } else {
        return `${soloDigitos.slice(4, 8)}-${soloDigitos.slice(2, 4)}-${soloDigitos.slice(0, 2)}`;
      }
    }

    return limpia;
  }

  /**
   * Obtiene la URL configurada según el entorno actual
   */
  private getEndpointDemograficos(): string {
    const urlConfigurada = this.parametros.obtener<string>('DEMOGRAFICOS_API_URL');
    if (urlConfigurada) {
      return urlConfigurada;
    }

    const entorno = this.configService.get<string>('ENTORNO', 'development');
    switch (entorno) {
      case 'production':
      case 'prd':
        return 'http://aspop.hospital.com:50000/RESTAdapter/integra_prd/v1/datosdemograficospaciente';
      case 'quality':
      case 'qas':
      case 'test':
        return 'http://aspod.hospital.com:50000/RESTAdapter/integra_qas/v1/datosdemograficospaciente';
      case 'development':
      case 'dev':
      default:
        return 'http://aspod.hospital.com:50000/RESTAdapter/integra_dev/v1/datosdemograficospaciente';
    }
  }

  /**
   * Indica si SAP devolvió la fecha de nacimiento vacía: en blanco o solo ceros
   * (SAP usa `0000-00-00` / `00000000` cuando no hay fecha registrada).
   *
   * @param fecha Fecha tal como llega de SAP.
   * @returns true si no hay una fecha utilizable.
   * @author calvarez
   */
  private esFechaVacia(fecha: unknown): boolean {
    const soloDigitos = String(fecha ?? '').replace(/\D/g, '');
    return soloDigitos === '' || /^0+$/.test(soloDigitos);
  }

  /**
   * Consulta los datos demográficos del paciente en el servicio de integración del Hospital / SAP PO (Método GET)
   *
   * @param parametros Tipo y número de documento y fecha de nacimiento ingresada.
   * @returns Datos demográficos del paciente o null si SAP no devuelve paciente.
   * @author calvarez
   * @modified calvarez 2026-12-10 - Si SAP no tiene fecha de nacimiento registrada (vacía o
   *   `0000-00-00`) se rechaza en lugar de omitir la validación.
   */
  async consultarDatosDemograficos(parametros: {
    tipoDocumento: string;
    numeroDocumento: string;
    fechaNacimiento: string;
  }): Promise<DatosDemograficosPaciente | null> {
    const baseUrl = this.getEndpointDemograficos();
    const centroSanitario = this.parametros.obtener<string>('DEMOGRAFICOS_CENTRO_SANITARIO', 'HSVM');
    const tipoDocSap = this.normalizarTipoDocumento(parametros.tipoDocumento);
    const numeroDocLimpio = parametros.numeroDocumento.trim();

    // Construcción de la URL con query params según la especificación REST de SAP
    const params = new URLSearchParams({
      Centro_Sanitario: centroSanitario,
      Tipo_documento: tipoDocSap,
      Numero_documento: numeroDocLimpio,
    });

    const urlCompleta = `${baseUrl}?${params.toString()}`;
    const timeoutMs = this.parametros.obtener<number>('DEMOGRAFICOS_TIMEOUT_MS', 10000);
    const authUser = this.parametros.obtener<string>('DEMOGRAFICOS_AUTH_USER');
    const authPass = this.parametros.obtener<string>('DEMOGRAFICOS_AUTH_PASS');


    // Sin query string en el log: lleva el documento y la fecha de nacimiento del paciente
    this.logger.log(`🏥 [GET SAP PO] Consultando demográficos en: ${urlCompleta.split('?')[0]}`);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };

      if (authUser && authPass) {
        const credencialesBase64 = Buffer.from(`${authUser}:${authPass}`).toString('base64');
        headers['Authorization'] = `Basic ${credencialesBase64}`;
        this.logger.log(`🔐 Autenticación Basic Auth incluida para usuario: ${authUser}`);
      } else {
        this.logger.warn(`⚠️ DEMOGRAFICOS_AUTH_USER / DEMOGRAFICOS_AUTH_PASS no están configurados en el .env`);
      }

      const controladorAbort = new AbortController();
      const temporizador = setTimeout(() => controladorAbort.abort(), timeoutMs);

      const respuesta = await fetch(urlCompleta, {
        method: 'GET',
        headers,
        signal: controladorAbort.signal,
      }).finally(() => clearTimeout(temporizador));

      if (respuesta.ok) {
        const datos = await respuesta.json();
        

        this.logger.log('📥 Respuesta recibida de SAP PO');

        // Validar IdMessageDatosPaciente
        if (datos?.IdMessageDatosPaciente && datos.IdMessageDatosPaciente !== '000') {
          this.logger.warn(
            `❌ SAP PO rechazó la búsqueda [${datos.IdMessageDatosPaciente}]: ${datos.MessageDatosPaciente}`,
          );
          throw new BadRequestException(
            datos.MessageDatosPaciente || 'No se encontró el paciente con la información suministrada.',
          );
        }

        const paciente = this.mapearRespuestaDemograficos(datos, parametros);
        if (paciente) {

          // Validar concordancia de Fecha de Nacimiento. Si SAP no tiene la fecha registrada no
          // hay con qué verificar la identidad: se rechaza (falla cerrado), nunca se omite.
          if (parametros.fechaNacimiento) {
            if (this.esFechaVacia(paciente.fechaNacimiento)) {
              this.logger.warn(
                '❌ SAP no tiene fecha de nacimiento registrada para el paciente: no se puede validar la identidad',
              );
              throw new BadRequestException(
                'No fue posible validar la fecha de nacimiento con el sistema del hospital.',
              );
            }
            const fechaSapNorm = this.normalizarFecha(paciente.fechaNacimiento);
            const fechaIngresadaNorm = this.normalizarFecha(parametros.fechaNacimiento);

            if (fechaSapNorm !== fechaIngresadaNorm) {
              this.logger.warn('❌ La fecha de nacimiento no coincide con la registrada en SAP');
              throw new BadRequestException(
                'La fecha de nacimiento no coincide con la registrada en el sistema.',
              );
            }
          }
          return paciente;
        }
      } else {
        const errorText = await respuesta.text().catch(() => '');

        this.logger.error(
          `❌ Error HTTP en SAP PO: Status ${respuesta.status} ${respuesta.statusText} - Detalle: ${errorText}`,
        );
        if (respuesta.status === 401 || respuesta.status === 403) {
          throw new BadRequestException(
            'El servicio de datos del hospital no está disponible en este momento.',
          );
        }
        throw new BadRequestException(
          `El servicio del hospital retornó un error (HTTP ${respuesta.status}).`,
        );
      }
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error(
        `❌ Error de conexión al endpoint de SAP PO (${urlCompleta.split('?')[0]}): ${error.message}`,
        error.stack,
      );
      throw new ServiceUnavailableException(
        'No fue posible comunicarse con el servicio de datos del hospital. Intenta de nuevo más tarde.',
      );
    }

    return null;
  }

  /**
   * Consulta los datos de un paciente por número de episodio en SAP PO
   */
  async consultarPorEpisodio(parametros: {
    episodio: string;
    centroSanitario?: string;
  }): Promise<DatosDemograficosPaciente | null> {
    const baseUrl = this.getEndpointDemograficos();
    const centroSanitario =
      parametros.centroSanitario || this.parametros.obtener<string>('DEMOGRAFICOS_CENTRO_SANITARIO', 'HSVM');
    const episodioLimpio = String(parametros.episodio).trim();

    const params = new URLSearchParams({
      Centro_Sanitario: centroSanitario,
      Episodio: episodioLimpio,
    });

    const urlCompleta = `${baseUrl}?${params.toString()}`;
    const timeoutMs = this.parametros.obtener<number>('DEMOGRAFICOS_TIMEOUT_MS', 15000);
    const authUser = this.parametros.obtener<string>('DEMOGRAFICOS_AUTH_USER');
    const authPass = this.parametros.obtener<string>('DEMOGRAFICOS_AUTH_PASS');


    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };

      if (authUser && authPass) {
        const credencialesBase64 = Buffer.from(`${authUser}:${authPass}`).toString('base64');
        headers['Authorization'] = `Basic ${credencialesBase64}`;
      }

      const controladorAbort = new AbortController();
      const temporizador = setTimeout(() => controladorAbort.abort(), timeoutMs);

      const respuesta = await fetch(urlCompleta, {
        method: 'GET',
        headers,
        signal: controladorAbort.signal,
      }).finally(() => clearTimeout(temporizador));

      if (respuesta.ok) {
        const datos = await respuesta.json();


        if (datos?.IdMessageDatosPaciente && datos.IdMessageDatosPaciente !== '000') {
          throw new BadRequestException(
            datos.MessageDatosPaciente || `No se encontró información para el episodio ${episodioLimpio}.`,
          );
        }

        return this.mapearRespuestaDemograficos(datos, {
          tipoDocumento: 'CC',
          numeroDocumento: '',
          fechaNacimiento: '',
        });
      } else {
        const errorText = await respuesta.text().catch(() => '');
        this.logger.error(`❌ Error HTTP en consulta por episodio SAP PO: Status ${respuesta.status} - ${errorText}`);
        throw new BadRequestException(`Error al consultar el episodio en el hospital (HTTP ${respuesta.status})`);
      }
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error(`❌ Error de conexión al consultar episodio en SAP PO: ${error.message}`);
      throw new BadRequestException('No fue posible consultar el episodio en este momento.');
    }
  }

  /**
   * Convierte la respuesta de SAP PO al formato de datos demográficos del portal.
   *
   * @param datos Respuesta JSON de SAP PO.
   * @param parametros Datos de la consulta (tipo y número de documento, fecha ingresada).
   * @returns Datos demográficos del paciente o null si la respuesta no trae paciente.
   * @author calvarez
   * @modified calvarez 2026-12-10 - La fecha de nacimiento vacía de SAP queda vacía; antes se
   *   reemplazaba por la ingresada por el usuario y la validación de identidad siempre pasaba.
   */
  private mapearRespuestaDemograficos(
    datos: any,
    parametros: { tipoDocumento: string; numeroDocumento: string; fechaNacimiento: string },
  ): DatosDemograficosPaciente | null {
    const estructura = datos?.DatosPaciente || datos?.paciente || datos?.datosPaciente;

    if (!estructura) {
      return null;
    }

    // 1. Nombres
    let nombres = [estructura.Primer_nombre, estructura.Segundo_nombre]
      .filter(Boolean)
      .join(' ')
      .trim();

    // 2. Apellidos
    let apellidos = [estructura.Primer_apellido, estructura.Segundo_apellido]
      .filter(Boolean)
      .join(' ')
      .trim();

    // Si viene Nombre_completo unificado
    if (!nombres && estructura.Nombre_completo) {
      const partes = estructura.Nombre_completo.trim().split(/\s+/);
      if (partes.length > 2) {
        nombres = partes.slice(0, 2).join(' ');
        apellidos = partes.slice(2).join(' ');
      } else if (partes.length === 2) {
        nombres = partes[0];
        apellidos = partes[1];
      } else {
        nombres = partes[0] || 'Paciente';
        apellidos = '';
      }
    }

    if (!nombres) {
      nombres = estructura.nombres || estructura.primerNombre || 'Paciente';
    }
    if (!apellidos) {
      apellidos = estructura.apellidos || estructura.primerApellido || '';
    }

    const nombreCompleto =
      estructura.Nombre_completo || `${nombres} ${apellidos}`.trim();

    // 3. Correo electrónico
    const direcciones = estructura.Direcciones;
    let correoElectronico = '';
    if (Array.isArray(direcciones) && direcciones.length > 0) {
      correoElectronico = direcciones[0]?.Email || direcciones[0]?.email || '';
    } else if (direcciones && typeof direcciones === 'object') {
      correoElectronico = direcciones.Email || direcciones.email || '';
    }

    if (!correoElectronico) {
      correoElectronico =
        estructura.correoElectronico ||
        estructura.email ||
        '';
    }

    // 4. Teléfono
    let telefono = estructura.Telefono_principal ? String(estructura.Telefono_principal) : '';
    if (!telefono) {
      const otros = estructura.Otros_numeros_telefonicos;
      if (Array.isArray(otros) && otros.length > 0) {
        telefono = String(otros[0]?.Telefono || otros[0]?.telefono || '');
      } else if (otros && typeof otros === 'object') {
        telefono = String(otros.Telefono || otros.telefono || '');
      }
    }

    // 5. Dirección y Población
    const direccionObj =
      Array.isArray(direcciones) && direcciones.length > 0
        ? direcciones[0]
        : direcciones && typeof direcciones === 'object'
          ? direcciones
          : {};

    const direccionStr = direccionObj?.Direccion || estructura.direccion || null;
    const poblacionStr = direccionObj?.Poblacion || estructura.poblacion || null;
    const deptoStr = direccionObj?.Departamento || estructura.departamento || null;
    const paisStr = direccionObj?.Pais || estructura.pais || null;

    const direccionCompleta = [direccionStr, poblacionStr, deptoStr, paisStr]
      .filter(Boolean)
      .join(', ');

    return {
      numeroPaciente: estructura.Numero_paciente ? String(estructura.Numero_paciente) : undefined,
      nombres,
      apellidos,
      nombreCompleto,
      tipoDocumento: estructura.Tipo_documento || parametros.tipoDocumento,
      descDocumento: estructura.Desc_documento || undefined,
      numeroDocumento: estructura.Numero_documento ? String(estructura.Numero_documento) : parametros.numeroDocumento,
      // Sin reemplazo por la fecha que escribió el usuario: así la validación siempre pasaba
      fechaNacimiento: this.esFechaVacia(estructura.Fecha_nacimiento)
        ? ''
        : String(estructura.Fecha_nacimiento).trim(),
      edad: estructura.Edad || undefined,
      sexo: estructura.Sexo || estructura.idSexo || undefined,
      correoElectronico,
      telefono: telefono || undefined,
      direccion: direccionStr || undefined,
      ciudad: poblacionStr || undefined,
      departamento: deptoStr || undefined,
      pais: paisStr || undefined,
      direccionCompleta: direccionCompleta || undefined,
      genero: (estructura.Sexo || estructura.idSexo || 'otro').toLowerCase(),
    };
  }
}
