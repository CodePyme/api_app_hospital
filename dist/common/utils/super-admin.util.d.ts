export interface TenantIdentificable {
    slug?: string | null;
    dominio?: string | null;
}
export declare function obtenerCorreosSuperAdmin(): string[];
export declare function esCorreoSuperAdmin(correo?: string | null): boolean;
export declare function esTenantPlataforma(tenant?: TenantIdentificable | null): boolean;
export declare function esSuperAdminPlataforma(correo: string | null | undefined, tenant: TenantIdentificable | null | undefined): boolean;
