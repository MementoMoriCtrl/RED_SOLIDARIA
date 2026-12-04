-- Durable assignment history. Generated nullable keys make uniqueness apply
-- only to ACTIVA rows while retaining any number of suspended/revoked rows.
CREATE TABLE asignacion_encargado (
    id_asignacion BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_emergencia BIGINT UNSIGNED NOT NULL,
    id_usuario BIGINT UNSIGNED NOT NULL,
    estado VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    creada_en DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    actualizada_en DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
        ON UPDATE CURRENT_TIMESTAMP(6),
    usuario_activo_id BIGINT UNSIGNED GENERATED ALWAYS AS
        (CASE WHEN estado = 'ACTIVA' THEN id_usuario ELSE NULL END) STORED,
    emergencia_activa_id BIGINT UNSIGNED GENERATED ALWAYS AS
        (CASE WHEN estado = 'ACTIVA' THEN id_emergencia ELSE NULL END) STORED,
    PRIMARY KEY (id_asignacion),
    UNIQUE KEY uk_asignacion_usuario_activo (usuario_activo_id),
    UNIQUE KEY uk_asignacion_emergencia_activa (emergencia_activa_id),
    KEY idx_asignacion_usuario_historial (id_usuario, creada_en),
    KEY idx_asignacion_emergencia_historial (id_emergencia, creada_en),
    CONSTRAINT chk_asignacion_encargado_estado
        CHECK (estado IN ('ACTIVA', 'SUSPENDIDA', 'REVOCADA')),
    CONSTRAINT fk_asignacion_encargado_emergencia
        FOREIGN KEY (id_emergencia) REFERENCES emergencia (id_emergencia)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_asignacion_encargado_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add the controlled operational role and its capabilities without changing
-- existing roles, assignments, users, or the master account.
INSERT INTO permiso (codigo, descripcion)
SELECT 'EMERGENCIA_GESTIONAR', 'Gestionar operaciones dentro de la emergencia asignada'
WHERE NOT EXISTS (SELECT 1 FROM permiso WHERE codigo = 'EMERGENCIA_GESTIONAR');

INSERT INTO permiso (codigo, descripcion)
SELECT 'DONACION_CONSULTAR', 'Consultar donaciones vinculadas a la emergencia asignada'
WHERE NOT EXISTS (SELECT 1 FROM permiso WHERE codigo = 'DONACION_CONSULTAR');

INSERT INTO permiso (codigo, descripcion)
SELECT 'RECURSO_CONSULTAR', 'Consultar el catálogo compartido de recursos'
WHERE NOT EXISTS (SELECT 1 FROM permiso WHERE codigo = 'RECURSO_CONSULTAR');

INSERT INTO permiso (codigo, descripcion)
SELECT 'DASHBOARD_CONSULTAR', 'Consultar estadísticas generales autorizadas'
WHERE NOT EXISTS (SELECT 1 FROM permiso WHERE codigo = 'DASHBOARD_CONSULTAR');

INSERT INTO permiso (codigo, descripcion)
SELECT 'REPORTE_ENTREGAS_CONSULTAR', 'Consultar entregas dentro de la emergencia asignada'
WHERE NOT EXISTS (SELECT 1 FROM permiso WHERE codigo = 'REPORTE_ENTREGAS_CONSULTAR');

INSERT INTO rol (codigo, nombre, descripcion)
SELECT 'ENCARGADO_EMERGENCIA', 'Encargado de emergencia', 'Rol operativo para trabajar en una emergencia asignada'
WHERE NOT EXISTS (SELECT 1 FROM rol WHERE codigo = 'ENCARGADO_EMERGENCIA');

INSERT INTO rol_permiso (id_rol, id_permiso)
SELECT r.id_rol, p.id_permiso
FROM rol r CROSS JOIN permiso p
WHERE r.codigo = 'ENCARGADO_EMERGENCIA'
  AND p.codigo IN ('EMERGENCIA_GESTIONAR', 'DONACION_CONSULTAR', 'DONACION_REGISTRAR',
                   'RECURSO_CONSULTAR', 'DASHBOARD_CONSULTAR', 'REPORTE_ENTREGAS_CONSULTAR')
  AND NOT EXISTS (
      SELECT 1 FROM rol_permiso rp
      WHERE rp.id_rol = r.id_rol AND rp.id_permiso = p.id_permiso
  );
