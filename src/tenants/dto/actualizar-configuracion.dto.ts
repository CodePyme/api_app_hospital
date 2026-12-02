import {
  IsHexColor,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

/**
 * Datos de personalización (branding) del tenant. Se validan estrictamente porque se
 * muestran a todos los pacientes y se incrustan en los correos de OTP.
 */
export class ActualizarConfiguracionDto {
  @IsOptional()
  @IsString({ message: 'El nombre de la entidad debe ser un texto' })
  @MaxLength(150, {
    message: 'El nombre de la entidad no puede superar 150 caracteres',
  })
  nombreEntidad?: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['https'], require_protocol: true },
    { message: 'El logo debe ser una URL https válida' },
  )
  @MaxLength(500, {
    message: 'La URL del logo no puede superar 500 caracteres',
  })
  logoUrl?: string;

  @IsOptional()
  @IsHexColor({
    message: 'El color primario debe ser un color hexadecimal (ej. #075c39)',
  })
  colorPrimario?: string;

  @IsOptional()
  @IsHexColor({
    message: 'El color secundario debe ser un color hexadecimal (ej. #9cc516)',
  })
  colorSecundario?: string;
}
