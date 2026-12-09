# CONTEXT — Memoria Compartida del Proyecto

## 1. Estado Global
| Campo | Valor |
|---|---|
| Proyecto | Plataforma de Gestión Docente (`gestion-docente`) |
| Sprint activo | `S6.1` |
| Fase actual | `SPRINT_DONE` |
| Último agente completado | `05-qa-integration` |
| Blocker activo | `ninguno` |

**Fases por sprint:** `FASE_0` → `FASE_1` (backend) → `FASE_2` (frontend) → `FASE_3` (security) → `FASE_4` (testing) → `FASE_5` (QA) → `SPRINT_DONE`.

## 2. Entorno Confirmado
- Next.js App Router (`src/` dir) + TypeScript `strict: true` + Tailwind CSS.
- Gestor de paquetes: `npm` / `npx`.
- Base de datos: **Supabase Cloud** (`supabase/schema.sql` ya ejecutado con 6 tablas, 2 ENUMs, 4 índices parciales y RLS activo).
- Infraestructura ya existente en el repo:
  - `.env.local` (configurado localmente — **prohibido leer**)
  - `src/shared/supabase/client.ts`
  - `src/shared/supabase/server.ts`
  - `src/middleware.ts`

## 3. Variables de Entorno Permitidas
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Publishable key)
- `GEMINI_API_KEY` (solo servidor, a partir de Sprint 5)

## 4. Features por Slice
| Slice | Schemas | Repositories | Services | Components | Tests | Sprint |
|---|---|---|---|---|---|---|
| `auth` | ✅ | — | — | ✅ | ✅ | S1 |
| `carga-academica` | ✅ | ✅ | ✅ | ✅ | ✅ | S1 |
| `asistencia` | ✅ | ✅ | ✅ | ✅ | ✅ | S2 |
| `observador` | ✅ | ✅ | ✅ | ✅ | ✅ | S2–S5 |
| `planeacion` | ✅ | ✅ | ✅ | ✅ | ✅ | S3–S5 |
| `auditoria` | ✅ | ✅ | ✅ | ✅ | ✅ | S4, S6.1 |
| `calificaciones` | ✅ | ✅ | ✅ | ✅ | ✅ | S6, S6.1 |

## 5. Decisiones Arquitectónicas
- `[AGENTE-00]` Vertical Slice en `src/features/` + rutas delgadas en `src/app/`.
- `[AGENTE-00]` Esquemas Zod creados en Fase 1 (Backend) para desbloquear Frontend sin dependencias circulares.
- `[AGENTE-00]` Asistencia por excepción (`UNIQUE(asignacion_id, estudiante_id, fecha)`).
- `[AGENTE-00]` Soft delete en observaciones (`anulada = true`) y archivo de materias (`activa = false`).
- `[AGENTE-00]` Sin `SERVICE_ROLE_KEY`; seguridad delegada 100% a RLS + `getUser()`.
- `[ORQUESTADOR-S1]` Se instaló `vite` (`devDependencies`, `--legacy-peer-deps`) para satisfacer el `peerDependency` obligatorio de `vitest@5.1.2` y habilitar `npx vitest run`.
- `[S2-REGLA]` Defensa en profundidad: `.eq('docente_id', docenteId)` obligatorio en toda lectura/mutación por `id`, `asignacion_id` o `grupo_id`.
- `[S2-REGLA]` Fechas operativas `YYYY-MM-DD` calculadas en `America/Bogota` (`Intl.DateTimeFormat`), prohibido `toISOString().slice(0, 10)`.
- `[S2-REGLA]` `next.config.ts` sin `cacheComponents` ni `partialPrefetching` para compatibilidad de despliegue en Vercel.
- `[S2.5-UI]` Migración visual al sistema de diseño AulaClara en modo claro exclusivo (`Red Hat Display`, `Commissioner`, `Source Code Pro`, `@theme` claro, shell 3 destinos `/`, `/gestion`, `/cuenta`, sin `dark:*`, sin datos mock ni fotos estáticas), manteniendo 100% intactos backend, esquemas Zod, repositorios, servicios, `offlineQueue` y las 104 pruebas existentes.
- `[S3-SEGURIDAD]` `DomainError` + `toSafeUserMessage` en Server Actions y endurecimiento fail-closed en `offlineQueue.ts` (exigiendo `auth.getUser()` y `.eq('docente_id', user.id)` incondicionalmente).
- `[S3-ALCANCE]` Bandeja de revisión PC en `observador` (`revisada_en_pc`, `detalle_formal`) y CRUD de `planeacion` sin `GEMINI_API_KEY` (reservada para S5).
- `[S4-ALCANCE]` Nuevo slice `auditoria` con reportes filtrables, métricas consolidadas, CSV seguro (BOM UTF-8, RFC 4180, anti CSV/Formula Injection) e impresión en modo claro; sin migraciones SQL ni `GEMINI_API_KEY`.
- `[S4-STORAGE]` Adjuntos privados en `planeaciones.recursos_urls` (bucket `'guias'`, MIME PDF/JPG/PNG/WebP, máx. 5 MB, prefijo `${docenteId}/planeaciones/${planeacionId}/...`, Signed URLs temporales sin `getPublicUrl`, subida vía Route Handler `/api/planeacion/guias` para soportar 5 MB sin modificar `next.config.ts`).
- `[S5-IA]` Cliente REST nativo `src/shared/ai/geminiClient.ts` (`fetch` + `x-goog-api-key` + `AbortSignal.timeout(15000)` + Zod + `DomainError`, sin nuevas dependencias npm), `sanitizarPiiEstudiante.ts` para protección de menores y flujo Human-in-the-Loop estricto en `/planeacion` (`justificacion_ia`) y `/pendientes` (`detalle_formal`).
- `[S5-VERCEL]` Ajuste del límite máximo de guías privadas de `5 MB` a `4 MB` (`4 * 1024 * 1024`) para prevenir `413 Content Too Large` en Vercel Serverless (techo 4.5 MB).
- `[S6-CALIFICACIONES]` Migración SQL idempotente `supabase/calificaciones_migration.sql` (`configuracion_academica`, `actividades_evaluativas`, `calificaciones` con RLS `auth.uid() = docente_id`), nuevo slice `src/features/calificaciones/` (escala `1.0–5.0` máx. 1 decimal, tope `100%` por periodo, CSV seguro reutilizando `csvExport.ts`), configuración en `/cuenta`, indicador discreto en `TarjetaCargaAcademica` y pestañas **Asistencia | Calificaciones** en `/clase/[asignacionId]` sin modificar `BottomNav`.
- `[S6.1-UX-AUDITORIA]` Mini-sprint de pulido UX y extensión de auditoría sin cambios SQL (`supabase/`, `next.config.ts` y `package.json` intactos): (1) entrada inteligente de notas (`normalizarEntradaNota`: `3,4`/`34`/`4` -> `3.4`/`4.0` con error descriptivo inline y `NotaSchema` intacto), (2) exportación `"CSV Calificaciones"` y sección/métricas de calificaciones en `/auditoria`, (3) bandeja de pendientes descartable en `/` con persistencia SSR-safe en `localStorage` (`gd_bandeja_inicio_oculta`) y chip de reapertura en escritorio.

## 6. Registro de Blockers
*(Ninguno por ahora)*