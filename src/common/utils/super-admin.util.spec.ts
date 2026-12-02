import {
  esCorreoSuperAdmin,
  esSuperAdminPlataforma,
  esTenantPlataforma,
} from './super-admin.util';

describe('super-admin.util', () => {
  const entornoOriginal = { ...process.env };

  beforeEach(() => {
    process.env.SUPER_ADMIN_TENANT = 'plataforma';
    process.env.SUPER_ADMIN_CORREOS =
      'admin@codepyme.com, Soporte@CodePyme.com';
  });

  afterAll(() => {
    process.env = entornoOriginal;
  });

  it('es super admin solo con correo reservado Y tenant plataforma', () => {
    expect(
      esSuperAdminPlataforma('admin@codepyme.com', { slug: 'plataforma' }),
    ).toBe(true);
    expect(
      esSuperAdminPlataforma('ADMIN@codepyme.com', { dominio: 'Plataforma' }),
    ).toBe(true);
  });

  it('el mismo correo en el tenant de una clínica NO es super admin', () => {
    expect(
      esSuperAdminPlataforma('admin@codepyme.com', {
        slug: 'clinica-x',
        dominio: 'clinica.x',
      }),
    ).toBe(false);
  });

  it('un correo no reservado en el tenant plataforma NO es super admin', () => {
    expect(
      esSuperAdminPlataforma('otro@codepyme.com', { slug: 'plataforma' }),
    ).toBe(false);
  });

  it('falla cerrado si SUPER_ADMIN_TENANT no está configurado', () => {
    delete process.env.SUPER_ADMIN_TENANT;
    expect(esTenantPlataforma({ slug: '' })).toBe(false);
    expect(esSuperAdminPlataforma('admin@codepyme.com', { slug: '' })).toBe(
      false,
    );
  });

  it('normaliza la lista de correos reservados', () => {
    expect(esCorreoSuperAdmin('soporte@codepyme.com')).toBe(true);
    expect(esCorreoSuperAdmin('')).toBe(false);
  });
});
