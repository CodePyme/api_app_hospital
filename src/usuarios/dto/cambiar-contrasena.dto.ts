import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class CambiarContrasenaDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).{10,}$/, {
    message: 'La contraseña debe tener al menos 10 caracteres e incluir letras y números',
  })
  nuevaContrasena: string;
}
