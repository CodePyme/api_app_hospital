"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const entorno_util_1 = require("./common/utils/entorno.util");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const app_module_1 = require("./app.module");
const helmet_1 = __importDefault(require("helmet"));
const logger = new common_1.Logger('Bootstrap');
function obtenerOrigenesPermitidos() {
    const origenesEnv = process.env.CORS_ORIGINS;
    if (origenesEnv) {
        return origenesEnv.split(',').map((o) => o.trim()).filter(Boolean);
    }
    if (!(0, entorno_util_1.esEntornoDesarrollo)()) {
        logger.warn('⚠️ CORS_ORIGINS no está configurada: se bloquean todos los orígenes cross-origin.');
        return [];
    }
    return true;
}
function aplicarCabecerasSeguridadAdicionales(_peticion, respuesta, siguiente) {
    respuesta.setHeader('Cache-Control', 'no-store, max-age=0');
    respuesta.setHeader('Pragma', 'no-cache');
    respuesta.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=(), payment=(), usb=()');
    siguiente();
}
async function iniciarAplicacion() {
    logger.log('🔍 Diagnóstico de configuración (solo presencia, no valores):');
    logger.log(`   DB_HOST     : ${process.env.DB_HOST ? 'configurado' : 'no definido'}`);
    logger.log(`   DB_PORT     : ${process.env.DB_PORT ? 'configurado' : 'no definido'}`);
    logger.log(`   DB_DATABASE : ${process.env.DB_DATABASE ? 'configurado' : 'no definido'}`);
    logger.log(`   DB_USERNAME : ${process.env.DB_USERNAME ? 'configurado' : 'no definido'}`);
    logger.log(`   DB_PASSWORD : ${process.env.DB_PASSWORD ? 'configurado' : 'no definido'}`);
    logger.log(`   ENTORNO     : ${process.env.ENTORNO ?? '(no definido)'}`);
    logger.log(`   CORS_ORIGINS: ${process.env.CORS_ORIGINS ? 'configurado' : 'no definido'}`);
    const aplicacion = await core_1.NestFactory.create(app_module_1.AppModule);
    const saltosProxy = parseInt(process.env.TRUST_PROXY_SALTOS ?? ((0, entorno_util_1.esEntornoDesarrollo)() ? '0' : '1'), 10);
    if (Number.isFinite(saltosProxy) && saltosProxy > 0) {
        aplicacion.set('trust proxy', saltosProxy);
    }
    logger.log(`   TRUST_PROXY : ${saltosProxy} salto(s)`);
    if (!(0, entorno_util_1.esEntornoDesarrollo)() && process.env.DB_SINCRONIZAR === 'true') {
        logger.warn('⚠️ DB_SINCRONIZAR=true fuera de desarrollo: TypeORM puede alterar o borrar columnas en producción. Use migraciones.');
    }
    aplicacion.use((0, helmet_1.default)({ crossOriginEmbedderPolicy: true }));
    aplicacion.use(aplicarCabecerasSeguridadAdicionales);
    const origenesPermitidos = obtenerOrigenesPermitidos();
    aplicacion.use((req, res, next) => {
        const origin = req.headers.origin;
        const origenAutorizado = origenesPermitidos === true ||
            (Array.isArray(origenesPermitidos) && origin && origenesPermitidos.includes(origin));
        if (origenAutorizado && origin) {
            res.header('Access-Control-Allow-Origin', origin);
            res.header('Vary', 'Origin');
        }
        else if (origenesPermitidos === true) {
            res.header('Access-Control-Allow-Origin', '*');
        }
        res.header('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, X-Tenant-Domain');
        res.header('Access-Control-Max-Age', '86400');
        if (req.method === 'OPTIONS') {
            res.status(204).end();
            return;
        }
        next();
    });
    aplicacion.setGlobalPrefix('api/v1');
    aplicacion.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
            enableImplicitConversion: true,
        },
    }));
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
    logger.log(`🔐 CORS: ${Array.isArray(origenesPermitidos) ? origenesPermitidos.join(', ') : 'todos los orígenes (*)'}`);
}
iniciarAplicacion();
//# sourceMappingURL=main.js.map