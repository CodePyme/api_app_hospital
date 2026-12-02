import { IsOptional, IsString, Matches } from 'class-validator';

export class SolicitarVisorImagenesDto {
  /**
   * Número de acceso (AccessionNumber) del estudio asignado por AGFA (segmento ORB.18).
   * Si no se envía, el visor muestra todos los estudios del paciente.
   */
  @IsOptional()
  @IsString({ message: 'El número de acceso debe ser un texto' })
  @Matches(/^[A-Za-z0-9-]{1,64}$/, {
    message:
      'El número de acceso solo puede contener letras, números y guiones (máximo 64 caracteres)',
  })
  numeroAcceso?: string;
}
