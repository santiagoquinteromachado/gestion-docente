---
name: security-rls-storage
description: Auditoria de politicas RLS en Supabase, reglas idempotentes de Storage, validacion de middleware con getUser y limpieza de sesion.
---

# SKILL: Auditoría de Seguridad, RLS y Storage



## 1. Verificación RLS (6 tablas en remoto)
Las políticas `FOR ALL USING (auth.uid() = docente_id) WITH CHECK (auth.uid() = docente_id)` ya existen en:
`grupos`, `estudiantes`, `carga_academica`, `asistencias`, `observaciones`, `planeaciones`.
- No vuelvas a ejecutar `CREATE POLICY` sin `DROP POLICY IF EXISTS`.
- Verifica que ninguna consulta en `src/` asuma acceso multi-docente ni omita validar la sesión del usuario.

## 2. Políticas de Supabase Storage (A partir de Sprint 3)
Cuando se creen los buckets privados `guias` y `evidencias`, redacta `supabase/storage_policies.sql` en formato idempotente usando la estructura de carpetas `<docente_id>/<feature>/<archivo>`:
```sql
DROP POLICY IF EXISTS "Docente gestiona sus guias" ON storage.objects;
CREATE POLICY "Docente gestiona sus guias"
ON storage.objects
FOR ALL
USING (
  bucket_id = 'guias'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'guias'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
```

## 3. Checklist de Auth y Cliente
- `src/middleware.ts` usa `supabase.auth.getUser()`, redirige a `/login` si `!user` y redirige a `/` si `user` visita `/login`.
- El `matcher` de `src/middleware.ts` permite pasar archivos PWA (`manifest.json`, `sw.js`, iconos) sin bloquearlos.
- Al cerrar sesión (`signOut`), se invoca `offlineQueue.clear()` y se limpian las claves de caché local del usuario.
- `grep_search` en `src/` debe devolver **0 coincidencias** para `SERVICE_ROLE_KEY`, `sb_secret_` y `.env.local`.