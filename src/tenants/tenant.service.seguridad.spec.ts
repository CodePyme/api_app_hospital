import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { TenantService } from './tenant.service';
import { Tenant } from './tenant.entity';
import { TenantConnectionManager } from './tenant-connection.manager';

describe('TenantService: cambio de conexión de BD', () => {
  const tenantActual = {
    id: 't1',
    dominio: 'clinica.x',
    slug: 'clinica',
    dbHost: '10.0.0.5',
    dbPort: 5432,
    dbUsername: 'app',
    dbPassword: 'secreta',
    dbDatabase: 'clinica',
  } as Tenant;
  const repositorio = {
    findOne: jest.fn(),
    save: jest.fn((tenant: Tenant) => Promise.resolve(tenant)),
  };
  const conexiones = { cerrarConexion: jest.fn() };
  const servicio = new TenantService(
    repositorio as unknown as Repository<Tenant>,
    conexiones as unknown as TenantConnectionManager,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repositorio.findOne.mockImplementation(
      ({ where }: { where: { id?: string } }) =>
        Promise.resolve(where.id ? { ...tenantActual } : null),
    );
  });

  it('no permite cambiar el servidor de BD sin reenviar la contraseña (robo de credenciales)', async () => {
    await expect(
      servicio.actualizarTenant('t1', { dbHost: 'atacante.com' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repositorio.save).not.toHaveBeenCalled();
  });

  it('respeta la lista de servidores permitidos', async () => {
    process.env.TENANT_DB_HOSTS_PERMITIDOS = '10.0.0.5,10.0.0.6';
    await expect(
      servicio.actualizarTenant('t1', {
        dbHost: 'atacante.com',
        dbPassword: 'x',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    delete process.env.TENANT_DB_HOSTS_PERMITIDOS;
  });

  it('cierra la conexión cacheada al actualizar', async () => {
    await servicio.actualizarTenant('t1', {
      dbHost: '10.0.0.6',
      dbPassword: 'nueva',
    });
    expect(conexiones.cerrarConexion).toHaveBeenCalledWith('clinica.x');
  });
});
