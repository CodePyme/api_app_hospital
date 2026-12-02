"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CATALOGO_INTEGRACIONES = void 0;
exports.buscarDefinicionParametro = buscarDefinicionParametro;
exports.CATALOGO_INTEGRACIONES = [
    {
        codigo: 'sap_demograficos',
        nombre: 'SAP PO – Datos demográficos',
        descripcion: 'Valida al paciente en el inicio de sesión (documento y fecha de nacimiento) y trae sus datos y correo.',
        parametros: [
            {
                clave: 'DEMOGRAFICOS_API_URL',
                etiqueta: 'URL del servicio',
                descripcion: 'Endpoint REST de datos demográficos del paciente.',
                tipo: 'url',
            },
            {
                clave: 'DEMOGRAFICOS_CENTRO_SANITARIO',
                etiqueta: 'Centro sanitario',
                descripcion: 'Código del centro en SAP (ej. HSVM).',
                tipo: 'texto',
            },
            {
                clave: 'DEMOGRAFICOS_AUTH_USER',
                etiqueta: 'Usuario',
                descripcion: 'Usuario Basic Auth de SAP PO (compartido con Citas).',
                tipo: 'texto',
            },
            {
                clave: 'DEMOGRAFICOS_AUTH_PASS',
                etiqueta: 'Contraseña',
                descripcion: 'Contraseña Basic Auth de SAP PO (compartida con Citas).',
                tipo: 'secreto',
            },
            {
                clave: 'DEMOGRAFICOS_TIMEOUT_MS',
                etiqueta: 'Tiempo de espera (ms)',
                descripcion: 'Máximo de espera de la respuesta.',
                tipo: 'numero',
                minimo: 1000,
                maximo: 60000,
            },
        ],
    },
    {
        codigo: 'sap_citas',
        nombre: 'SAP PO – Citas médicas',
        descripcion: 'Consulta la agenda del paciente y cancela citas. Usa el usuario y la contraseña de SAP PO – Datos demográficos.',
        parametros: [
            {
                clave: 'CITAS_API_URL',
                etiqueta: 'URL de agenda',
                descripcion: 'Endpoint de la agenda de citas del paciente.',
                tipo: 'url',
            },
            {
                clave: 'CANCELAR_CITA_API_URL',
                etiqueta: 'URL de cancelación',
                descripcion: 'Endpoint para cancelar una cita.',
                tipo: 'url',
            },
            {
                clave: 'CITAS_CANCELAR_LIMITE_HORAS',
                etiqueta: 'Límite para cancelar (horas)',
                descripcion: 'Horas mínimas de anticipación para cancelar.',
                tipo: 'numero',
                minimo: 0,
                maximo: 720,
            },
            {
                clave: 'CITAS_TIMEOUT_MS',
                etiqueta: 'Tiempo de espera (ms)',
                descripcion: 'Máximo de espera de la respuesta.',
                tipo: 'numero',
                minimo: 1000,
                maximo: 60000,
            },
        ],
    },
    {
        codigo: 'labcore',
        nombre: 'Labcore – Resultados de laboratorio',
        descripcion: 'Órdenes, analitos y PDF de los resultados de laboratorio.',
        parametros: [
            {
                clave: 'LABCORE_API_URL',
                etiqueta: 'URL del API',
                descripcion: 'URL base del API de integración de Labcore.',
                tipo: 'url',
            },
            {
                clave: 'LABCORE_LOGIN',
                etiqueta: 'Usuario',
                descripcion: 'Usuario de integración de Labcore.',
                tipo: 'texto',
            },
            {
                clave: 'LABCORE_PASSWORD',
                etiqueta: 'Contraseña',
                descripcion: 'Contraseña de integración de Labcore.',
                tipo: 'secreto',
            },
            {
                clave: 'LABCORE_REPORT_CODE',
                etiqueta: 'Código de reporte',
                descripcion: 'Plantilla del PDF de resultados (ej. RP001).',
                tipo: 'texto',
            },
            {
                clave: 'LABCORE_TIMEOUT_MS',
                etiqueta: 'Tiempo de espera (ms)',
                descripcion: 'Máximo de espera de la respuesta.',
                tipo: 'numero',
                minimo: 1000,
                maximo: 60000,
            },
        ],
    },
    {
        codigo: 'xero',
        nombre: 'Agfa Xero – Imágenes diagnósticas',
        descripcion: 'Genera el ticket de un solo uso y la URL del visor de imágenes del paciente.',
        parametros: [
            {
                clave: 'XERO_URL_TICKET',
                etiqueta: 'URL de tickets',
                descripcion: 'API de tickets del cluster Xero o del reverse proxy.',
                tipo: 'url',
            },
            {
                clave: 'XERO_URL_VISOR',
                etiqueta: 'URL del visor',
                descripcion: 'URL pública donde el paciente abre el visor (reverse proxy). Debe coincidir con la CSP del front.',
                tipo: 'url',
            },
            {
                clave: 'XERO_USUARIO',
                etiqueta: 'Usuario',
                descripcion: 'Usuario del visor que solicita el ticket.',
                tipo: 'texto',
            },
            {
                clave: 'XERO_CLAVE',
                etiqueta: 'Contraseña',
                descripcion: 'Contraseña del usuario de tickets.',
                tipo: 'secreto',
            },
            {
                clave: 'XERO_DURACION_TICKET_SEG',
                etiqueta: 'Duración del ticket (s)',
                descripcion: 'Vigencia del ticket en segundos.',
                tipo: 'numero',
                minimo: 30,
                maximo: 3600,
            },
            {
                clave: 'XERO_ROLES_TICKET',
                etiqueta: 'Rol del ticket',
                descripcion: 'Rol con el que se emite el ticket (ej. EprUser).',
                tipo: 'texto',
            },
            {
                clave: 'XERO_TEMA_PACIENTE',
                etiqueta: 'Tema: todos los estudios',
                descripcion: 'Plantilla del visor para todos los estudios del paciente.',
                tipo: 'texto',
            },
            {
                clave: 'XERO_TEMA_ESTUDIO',
                etiqueta: 'Tema: un estudio',
                descripcion: 'Plantilla del visor para un estudio puntual.',
                tipo: 'texto',
            },
            {
                clave: 'XERO_FORMATO_ID_PACIENTE',
                etiqueta: 'Formato del PatientID',
                descripcion: 'Comodines {tipoDocumento} y {numeroDocumento}.',
                tipo: 'texto',
            },
            {
                clave: 'XERO_TIMEOUT_MS',
                etiqueta: 'Tiempo de espera (ms)',
                descripcion: 'Máximo de espera de la respuesta.',
                tipo: 'numero',
                minimo: 1000,
                maximo: 60000,
            },
        ],
    },
];
function buscarDefinicionParametro(clave) {
    for (const integracion of exports.CATALOGO_INTEGRACIONES) {
        const parametro = integracion.parametros.find((p) => p.clave === clave);
        if (parametro)
            return { integracion, parametro };
    }
    return undefined;
}
//# sourceMappingURL=catalogo-parametros.js.map