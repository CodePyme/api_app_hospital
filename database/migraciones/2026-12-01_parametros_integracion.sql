-- =============================================================================
-- Parametrización de integraciones (SAP PO, Labcore, Xero) – ejecutar en la BD de
-- CADA tenant si el entorno usa DB_SINCRONIZAR=false. Idempotente.
-- Requiere PostgreSQL 13+ (gen_random_uuid).
-- =============================================================================
CREATE TABLE IF NOT EXISTS parametros_integracion (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clave              varchar(100) NOT NULL UNIQUE,
  valor              text NOT NULL,
  es_secreto         boolean NOT NULL DEFAULT false,
  actualizado_por_id uuid NULL,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  actualizado_en     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auditoria_parametros_integracion (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clave          varchar(100) NOT NULL,
  accion         varchar(20) NOT NULL,
  valor_anterior text NULL,
  valor_nuevo    text NULL,
  usuario_id     uuid NULL,
  usuario_correo varchar(150) NULL,
  ip             varchar(64) NULL,
  creado_en      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_parametros_clave ON auditoria_parametros_integracion (clave);
