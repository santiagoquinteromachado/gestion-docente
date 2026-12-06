-- 1. HABILITAR EXTENSIÓN PARA UUIDS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TIPOS ENUMERADOS (Seguridad estricta desde la base de datos)
CREATE TYPE estado_asistencia AS ENUM ('PRESENTE', 'AUSENTE', 'TARDANZA', 'EXCUSA');
CREATE TYPE categoria_observacion AS ENUM ('TAREA', 'CONVIVENCIA', 'PARTICIPACION', 'ACADEMICO', 'OTRO');

-- ============================================================================
-- MÓDULO: CONSOLA (Estructura fija del año lectivo)
-- ============================================================================

CREATE TABLE public.grupos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    nombre VARCHAR(50) NOT NULL, -- Ej: '4°', '5°'
    anio_lectivo SMALLINT NOT NULL DEFAULT 2026,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Evita que la docente cree dos veces el mismo grupo en el mismo año
    UNIQUE(docente_id, nombre, anio_lectivo)
);

CREATE TABLE public.estudiantes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    grupo_id UUID NOT NULL REFERENCES public.grupos(id) ON DELETE CASCADE,
    numero_lista SMALLINT NOT NULL,
    nombre_completo VARCHAR(150) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE, -- false si se retira del colegio
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Evita números de lista duplicados en el mismo salón
    UNIQUE(grupo_id, numero_lista)
);

-- ============================================================================
-- MÓDULO: CARTUCHOS (Materias intercambiables)
-- ============================================================================

CREATE TABLE public.carga_academica (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    grupo_id UUID NOT NULL REFERENCES public.grupos(id) ON DELETE RESTRICT,
    materia VARCHAR(100) NOT NULL, -- Ej: 'Ciencias Naturales'
    color_hex VARCHAR(7) NOT NULL DEFAULT '#3B82F6', -- Para las 4 tarjetas móviles
    activa BOOLEAN NOT NULL DEFAULT TRUE, -- false si cambian la materia a mitad de año
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- MÓDULO: OPERACIÓN DIARIA (Asistencia, Observador y Planeación)
-- ============================================================================

-- Asistencia por excepción (Solo se guardan novedades, el resto se asume PRESENTE)
CREATE TABLE public.asistencias (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    asignacion_id UUID NOT NULL REFERENCES public.carga_academica(id) ON DELETE RESTRICT,
    estudiante_id UUID NOT NULL REFERENCES public.estudiantes(id) ON DELETE RESTRICT,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    estado estado_asistencia NOT NULL,
    observacion_excusa TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Un estudiante solo puede tener un registro de novedad por materia y día
    UNIQUE(asignacion_id, estudiante_id, fecha)
);

-- Observador del alumno (Soporta dictado por voz, bandeja PC y soft delete)
CREATE TABLE public.observaciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    asignacion_id UUID NOT NULL REFERENCES public.carga_academica(id) ON DELETE RESTRICT,
    estudiante_id UUID NOT NULL REFERENCES public.estudiantes(id) ON DELETE RESTRICT,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    categoria categoria_observacion NOT NULL,
    nota_rapida TEXT NOT NULL, -- Capturada en celular o por voz
    detalle_formal TEXT, -- Ampliada en PC para auditoría
    revisada_en_pc BOOLEAN NOT NULL DEFAULT FALSE, -- Controla la bandeja de entrada
    anulada BOOLEAN NOT NULL DEFAULT FALSE, -- Soft delete en lugar de borrar
    motivo_anulacion TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Planeación de sesiones y recursos en Storage
CREATE TABLE public.planeaciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    asignacion_id UUID NOT NULL REFERENCES public.carga_academica(id) ON DELETE RESTRICT,
    fecha_clase DATE NOT NULL,
    tema VARCHAR(200) NOT NULL,
    objetivo_pedagogico TEXT,
    justificacion_ia TEXT, -- Para la integración futura con Gemini API
    recursos_urls JSONB NOT NULL DEFAULT '[]'::JSONB, -- Arreglo de links y rutas de Supabase Storage
    ejecutada BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ÍNDICES DE RENDIMIENTO (Consultas rápidas en el salón)
-- ============================================================================

CREATE INDEX idx_estudiantes_grupo ON public.estudiantes(grupo_id) WHERE activo = TRUE;
CREATE INDEX idx_carga_activa ON public.carga_academica(docente_id) WHERE activa = TRUE;
CREATE INDEX idx_asistencias_fecha ON public.asistencias(asignacion_id, fecha);
CREATE INDEX idx_observaciones_bandeja ON public.observaciones(docente_id, revisada_en_pc) WHERE anulada = FALSE;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) - Cada docente solo ve y edita sus propios datos
-- ============================================================================

ALTER TABLE public.grupos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estudiantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carga_academica ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asistencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planeaciones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acceso total a grupos propios" ON public.grupos
    FOR ALL USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id);

CREATE POLICY "Acceso total a estudiantes propios" ON public.estudiantes
    FOR ALL USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id);

CREATE POLICY "Acceso total a carga propia" ON public.carga_academica
    FOR ALL USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id);

CREATE POLICY "Acceso total a asistencias propias" ON public.asistencias
    FOR ALL USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id);

CREATE POLICY "Acceso total a observaciones propias" ON public.observaciones
    FOR ALL USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id);

CREATE POLICY "Acceso total a planeaciones propias" ON public.planeaciones
    FOR ALL USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id);

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Para que futuras tablas hereden el mismo permiso automáticamente
ALTER DEFAULT PRIVILEGES IN SCHEMA public
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;