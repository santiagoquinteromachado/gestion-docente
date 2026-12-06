-- ============================================================================
-- POLÍTICAS DE SUPABASE STORAGE (Idempotentes) - Sprint S3+
-- Estructura de carpetas obligatoria: <docente_id>/<feature>/<archivo>
-- Buckets privados: 'guias' (planeaciones) y 'evidencias' (observador/clase)
-- ============================================================================

-- 1. Asegurar creación de buckets privados sin sobrescribir configuración existente
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('guias', 'guias', false),
  ('evidencias', 'evidencias', false)
ON CONFLICT (id) DO NOTHING;

-- 2. Políticas RLS idempotentes sobre storage.objects para el bucket 'guias'
DROP POLICY IF EXISTS "Docente gestiona sus guias" ON storage.objects;
CREATE POLICY "Docente gestiona sus guias"
ON storage.objects
FOR ALL
TO authenticated
USING (
  bucket_id = 'guias'
  AND auth.uid() IS NOT NULL
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'guias'
  AND auth.uid() IS NOT NULL
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Políticas RLS idempotentes sobre storage.objects para el bucket 'evidencias'
DROP POLICY IF EXISTS "Docente gestiona sus evidencias" ON storage.objects;
CREATE POLICY "Docente gestiona sus evidencias"
ON storage.objects
FOR ALL
TO authenticated
USING (
  bucket_id = 'evidencias'
  AND auth.uid() IS NOT NULL
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'evidencias'
  AND auth.uid() IS NOT NULL
  AND (storage.foldername(name))[1] = auth.uid()::text
);
