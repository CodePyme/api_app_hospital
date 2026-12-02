import { IsNotEmpty, IsObject, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CancelarCitaDto {
  @IsString()
  @IsNotEmpty({ message: 'El identificador de la cita (IdCita) es requerido' })
  @Matches(/^[A-Za-z0-9-]{1,30}$/, { message: 'El identificador de la cita no es válido' })
  idCita: string;

  @IsString()
  @IsNotEmpty({ message: 'El motivo de cancelación (IdMotivo) es requerido' })
  @MaxLength(10, { message: 'El motivo de cancelación no es válido' })
  idMotivo: string;

  @IsString()
  @IsOptional()
  @MaxLength(500, { message: 'Las observaciones no pueden superar 500 caracteres' })
  observaciones?: string;

  @IsOptional()
  @IsObject({ message: 'Los datos de la cita deben ser un objeto' })
  datosCita?: Record<string, any>;
}
