import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { CitasService } from './citas.service';
import { PacientesService } from '../pacientes/pacientes.service';
import { IntegracionCitasHospitalService } from './services/integracion-citas-hospital.service';

describe('CitasService.cancelarCitaPaciente (IDOR)', () => {
  const repositorio = {
    findOne: jest.fn(),
    create: jest.fn((datos: unknown) => datos),
    save: jest.fn((datos: object) =>
      Promise.resolve({ id: 'auditoria-1', ...datos }),
    ),
  };
  const solicitud = {
    tenantConexion: { getRepository: () => repositorio },
  } as unknown as Request;
  const integracion = {
    consultarAgendaPaciente: jest.fn(),
    cancelarCitaSAP: jest.fn(),
  };
  const servicio = new CitasService(
    solicitud,
    {} as PacientesService,
    integracion as unknown as IntegracionCitasHospitalService,
  );
  const paciente = {
    id: 'u1',
    tipoDocumento: 'CC',
    numeroDocumento: '111',
    pacienteId: 'p1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    integracion.consultarAgendaPaciente.mockResolvedValue({
      citas: [{ idCita: '5001' }],
    });
    integracion.cancelarCitaSAP.mockResolvedValue({
      exitosa: true,
      idMessage: 'S',
      message: 'ok',
    });
  });

  it('rechaza cancelar una cita que no está en la agenda del paciente y no llama a SAP', async () => {
    await expect(
      servicio.cancelarCitaPaciente(
        { idCita: '9999', idMotivo: 'M11' },
        paciente,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(integracion.cancelarCitaSAP).not.toHaveBeenCalled();
    expect(integracion.consultarAgendaPaciente).toHaveBeenCalledWith({
      tipoDocumento: 'CC',
      numeroDocumento: '111',
    });
  });

  it('rechaza si SAP no devuelve la agenda (falla cerrado)', async () => {
    integracion.consultarAgendaPaciente.mockResolvedValue({ citas: [] });
    await expect(
      servicio.cancelarCitaPaciente(
        { idCita: '5001', idMotivo: 'M11' },
        paciente,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(integracion.cancelarCitaSAP).not.toHaveBeenCalled();
  });

  it('cancela cuando la cita es del paciente', async () => {
    const respuesta = await servicio.cancelarCitaPaciente(
      { idCita: '5001', idMotivo: 'M11' },
      paciente,
    );
    expect(integracion.cancelarCitaSAP).toHaveBeenCalledWith({
      idCita: '5001',
      idMotivo: 'M11',
    });
    expect(respuesta.exito).toBe(true);
  });
});
