import type { NestExpressApplication } from '@nestjs/platform-express';
import { esEntornoDesarrollo } from './common/utils/entorno.util';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';

const logger = new Logger('Bootstrap'); // Reload .env configs

/**
 * Parsea la variable CORS_ORIGINS del .env.
 * Acepta una lista separada por comas:
 *   CORS_ORIGINS=https://portalpacientesf.codepyme.io,https://admin.runasalud.com
 * Si no está definida, permite cualquier origen (útil en desarrollo).
 */
function obtenerOrigenesPermitidos(): string[] | boolean {
  const origenesEnv = process.env.CORS_ORIGINS;
  if (origenesEnv) {
    return origenesEnv.split(',').map((o) => o.trim()).filter(Boolean);
  }

  // Solo en desarrollo explícito se abre a todos los orígenes. Cualquier otro entorno
  // (incluido ENTORNO sin definir, QA o staging) bloquea el acceso cross-origin hasta que
  // se configure CORS_ORIGINS.
  if (!esEntornoDesarrollo()) {
    logger.warn(
      '⚠️ CORS_ORIGINS no está configurada: se bloquean todos los orígenes cross-origin.',
    );
    return [];
  }

  return true; // dev: permitir todos
}

/**
 * Agrega las cabeceras de seguridad que Helmet no cubre:
 * - Cache-Control: no-store, para que ningún navegador ni caché intermedia
 *   guarde respuestas con información clínica del paciente.
 * - Permissions-Policy: la API no usa APIs del navegador, se deshabilitan todas.
 *
 * @param _peticion Petición HTTP entrante.
 * @param respuesta Respuesta HTTP donde se agregan las cabeceras.
 * @param siguiente Función para continuar con el siguiente middleware.
 * @returns void
 * @author calvarez
 */
function aplicarCabecerasSeguridadAdicionales(
  _peticion: Request,
  respuesta: Response,
  siguiente: NextFunction,
): void {
  respuesta.setHeader('Cache-Control', 'no-store, max-age=0');
  respuesta.setHeader('Pragma', 'no-cache');
  respuesta.setHeader(
    'Permissions-Policy',
    'geolocation=(), camera=(), microphone=(), payment=(), usb=()',
  );
  siguiente();
}

async function iniciarAplicacion() {
  // ─── DIAGNÓSTICO DE VARIABLES DE ENTORNO ─────────────────────────────────
  // Solo se informa si cada variable está o no configurada; nunca sus valores
  // (host, usuario, etc. son información sensible de infraestructura que no
  // debe quedar en los logs del servidor).
  logger.log('🔍 Diagnóstico de configuración (solo presencia, no valores):');
  logger.log(`   DB_HOST     : ${process.env.DB_HOST ? 'configurado' : 'no definido'}`);
  logger.log(`   DB_PORT     : ${process.env.DB_PORT ? 'configurado' : 'no definido'}`);
  logger.log(`   DB_DATABASE : ${process.env.DB_DATABASE ? 'configurado' : 'no definido'}`);
  logger.log(`   DB_USERNAME : ${process.env.DB_USERNAME ? 'configurado' : 'no definido'}`);
  logger.log(`   DB_PASSWORD : ${process.env.DB_PASSWORD ? 'configurado' : 'no definido'}`);
  logger.log(`   ENTORNO     : ${process.env.ENTORNO ?? '(no definido)'}`);
  logger.log(`   CORS_ORIGINS: ${process.env.CORS_ORIGINS ? 'configurado' : 'no definido'}`);
  // ─────────────────────────────────────────────────────────────────────────

  const aplicacion = await NestFactory.create<NestExpressApplication>(AppModule);

  // Detrás de Nginx (Forge) la IP real llega en X-Forwarded-For. Sin "trust proxy" todas las
  // peticiones parecen venir del proxy: el límite por IP bloquearía a todo el hospital a la vez
  // y la auditoría guardaría la IP del proxy. Se confía en un número exacto de saltos (nunca
  // "true"), para que un cliente no pueda falsificar su IP.
  const saltosProxy = parseInt(process.env.TRUST_PROXY_SALTOS ?? (esEntornoDesarrollo() ? '0' : '1'), 10);
  if (Number.isFinite(saltosProxy) && saltosProxy > 0) {
    aplicacion.set('trust proxy', saltosProxy);
  }
  logger.log(`   TRUST_PROXY : ${saltosProxy} salto(s)`);

  if (!esEntornoDesarrollo() && process.env.DB_SINCRONIZAR === 'true') {
    logger.warn(
      '⚠️ DB_SINCRONIZAR=true fuera de desarrollo: TypeORM puede alterar o borrar columnas en producción. Use migraciones.',
    );
  }

  // Habilitar Helmet (Seguridad HTTP): CSP, X-Frame-Options, HSTS, nosniff,
  // Referrer-Policy, COOP y CORP. COEP se activa explícitamente (Helmet 8 lo
  // deja apagado por defecto).
  aplicacion.use(helmet({ crossOriginEmbedderPolicy: true }));
  aplicacion.use(aplicarCabecerasSeguridadAdicionales);

  const origenesPermitidos = obtenerOrigenesPermitidos();

  // ─── CORS MIDDLEWARE (nivel Express, antes del pipeline de Nest) ────────────
  // Responde los preflight OPTIONS antes de que cualquier guard/middleware de Nest
  // pueda bloquearlos. Crítico cuando hay un reverse proxy (Nginx, PM2, etc.)
  aplicacion.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;

    // Verificar si el origen está permitido
    const origenAutorizado =
      origenesPermitidos === true ||
      (Array.isArray(origenesPermitidos) && origin && origenesPermitidos.includes(origin));

    if (origenAutorizado && origin) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
    } else if (origenesPermitidos === true) {
      res.header('Access-Control-Allow-Origin', '*');
    }

    res.header('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, X-Tenant-Domain');
    res.header('Access-Control-Max-Age', '86400'); // 24h cache del preflight

    // Responder inmediatamente las peticiones OPTIONS (preflight)
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  // ───────────────────────────────────────────────────────────────────────────

  // Prefijo global para todas las rutas de la API
  aplicacion.setGlobalPrefix('api/v1');

  // Pipe global de validación de DTOs
  aplicacion.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // enableCors de Nest como capa secundaria de seguridad
  aplicacion.enableCors({
    origin: origenesPermitidos,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'X-Tenant-Domain'],
    credentials: false,
  });

  const puerto = process.env.PUERTO || 3000;
  await aplicacion.listen(puerto);

  const entorno = process.env.ENTORNO || 'development';
  logger.log(`🚀 API ejecutándose en: http://localhost:${puerto}/api/v1`);
  logger.log(`🌍 Entorno: ${entorno}`);
  logger.log(
    `🔐 CORS: ${Array.isArray(origenesPermitidos) ? origenesPermitidos.join(', ') : 'todos los orígenes (*)'}`,
  );
}

iniciarAplicacion();


