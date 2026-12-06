# REPORT — Agente 03: Security / RLS Auditor (Sprint S1)

## Metadatos
- Estado: ✅ Completado
- Sprint: S1

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `.agent/reports/03-security.md` | creado | Informe de auditoría de seguridad, RLS, middleware, aislamiento de capas y cierre de sesión para Sprint S1. (`src/`, `public/` y `supabase/` intactos en modo solo lectura; no se creó `supabase/storage_policies.sql` por corresponder a Sprint 3+). |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `Get-ChildItem -Path src, public -Recurse -File \| Select-Object -ExpandProperty FullName` | ✅ | Inventario completo de archivos en `src/` y `public/` sin acceder a `.env*`. |
| `Get-ChildItem -Path src, public -Recurse -File \| Select-String -Pattern "SERVICE_ROLE_KEY\|sb_secret_\|\.env\.local\|getSession\|supabase\.co\|eyJ"` | ✅ | 0 ocurrencias de `SERVICE_ROLE_KEY`, `sb_secret_`, `.env.local` o tokens JWT (`eyJ`). 1 coincidencia en comentario (`src/middleware.ts:29`) y 1 exclusión de caché en SW (`public/sw.js:46`). |
| `Get-ChildItem -Path src\features, src\shared\ui -Recurse -File -ErrorAction SilentlyContinue \| Select-String -Pattern "shared/supabase\|@supabase"` | ✅ | 0 imports en `src/features/*/components/` y `src/shared/ui/`. Coincidencias únicamente en `repositories/` y `services/` (`carga-academica`). |
| `Get-ChildItem -Path src, public -Recurse -File \| Select-String -Pattern "localStorage\|sessionStorage\|indexedDB\|dangerouslySetInnerHTML\|process\.env"` | ✅ | `process.env` limitado a `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en `middleware.ts`, `client.ts` y `server.ts`. `localStorage` únicamente en `offlineQueue.ts` y `LogoutButton.tsx` (limpieza `gd_*`) con guarda SSR. |

## Checks del Gate
- [x] **Secretos y credenciales:** 0 ocurrencias de `SERVICE_ROLE_KEY`, `sb_secret_`, `.env.local` ni tokens/secretos quemados en `src/` y `public/`. No se leyó ni listó ningún `.env*`.
- [x] **Auth en servidor (`getUser` vs `getSession`):** `src/middleware.ts` (`L30-L32`), `src/app/(dashboard)/page.tsx` (`L39-L41`), `src/app/(dashboard)/actions.ts` (`L41-L44`) y `src/features/carga-academica/services/carga-academica.service.ts` (`L51-L54`) validan la sesión exclusivamente con `supabase.auth.getUser()`. 0 llamadas a `getSession()` en servidor.
- [x] **Middleware y rutas PWA:** `src/middleware.ts` redirige a `/login` si `!user` (`L36-L40`), redirige a `/` si `user` visita `/login` (`L42-L46`), y su `config.matcher` (`L52-L56`) permite `manifest.json`, `sw.js`, `favicon.ico`, `_next/static`, `_next/image` e imágenes sin exponer rutas privadas.
- [x] **Aislamiento de capas:** `src/features/*/components/` (`auth`, `carga-academica`) y `src/shared/ui/` tienen 0 imports de `src/shared/supabase/*`, `@/shared/supabase/*` o `@supabase/*`.
- [x] **Validación en frontera y `docente_id`:** `loginAction` (`LoginSchema.safeParse`), todas las acciones en `src/app/(dashboard)/actions.ts` (`GrupoSchema`, `CargaAcademicaSchema`, `CambiarEstadoCargaSchema`, `ImportarEstudiantesPayloadSchema`, `GrupoIdSchema` vía `safeParse`) y `carga-academica.service.ts` (`parseOrThrow` con `safeParse`) validan las entradas. `docente_id` se obtiene exclusivamente desde `supabase.auth.getUser()` (`requireDocenteId`), nunca desde el cliente, y el servicio verifica pertenencia (`assertGrupoDelDocente`, `carga.docente_id !== docenteId`).
- [x] **Logout y caché local:** `src/app/(dashboard)/LogoutButton.tsx` (`L31-L41`) ejecuta `offlineQueue.clear()`, elimina todas las claves `gd_*` de `window.localStorage` con guarda SSR (`L7-L26`) e invoca `signOutAction()` en `src/app/(auth)/login/actions.ts` (`L65-L69`), que ejecuta `supabase.auth.signOut()` y redirige a `/login`. `public/sw.js` solo cachea activos estáticos (`/manifest.json`, `/icons/`, `/_next/static/`) y excluye `/auth/` y `supabase.co`.
- [x] **RLS y consistencia con `supabase/schema.sql`:** Las consultas en `grupos.repository.ts`, `carga.repository.ts`, `estudiantes.repository.ts` y `carga-academica.service.ts` respetan el modelo `docente_id = auth.uid()` y `estudiantes.repository.ts:70` usa `{ onConflict: 'grupo_id,numero_lista' }`, consistente con `UNIQUE(grupo_id, numero_lista)` en `supabase/schema.sql:33`.

## Blockers / Hallazgos

| Severidad (ALTA/MEDIA/BAJA) | Archivo:Línea | Hallazgo | Corrección requerida |
|---|---|---|---|
| BAJA | `src/features/carga-academica/repositories/carga.repository.ts:60-65` | `setActiva(id, activa)` (al igual que `findById` en `carga.repository.ts:38-43`, `findById` en `grupos.repository.ts:25-30` y `listByGrupo` en `estudiantes.repository.ts:13-32`) filtra por `id` / `grupo_id` sin incluir `.eq('docente_id', docenteId)` directamente en el repositorio. Actualmente está mitigado por RLS (`auth.uid() = docente_id`) y por las validaciones previas en `carga-academica.service.ts` (`assertGrupoDelDocente` y `carga.docente_id !== docenteId`). | Opcional (defensa en profundidad, no bloqueante para S1): aceptar `docenteId` y encadenar `.eq('docente_id', docenteId)` en consultas de mutación/lectura por ID en futuros sprints. |

## Próximo paso
- Lanzar Agente 04 (`04-testing`) para ejecutar las pruebas unitarias y de validación con Vitest sobre esquemas Zod, `parseEstudiantesPegados` y `offlineQueue`.
