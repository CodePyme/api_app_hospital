import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class ObtenerDetalleOrdenDto {
  @IsString({ message: 'El número de orden debe ser un texto' })
  @IsNotEmpty({ message: 'El número de orden (internalNumber) es requerido' })
  @Matches(/^[A-Za-z0-9-]{1,30}$/, {
    message: 'El número de orden no es válido',
  })
  internalNumber: string;

  @IsOptional()
  @IsString({ message: 'El código de cliente debe ser un texto' })
  @Matches(/^[A-Za-z0-9-]{0,30}$/, {
    message: 'El código de cliente no es válido',
  })
  clientCode?: string;
}
