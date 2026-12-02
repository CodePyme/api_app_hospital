"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.obtenerCorreosSuperAdmin = obtenerCorreosSuperAdmin;
exports.esCorreoSuperAdmin = esCorreoSuperAdmin;
exports.esTenantPlataforma = esTenantPlataforma;
exports.esSuperAdminPlataforma = esSuperAdminPlataforma;
function normalizar(valor) {
    return (valor ?? '').trim().toLowerCase();
}
function obtenerCorreosSuperAdmin() {
    return (process.env.SUPER_ADMIN_CORREOS ?? '')
        .split(',')
        .map((correo) => normalizar(correo))
        .filter(Boolean);
}
function esCorreoSuperAdmin(correo) {
    const correoNormalizado = normalizar(correo);
    return (Boolean(correoNormalizado) &&
        obtenerCorreosSuperAdmin().includes(correoNormalizado));
}
function esTenantPlataforma(tenant) {
    const tenantPlataforma = normalizar(process.env.SUPER_ADMIN_TENANT);
    if (!tenantPlataforma || !tenant)
        return false;
    return (normalizar(tenant.slug) === tenantPlataforma ||
        normalizar(tenant.dominio) === tenantPlataforma);
}
function esSuperAdminPlataforma(correo, tenant) {
    return esCorreoSuperAdmin(correo) && esTenantPlataforma(tenant);
}
//# sourceMappingURL=super-admin.util.js.map