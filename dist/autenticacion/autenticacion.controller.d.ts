import { AutenticacionService } from './autenticacion.service';
import { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import { SolicitarOtpDto } from './dto/solicitar-otp.dto';
import { VerificarOtpDto } from './dto/verificar-otp.dto';
import { Usuario } from './entities/usuario.entity';
export declare class AutenticacionController {
    private readonly autenticacionService;
    constructor(autenticacionService: AutenticacionService);
    solicitarOtp(solicitarOtpDto: SolicitarOtpDto): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<{
        correoDestino?: string;
        correoEnmascarado: string;
        telefonoEnmascarado: string | null;
        expiraEn: Date;
    }>>;
    verificarOtp(verificarOtpDto: VerificarOtpDto): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<{
        token: string;
        usuario: Omit<Usuario, "contrasena">;
        paciente: import("../pacientes/entities/paciente.entity").Paciente;
    }>>;
    iniciarSesion(iniciarSesionDto: IniciarSesionDto): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<{
        token: string;
        usuario: any;
    }>>;
    obtenerPerfil(usuario: Usuario): Promise<import("../common/interfaces/respuesta-api.interface").RespuestaApi<any>>;
}
