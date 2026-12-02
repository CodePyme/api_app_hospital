import { IsOptional, Matches } from 'class-validator';

export class ConsultarOrdenesDto {
  @IsOptional()
  @Matches(/^[0-9]{1,5}$/, { message: 'La página debe ser un número' })
  pagina?: string;

  @IsOptional()
  @Matches(/^[0-9]{1,3}$/, {
    message: 'El límite debe ser un número de máximo 3 dígitos',
  })
  limite?: string;

  @IsOptional()
  @Matches(/^[A-Za-z0-9-]{0,30}$/, {
    message: 'El código de cliente no es válido',
  })
  clientCode?: string;
}
