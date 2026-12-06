# REPORT — Agente 03: Security / RLS Auditor (Sprint S2)

## Metadatos
- Estado: ✅ Completado
- Sprint: S2

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `.agent/reports/03-security.md` | modificado | Informe de auditoría de seguridad y RLS para Sprint S2 (solo lectura sobre `src/`, `public/`, `supabase/`, `next.config.ts` y `package.json`). |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `Get-ChildItem -Path src -Recurse -File \| Select-String -Pattern "SERVICE_ROLE_KEY\|sb_secret_\|\.env\.local\|getSession\(\)\|toISOString\(\)\.slice\(0,\s*10\)\|toISOString\(\)\.slice\(0,10\)"` | ✅ | 0 coincidencias en `src/` (exit code `0`). |
| `Get-ChildItem -Path src -Recurse -File \| Select-String -Pattern "toISOString\|eyJ\|Bearer\s+"` | ✅ | 0 tokens quemados; las 4 llamadas a `toISOString()` corresponden únicamente a timestamps `created_at` / `updated_at`. |
| `Get-ChildItem -Path src\features\*\components, src\shared\ui -Recurse -File -ErrorAction SilentlyContinue \| Select-String -Pattern "shared/supabase\|@supabase/"` | ✅ | 0 coincidencias en componentes UI y `src/shared/ui/` (aislamiento de capas cumplido). |
| `Get-ChildItem -Path src -Recurse -File \| Select-String -Pattern "\.delete\("` | ✅ | Solo `asistencia.repository.ts` (líneas 64 y 85, con `.eq('docente_id', docenteId)`), `offlineQueue.ts` (`listeners.delete`) y `offlineQueue.test.ts` (`store.delete`). Cero `.delete()` en `observador`. |
| `Get-ChildItem -Path src -Recurse -File \| Select-String -Pattern "cacheComponents\|partialPrefetching"` | ✅ | 0 coincidencias en `src/` (y `next.config.ts` verificado limpio). |
| `Get-ChildItem -Path src -Recurse -File \| Select-String -Pattern "navigator\.\|window\.\|SpeechRecognition\|webkitSpeechRecognition\|localStorage\|indexedDB"` | ✅ | Todos los accesos a APIs de navegador están protegidos con `typeof window !== 'undefined'` / `typeof navigator !== 'undefined'`, `useEffect` o `useSyncExternalStore`. |

## Checks del Gate
- [x] **Secretos y patrones prohibidos:** 0 ocurrencias de `SERVICE_ROLE_KEY`, `sb_secret_`, `.env.local`, tokens quemados, `getSession()` y `toISOString().slice(0, 10)` en `src/`.
- [x] **Defensa en profundidad en repositorios:** `grupos.repository.ts`, `carga.repository.ts`, `estudiantes.repository.ts`, `asistencia.repository.ts` y `observador.repository.ts` encadenan `.eq('docente_id', docenteId)` en todas sus consultas de lectura, actualización y eliminación por `id`, `asignacion_id` o `grupo_id`, e inyectan `docente_id` desde `requireDocenteId` (`getUser()`) en escrituras.
- [x] **Cola offline (`src/shared/supabase/offlineQueue.ts`):** `flush()` valida sesión mediante `auth.getUser()`, aborta sin mutar si hay error o falta usuario (`{ ok: 0, failed: snapshot.length }`), inyecta `docente_id` desde la sesión en `upsert`/`insert`, y elimina `docente_id` del payload + encadena `.eq('docente_id', docenteId)` en `update`.
- [x] **Auth en servidor, rutas S2 y Middleware:** `src/middleware.ts` usa `supabase.auth.getUser()`, protege `/clase/[asignacionId]` redirigiendo a `/login` si `!user` y permite pasar `manifest.json`, `sw.js` e iconos SVG. `page.tsx`, `actions.ts`, `asistencia.service.ts` y `observador.service.ts` validan con `getUser()` y `safeParse()` de Zod en frontera, y verifican pertenencia de `asignacion_id` y `estudiante_id`.
- [x] **Aislamiento de capas:** 0 imports de `src/shared/supabase/*`, `@/shared/supabase/*` o `@supabase/*` en `src/features/*/components/` y `src/shared/ui/`.
- [x] **Soft delete estricto en `observador`:** `observador.repository.ts` y `observador.service.ts` utilizan `anulada = true` + `motivo_anulacion` (filtrando `anulada = false` al listar) y nunca ejecutan `.delete()` sobre `observaciones`.
- [x] **Configuración Next.js 16 y SSR:** `next.config.ts` no declara `cacheComponents` ni `partialPrefetching`; `ObservacionRapidaSheet.tsx`, `VistaSalonClase.tsx`, `SalonClaseBridge.tsx`, `OfflineQueueBridge.tsx`, `LogoutButton.tsx`, `PwaRegister.tsx`, `SyncStatusBadge.tsx`, `offlineQueue.ts` y los servicios offline protegen el acceso a `window`, `navigator` y Web Speech API para SSR.
- [x] **Limpieza de sesión:** `LogoutButton.tsx` ejecuta `offlineQueue.clear()` y limpia las claves `gd_*` de `localStorage` antes de `signOutAction()`.

## Hallazgos

| Severidad (ALTA/MEDIA/BAJA) | Archivo:Línea | Hallazgo | Corrección requerida |
|---|---|---|---|
| BAJA | `src/shared/supabase/offlineQueue.ts:263-278` y `src/shared/supabase/offlineQueue.ts:136-139` | La validación de `auth.getUser()` y el encadenamiento `.eq('docente_id', docenteId)` en `update` son condicionales (`if (maybeAuth && typeof maybeAuth.getUser === 'function')` y `typeof afterIdFilter.eq === 'function'`) para mantener compatibilidad con mocks S1 en `offlineQueue.test.ts`. En producción `createClient()` siempre provee `auth.getUser()` y `.eq()`, y RLS protege la BD, pero una guarda no fail-closed debilita la invariante si se inyectara un cliente incompleto. | Una vez Agente 04 actualice los mocks de `offlineQueue.test.ts` para incluir `auth.getUser` y `.eq('docente_id', ...)`, exigir `auth.getUser()` y `.eq('docente_id', ...)` de forma incondicional (fail-closed). |
| BAJA | `src/app/(dashboard)/clase/[asignacionId]/actions.ts:25-30` | `formatearErrorAccion` retorna `error.message` para cualquier `error instanceof Error`. Aunque los errores de PostgREST llegan como objetos planos y caen al mensaje genérico, un `Error` inesperado de runtime podría exponer un mensaje técnico al cliente. | Introducir una clase de error de dominio controlada (p. ej. `DomainError`) o filtrar los mensajes permitidos antes de devolverlos al cliente. |

## Blockers / Hallazgos
- Sin hallazgos de severidad **ALTA** ni **MEDIA**. Dos observaciones de severidad **BAJA** registradas en la tabla de hallazgos para endurecimiento progresivo.

## Próximo paso
- Lanzar Agente 04 (`04-testing`) para implementar y ejecutar la suite de pruebas del Sprint S2 (incluyendo esquemas de `asistencia` y `observador`, lógica pura de pase de lista, cola offline con sesión/docente_id y mocks actualizados).
