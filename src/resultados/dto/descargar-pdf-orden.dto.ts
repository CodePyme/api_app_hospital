import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class DescargarPdfOrdenDto {
  @IsString({ message: 'El número de orden debe ser un texto' })
  @IsNotEmpty({ message: 'El número de orden (internalNumber) es requerido' })
  @Matches(/^[A-Za-z0-9-]{1,30}$/, {
    message: 'El número de orden no es válido',
  })
  internalNumber: string;
}
