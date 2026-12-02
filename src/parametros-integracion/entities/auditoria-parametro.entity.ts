import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Registro de cada cambio en los parámetros de integración (quién, cuándo, qué). Los valores
 * secretos nunca se guardan aquí: se registran como "********".
 */
@Entity({ name: 'auditoria_parametros_integracion' })
export class AuditoriaParametro {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'clave', type: 'varchar', length: 100 })
  clave: string;

  /** "actualizar" o "restablecer" (volver al valor del .env). */
  @Column({ name: 'accion', type: 'varchar', length: 20 })
  accion: string;

  @Column({ name: 'valor_anterior', type: 'text', nullable: true })
  valorAnterior: string | null;

  @Column({ name: 'valor_nuevo', type: 'text', nullable: true })
  valorNuevo: string | null;

  @Column({ name: 'usuario_id', type: 'uuid', nullable: true })
  usuarioId: string | null;

  @Column({
    name: 'usuario_correo',
    type: 'varchar',
    length: 150,
    nullable: true,
  })
  usuarioCorreo: string | null;

  @Column({ name: 'ip', type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;
}
