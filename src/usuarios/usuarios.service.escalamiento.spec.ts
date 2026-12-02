import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { UsuariosService } from './usuarios.service';
import { RolUsuario } from '../autenticacion/entities/usuario.entity';

/**
 * Arma el servicio con repositorios simulados y el usuario autenticado indicado.
 *
 * @param actor Usuario autenticado (req.user).
 * @returns Servicio y repositorios simulados.
 * @author calvarez
 */
function preparar(actor: Record<string, unknown>) {
  const repositorioUsuario = {
    findOne: jest.fn(),
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn((datos: unknown) => Promise.resolve(datos)),
    remove: jest.fn(),
  };
  const repositorioRol = { findOne: jest.fn() };
  const repositorioPermiso = { findBy: jest.fn() };
  const repositorios: Record<string, unknown> = {
    Usuario: repositorioUsuario,
    Rol: repositorioRol,
    Permiso: repositorioPermiso,
  };
  const solicitud = {
    user: actor,
    tenantConexion: {
      getRepository: (entidad: { name: string }) => repositorios[entidad.name],
    },
  } as unknown as Request;
  return {
    servicio: new UsuariosService(solicitud),
    repositorioUsuario,
    repositorioRol,
    repositorioPermiso,
  };
}

const administradorObjetivo = {
  id: 'admin-1',
  correoElectronico: 'jefe@clinica.com',
  rol: RolUsuario.ADMINISTRADOR,
  rolId: 'rol-admin',
  rolEntidad: {
    activo: true,
    permisos: [
      { activo: true, codigo: 'usuarios.editar' },
      { activo: true, codigo: 'tenants.ver' },
    ],
  },
  permisosDirectos: [],
};

describe('UsuariosService: escalamiento de privilegios', () => {
  const entornoOriginal = { ...process.env };
  beforeAll(() => {
    process.env.SUPER_ADMIN_CORREOS = 'admin@codepyme.com';
  });
  afterAll(() => {
    process.env = entornoOriginal;
  });

  it('no permite cambiar la contraseña de un usuario con más privilegios', async () => {
    const { servicio, repositorioUsuario } = preparar({
      id: 'u2',
      permisos: ['usuarios.editar'],
    });
    repositorioUsuario.findOne.mockResolvedValue({ ...administradorObjetivo });
    await expect(
      servicio.cambiarContrasena('admin-1', { nuevaContrasena: 'Nueva12345' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repositorioUsuario.save).not.toHaveBeenCalled();
  });

  it('no permite asignarse a sí mismo otro rol', async () => {
    const { servicio, repositorioUsuario } = preparar({
      id: 'u2',
      permisos: ['usuarios.editar'],
    });
    repositorioUsuario.findOne.mockResolvedValue({
      id: 'u2',
      correoElectronico: 'yo@clinica.com',
      rolId: 'rol-x',
      rolEntidad: {
        activo: true,
        permisos: [{ activo: true, codigo: 'usuarios.editar' }],
      },
      permisosDirectos: [],
    });
    await expect(
      servicio.actualizar('u2', { rolId: 'rol-admin' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('no permite crear un usuario con un rol que tiene permisos que el creador no tiene', async () => {
    const { servicio, repositorioUsuario, repositorioRol } = preparar({
      id: 'u2',
      permisos: ['usuarios.crear'],
    });
    repositorioUsuario.findOne.mockResolvedValue(null);
    repositorioRol.findOne.mockResolvedValue({
      id: 'rol-admin',
      codigo: 'administrador',
      permisos: [{ activo: true, codigo: 'tenants.ver' }],
    });
    await expect(
      servicio.crear({
        nombres: 'A',
        apellidos: 'B',
        correoElectronico: 'c@d.com',
        contrasena: 'x12345678',
        rolId: 'rol-admin',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('no permite crear un usuario con un correo reservado del super admin', async () => {
    const { servicio } = preparar({ id: 'u2', permisos: ['*'] });
    await expect(
      servicio.crear({
        nombres: 'A',
        apellidos: 'B',
        correoElectronico: 'Admin@CodePyme.com',
        contrasena: 'x12345678',
        rolId: 'r',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('un rol personalizado se guarda como PERSONALIZADO, no como ADMINISTRADOR', async () => {
    const { servicio, repositorioUsuario, repositorioRol } = preparar({
      id: 'u2',
      permisos: ['*'],
    });
    repositorioUsuario.findOne.mockResolvedValue(null);
    repositorioRol.findOne.mockResolvedValue({
      id: 'rol-aud',
      codigo: 'auditor',
      permisos: [{ activo: true, codigo: 'dashboard.ver' }],
    });
    await servicio.crear({
      nombres: 'A',
      apellidos: 'B',
      correoElectronico: 'aud@clinica.com',
      contrasena: 'x12345678',
      rolId: 'rol-aud',
    });
    expect(repositorioUsuario.create).toHaveBeenCalledWith(
      expect.objectContaining({ rol: RolUsuario.PERSONALIZADO }),
    );
  });
});
