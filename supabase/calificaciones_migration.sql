-- ============================================================================
-- MIGRACIÓN IDEMPOTENTE: MÓDULO DE CALIFICACIONES Y CONFIGURACIÓN ACADÉMICA
-- Sprint 6 (S6) - Segura para ejecutar múltiples veces en Supabase Cloud
-- ============================================================================

-- 1. HABILITAR EXTENSIÓN PARA UUIDS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLA: configuracion_academica (Escala y número de periodos por docente)
CREATE TABLE IF NOT EXISTS public.configuracion_academica (
    docente_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    cantidad_periodos SMALLINT NOT NULL DEFAULT 3 CHECK (cantidad_periodos IN (3, 4)),
    nota_aprobatoria NUMERIC(2,1) NOT NULL DEFAULT 3.0 CHECK (nota_aprobatoria >= 1.0 AND nota_aprobatoria <= 5.0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. TABLA: actividades_evaluativas (Actividades ponderadas por materia y periodo)
CREATE TABLE IF NOT EXISTS public.actividades_evaluativas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    asignacion_id UUID NOT NULL REFERENCES public.carga_academica(id) ON DELETE CASCADE,
    periodo SMALLINT NOT NULL CHECK (periodo BETWEEN 1 AND 4),
    nombre VARCHAR(120) NOT NULL,
    porcentaje NUMERIC(5,2) NOT NULL CHECK (porcentaje > 0 AND porcentaje <= 100),
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. TABLA: calificaciones (Notas por actividad y estudiante)
CREATE TABLE IF NOT EXISTS public.calificaciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    docente_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    actividad_id UUID NOT NULL REFERENCES public.actividades_evaluativas(id) ON DELETE CASCADE,
    estudiante_id UUID NOT NULL REFERENCES public.estudiantes(id) ON DELETE CASCADE,
    nota NUMERIC(2,1) NOT NULL CHECK (nota >= 1.0 AND nota <= 5.0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(actividad_id, estudiante_id)
);

-- 5. ÍNDICES DE RENDIMIENTO (Idempotentes)
CREATE INDEX IF NOT EXISTS idx_actividades_docente_asignacion_periodo
    ON public.actividades_evaluativas(docente_id, asignacion_id, periodo);

CREATE INDEX IF NOT EXISTS idx_calificaciones_docente_actividad
    ON public.calificaciones(docente_id, actividad_id);

CREATE INDEX IF NOT EXISTS idx_calificaciones_docente_estudiante
    ON public.calificaciones(docente_id, estudiante_id);

-- 6. ROW LEVEL SECURITY (RLS) + POLÍTICAS IDEMPOTENTES
ALTER TABLE public.configuracion_academica ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actividades_evaluativas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calificaciones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acceso total a configuracion academica propia" ON public.configuracion_academica;
CREATE POLICY "Acceso total a configuracion academica propia"
    ON public.configuracion_academica
    FOR ALL
    TO authenticated
    USING (auth.uid() = docente_id)
    WITH CHECK (auth.uid() = docente_id);

DROP POLICY IF EXISTS "Acceso total a actividades evaluativas propias" ON public.actividades_evaluativas;
CREATE POLICY "Acceso total a actividades evaluativas propias"
    ON public.actividades_evaluativas
    FOR ALL
    TO authenticated
    USING (auth.uid() = docente_id)
    WITH CHECK (auth.uid() = docente_id);

DROP POLICY IF EXISTS "Acceso total a calificaciones propias" ON public.calificaciones;
CREATE POLICY "Acceso total a calificaciones propias"
    ON public.calificaciones
    FOR ALL
    TO authenticated
    USING (auth.uid() = docente_id)
    WITH CHECK (auth.uid() = docente_id);

-- 7. PERMISOS PARA ROL AUTHENTICATED
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.configuracion_academica TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.actividades_evaluativas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.calificaciones TO authenticated;
