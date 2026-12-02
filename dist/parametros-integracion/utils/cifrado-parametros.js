"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.cifradoDisponible = cifradoDisponible;
exports.cifrarValor = cifrarValor;
exports.descifrarValor = descifrarValor;
const crypto = __importStar(require("crypto"));
const PREFIJO = 'v1:';
function obtenerLlave() {
    const frase = (process.env.PARAMETROS_CLAVE_CIFRADO ?? '').trim();
    if (frase.length < 16)
        return null;
    return crypto.createHash('sha256').update(frase).digest();
}
function cifradoDisponible() {
    return obtenerLlave() !== null;
}
function cifrarValor(texto) {
    const llave = obtenerLlave();
    if (!llave)
        throw new Error('PARAMETROS_CLAVE_CIFRADO no está configurada');
    const iv = crypto.randomBytes(12);
    const cifrador = crypto.createCipheriv('aes-256-gcm', llave, iv);
    const cifrado = Buffer.concat([
        cifrador.update(texto, 'utf8'),
        cifrador.final(),
    ]);
    const etiqueta = cifrador.getAuthTag();
    return PREFIJO + Buffer.concat([iv, etiqueta, cifrado]).toString('base64');
}
function descifrarValor(valorCifrado) {
    const llave = obtenerLlave();
    if (!llave || !valorCifrado?.startsWith(PREFIJO))
        return null;
    try {
        const datos = Buffer.from(valorCifrado.slice(PREFIJO.length), 'base64');
        const iv = datos.subarray(0, 12);
        const etiqueta = datos.subarray(12, 28);
        const cifrado = datos.subarray(28);
        const descifrador = crypto.createDecipheriv('aes-256-gcm', llave, iv);
        descifrador.setAuthTag(etiqueta);
        return Buffer.concat([
            descifrador.update(cifrado),
            descifrador.final(),
        ]).toString('utf8');
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=cifrado-parametros.js.map