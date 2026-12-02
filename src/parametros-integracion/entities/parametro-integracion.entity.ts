import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Valor de un parámetro de integración guardado para el tenant. Si no existe fila para una
 * clave, se usa la variable del .env con el mismo nombre.
 */
@Entity({ name: 'parametros_integracion' })
export class ParametroIntegracion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Nombre del parámetro (igual a la variable del .env). */
  @Column({ name: 'clave', type: 'varchar', length: 100, unique: true })
  clave: string;

  /** Valor; si es secreto va cifrado con AES-256-GCM (prefijo "v1:"). */
  @Column({ name: 'valor', type: 'text' })
  valor: string;

  @Column({ name: 'es_secreto', type: 'boolean', default: false })
  esSecreto: boolean;

  @Column({ name: 'actualizado_por_id', type: 'uuid', nullable: true })
  actualizadoPorId: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
