import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

export class CrearUsuarioDto {
  @IsString()
  @IsNotEmpty()
  nombres: string;

  @IsString()
  @IsNotEmpty()
  apellidos: string;

  @IsEmail()
  @IsNotEmpty()
  correoElectronico: string;

  @IsString()
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).{10,}$/, {
    message: 'La contraseña debe tener al menos 10 caracteres e incluir letras y números',
  })
  contrasena: string;

  @IsUUID('4', { message: 'El rol seleccionado no es válido' })
  @IsNotEmpty({ message: 'Debes seleccionar un rol para el usuario' })
  rolId: string;

  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  permisoIds?: string[];

  @IsBoolean()
  @IsOptional()
  activo?: boolean;
}
