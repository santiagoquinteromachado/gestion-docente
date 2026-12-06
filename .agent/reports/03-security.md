# REPORT — Agente 03: Security / RLS Auditor (Sprint S3)

## Metadatos
- Estado: ✅ Completado
- Sprint: S3

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `supabase/storage_policies.sql` | creado | Script SQL 100% idempotente (`INSERT ... ON CONFLICT (id) DO NOTHING` + `DROP POLICY IF EXISTS` / `CREATE POLICY`) para buckets privados `'guias'` y `'evidencias'` restringiendo acceso por `(storage.foldername(name))[1] = auth.uid()::text` y `auth.uid() IS NOT NULL` para el rol `authenticated`. |
| `.agent/reports/03-security.md` | modificado | Informe de auditoría de seguridad, cierre de hallazgos BAJA de S2, defensa en profundidad en `observador` y `planeacion`, aislamiento UI y políticas Storage del Sprint S3 (solo lectura sobre `src/`, `public/`, `supabase/schema.sql`, `next.config.ts` y `package.json`). |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `Select-String` en `src/` (`GEMINI_API_KEY\|SERVICE_ROLE_KEY\|sb_secret_\|\.env\.local\|getSession\s*\(\|toISOString\(\)\.slice\|eyJhbGci`) | ✅ | `0` coincidencias en todo `src/`. |
| `Select-String` en `src/` (`(?<![A-Za-z0-9_-])dark:\|@custom-variant\s+dark\|--color-dark-\|referencia-diseno`) | ✅ | `0` coincidencias en `src/`. |
| `Select-String` en `src/shared/ui` y `src/features/*/components` (`@supabase/\|shared/supabase`) | ✅ | `0` coincidencias; aislamiento estricto de componentes UI confirmado. |
| `Select-String` en `src/` (`dangerouslySetInnerHTML\|innerHTML\|\beval\s*\(\|:\s*any\b\|\bas\s+any\b`) | ✅ | `0` coincidencias en código fuente no-test. |
| `Select-String` en `src/` (`getUser\s*\(`) | ✅ | Validación exclusiva vía `supabase.auth.getUser()` en `src/middleware.ts:32`, `src/shared/utils/serviceHelpers.ts:39`, `src/shared/supabase/offlineQueue.ts:265`, todas las Server Actions y páginas del dashboard (`/`, `/clase/[asignacionId]`, `/gestion`, `/cuenta`, `/pendientes`, `/planeacion`). |
| `Select-String` en `src/` (`\.delete\s*\(`) | ✅ | `0` llamadas a `.delete()` físico en `src/features/observador/` (solo soft delete `anulada = true` en `observador.repository.ts:71-89`). |
| `Select-String` en `src/` (`DomainError\|toSafeUserMessage`) | ✅ | `toSafeUserMessage` aplicado en todas las Server Actions de `(dashboard)/actions.ts`, `clase/[asignacionId]/actions.ts`, `pendientes/actions.ts` y `planeacion/actions.ts`. |
| `git status --short` | ✅ | Confirmada integridad de archivos auditados sin alteraciones en `src/`, `public/`, `supabase/schema.sql`, `next.config.ts` o `package.json`. |

## Checks del Gate
- [x] **Patrones y secretos prohibidos:** `0` ocurrencias de `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `sb_secret_`, `.env.local`, `getSession()` en servidor y `toISOString().slice(0, 10)` en `src/`.
- [x] **Estética AulaClara y aislamiento UI:** `0` clases `dark:*`, `0` `@custom-variant dark`, `0` `--color-dark-*`, `0` imports desde `referencia-diseno/`, y `0` imports de `@supabase/` o `shared/supabase` en `src/features/*/components/` y `src/shared/ui/`.
- [x] **Cierre hallazgo BAJA S2 #1 (`DomainError` y Server Actions):** `src/shared/errors/DomainError.ts` implementa `DomainError` y `toSafeUserMessage` (ocultando errores técnicos y mapeando `23505`). Confirmado su uso en todas las Server Actions de `src/app/(dashboard)/actions.ts`, `src/app/(dashboard)/clase/[asignacionId]/actions.ts`, `src/app/(dashboard)/pendientes/actions.ts` y `src/app/(dashboard)/planeacion/actions.ts`. En `src/app/(auth)/login/actions.ts`, los errores de `signInWithPassword` también se traducen a mensajes seguros sin exponer detalles crudos.
- [x] **Cierre hallazgo BAJA S2 #2 (`offlineQueue.ts` fail-closed):** Confirmado en `src/shared/supabase/offlineQueue.ts` que `flush()` exige incondicionalmente `maybeAuth.getUser()` con `user.id` string no vacío (abortando con `{ ok: 0, failed: snapshot.length }` sin mutar la BD ni perder pendientes si falla o no hay usuario), y `runTableMutation()` exige `docenteId.trim().length > 0`, inyecta `docente_id` en `upsert`/`insert`, elimina `id`/`docente_id` del payload de actualización y encadena obligatoriamente `.eq('id', id).eq('docente_id', docenteId)` en `update`.
- [x] **Defensa en profundidad y RLS en `observador` y `planeacion`:**
  - `src/features/observador/repositories/observador.repository.ts`: todas las lecturas/mutaciones (`listarPorAsignacionYFecha`, `findById`, `anular`, `listarBandejaDocente`, `contarPendientesRevision`, `actualizarRevisionPc`) filtran por `.eq('docente_id', docenteId)`; `observador` no posee `.delete()` físico (solo soft delete `anulada = true`).
  - `src/features/observador/services/observador.service.ts`: obtiene `docenteId` vía `requireDocenteId(supabase)` (`auth.getUser()`), valida todas las entradas con `parseOrThrow(..., input)` (Zod `.safeParse()`), valida pertenencia de carga, estudiante y observación, y bloquea la revisión de observaciones anuladas con `DomainError`.
  - `src/features/planeacion/repositories/planeacion.repository.ts`: todas las consultas/mutaciones (`listarPorDocente`, `findById`, `update`, `setEjecutada`, `remove`) filtran por `.eq('docente_id', docenteId)` y `create` recibe `docente_id` resuelto en el servicio.
  - `src/features/planeacion/services/planeacion.service.ts`: obtiene `docenteId` vía `requireDocenteId(supabase)` (`auth.getUser()`), valida todas las entradas con `parseOrThrow(..., input)` (Zod `.safeParse()`), valida protocolo `http`/`https` en `RecursoPlaneacionSchema` / `normalizarRecursosUrls` (previniendo URLs `javascript:` en `<a href={recurso.url}>` de `TarjetaPlaneacion.tsx`) y verifica pertenencia de asignación y planeación antes de mutar.
- [x] **Auth, Middleware y Logout:** `src/middleware.ts` valida sesión con `supabase.auth.getUser()`, protege rutas privadas y excluye archivos PWA (`manifest.json`, `sw.js`, iconos) en `matcher`. `src/app/(dashboard)/LogoutButton.tsx` ejecuta `await offlineQueue.clear()`, limpia claves `gd_*` en `localStorage` con guarda SSR y llama a `signOutAction()`.
- [x] **Políticas idempotentes de Storage:** Creado `supabase/storage_policies.sql` para los buckets privados `'guias'` y `'evidencias'` conforme a `SKILL.md` y `supabase/schema.sql`.

## Hallazgos

| Severidad (ALTA/MEDIA/BAJA) | Archivo:Línea | Hallazgo | Corrección requerida |
|---|---|---|---|
| — | — | Ningún hallazgo de severidad ALTA, MEDIA o BAJA en Sprint S3; cerrados los 2 hallazgos BAJA de S2 (`toSafeUserMessage` en Server Actions y `offlineQueue.ts` 100% fail-closed). | Ninguna requerida. |

## Blockers / Hallazgos
- Ninguno.

## Próximo paso
- Lanzar Agente 04 (`04-testing`) para actualizar las pruebas unitarias/integración de Sprint S3 (incluyendo `offlineQueue` fail-closed, `DomainError`, bandeja PC de `observador` y slice `planeacion`).
