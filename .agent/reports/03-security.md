# REPORT — Agente 03: Security / RLS Auditor (Mini-sprint S6.1)

## Metadatos
- Estado: ✅ Aprobado (0 hallazgos ALTA, 0 MEDIA, 2 BAJA no bloqueantes)
- Sprint: S6.1 (Auditoría de cierre sobre cambios de Agente 01 y Agente 02)

## Archivos auditados (solo lectura sobre `src/`, `supabase/`, `next.config.ts`, `package.json`)
| Ruta | Alcance S6.1 | Notas |
|---|---|---|
| `src/features/calificaciones/services/calculoNotas.ts` | Auditado | `normalizarEntradaNota` valida entrada rápida (`1`–`5`, `10`–`50`, `1.0`–`5.0` máx. 1 decimal) de forma pura y determinista. |
| `src/features/calificaciones/schemas/calificaciones.schema.ts` | Intacto | Verificado vía `git status --short`: sin cambios en S6.1; `NotaSchema` mantiene rango servidor `1.0–5.0` con máximo 1 decimal (`finite`, `min(1.0)`, `max(5.0)`, `refine`). |
| `src/features/calificaciones/components/PlanillaCalificacionesView.tsx` | Auditado | `'use client'` sin imports de Supabase; normaliza notas en cliente con `normalizarEntradaNota`, delega persistencia a Server Actions y exporta CSV vía `generarCsvPlanillaNotas` (`generarCsvSeguro`). |
| `src/features/auditoria/schemas/auditoria.schema.ts` | Auditado | `FiltroAuditoriaSchema` valida fechas `YYYY-MM-DD`, UUIDs opcionales (`grupoId`, `asignacionId`, `estudianteId`), búsqueda (`max(120)`) y `fechaInicio <= fechaFin`; `TipoExportacionCsvSchema` restringe los 5 tipos CSV permitidos; no acepta `docente_id`. |
| `src/features/auditoria/repositories/auditoria.repository.ts` | Auditado | Todas las consultas (`grupos`, `carga_academica`, `estudiantes`, `asistencias`, `observaciones`, `planeaciones`, `configuracion_academica`, `actividades_evaluativas`, `calificaciones`) filtran con `.eq('docente_id', docenteId)`. Manejo seguro de tabla ausente (`42P01`/`PGRST205`) en `esErrorTablaFaltante`. |
| `src/features/auditoria/services/auditoria.service.ts` | Auditado | `obtenerCatalogosAuditoria` y `consultarReporteAuditoria` exigen `requireDocenteId(supabase)` (`auth.getUser()`), validan entradas con `parseOrThrow(FiltroAuditoriaSchema, input)` y verifican pertenencia de `grupoId`, `asignacionId` y `estudianteId` al docente autenticado. |
| `src/features/auditoria/services/csvExport.ts` | Auditado | `generarCsvCalificaciones` y `generarCsvConsolidado` pasan todas sus celdas por `generarCsvSeguro` -> `escaparCeldaCsv`: BOM UTF-8 (`\uFEFF`), RFC 4180 (`"`, `,`, `\r`, `\n` + `\r\n`) y neutralización anti CSV/Formula Injection (`FORMULA_INJECTION_REGEX = /^(?:[=+\-@\t\r]|\s+[=+\-@])/`). |
| `src/app/(dashboard)/auditoria/page.tsx` | Auditado | Server Component autenticado con `supabase.auth.getUser()` (redirige a `/login` si `!user`); serializa `ReporteAuditoriaDTO` explícitamente sin exponer `docente_id`. |
| `src/app/(dashboard)/auditoria/actions.ts` | Auditado | `'use server'`; `consultarAuditoriaAction` valida con `FiltroAuditoriaSchema.safeParse`, exige `supabase.auth.getUser()`, serializa DTO sin `docente_id` y sanea excepciones con `toSafeUserMessage` (`DomainError`). |
| `src/features/auditoria/components/types.ts` | Auditado | Tipos DTO puros sin `docente_id` ni dependencias de Supabase. |
| `src/features/auditoria/components/ResumenMetricasAuditoria.tsx` | Auditado | `'use client'` sin imports de Supabase; presenta métricas agregadas incluyendo tarjeta de `Calificaciones` con fallback si `!calificacionesDisponibles`. |
| `src/features/auditoria/components/AuditoriaView.tsx` | Auditado | `'use client'` sin imports de Supabase; valida filtros con `FiltroAuditoriaSchema.safeParse` antes de consultar; enlaces de planeación provienen de `normalizarRecursosUrls` (`protocol: /^https?$/`). |
| `src/features/observador/components/BandejaPendientesPanel.tsx` | Auditado | Componente presentacional sin acceso a `localStorage` ni imports de Supabase; agrega botón opcional `onCerrar`. |
| `src/features/carga-academica/components/ConsolaDashboardClient.tsx` | Auditado | `'use client'` sin imports de Supabase; acceso SSR-safe a `window.localStorage` (`useEffect` + `try/catch`) usando únicamente la clave booleana `gd_bandeja_inicio_oculta` (0 PII/tokens). |
| `src/app/(dashboard)/LogoutButton.tsx` | Auditado | *(Nota: reside en `src/app/(dashboard)/LogoutButton.tsx`, no en `src/shared/ui/`)* Ejecuta `offlineQueue.clear()`, elimina toda clave `localStorage` con prefijo `gd_` (incluyendo `gd_bandeja_inicio_oculta` y `gd_offline_queue_v1`) con guarda `typeof window === 'undefined'` y llama `signOutAction()` (`supabase.auth.signOut()`). |

## Hallazgos por severidad

| Severidad (ALTA/MEDIA/BAJA) | Archivo:Línea | Hallazgo | Corrección requerida |
|---|---|---|---|
| BAJA | `src/features/auditoria/repositories/auditoria.repository.ts:335-352` | En `listarCalificacionesEnRango`, la consulta a `calificaciones` pasa `.in('actividad_id', actividadIds)` en el query string de PostgREST. Aunque está acotada con `.eq('docente_id', docenteId)` (sin fuga entre docentes), un rango histórico muy amplio con cientos/miles de actividades evaluativas podría exceder el límite de longitud de URL (`414 URI Too Long`). | Opcional/futura mejora: particionar `actividadIds` en lotes (p. ej. 100–200 IDs) cuando `actividadIds.length` sea grande. |
| BAJA | `src/app/(dashboard)/auditoria/page.tsx:46-55` | `AuditoriaContenido` invoca `createAuditoriaService(supabase).consultarReporteAuditoria(...)` sin `try/catch` + `toSafeUserMessage` ni `error.tsx` en `src/app/(dashboard)/auditoria/`. En producción Next.js oculta los detalles técnicos del error, pero un fallo transitorio de BD/red renderizaría la pantalla de error genérica en lugar de un mensaje controlado. | Opcional/futura mejora: añadir un `error.tsx` en el segmento o capturar errores inesperados en `AuditoriaContenido` mostrando un estado de recuperación saneado con `toSafeUserMessage`. |

**Resumen de conteo actual:**
- **ALTA:** `0`
- **MEDIA:** `0`
- **BAJA:** `2`

## Checklist de verificaciones S6.1

### 1. Validación servidor de notas y cálculos (`calculoNotas.ts` / `calificaciones.schema.ts`)
- [x] `src/features/calificaciones/schemas/calificaciones.schema.ts` sin cambios en S6.1 (`git status --short` vacío).
- [x] `NotaSchema` (`calificaciones.schema.ts:20-28`) mantiene validación servidor `1.0–5.0` con máximo 1 decimal, aplicada en `calificaciones.service.ts:372, 419` vía `parseOrThrow`.
- [x] `normalizarEntradaNota` (`calculoNotas.ts:65-115`) restringe entradas a `1..5`, `10..50` (`/10`) y `1.0..5.0` (1 decimal).

### 2. Aislamiento multi-tenant y RLS en Auditoría (`auditoria.repository.ts`, `auditoria.service.ts`)
- [x] `auditoria.service.ts:337, 346` obtiene `docenteId` exclusivamente con `requireDocenteId(supabase)` (`supabase.auth.getUser()`), sin confiar en IDs del cliente.
- [x] `auditoria.service.ts:350-391` valida existencia/pertenencia al docente de `grupoId`, `asignacionId` y `estudianteId` contra los catálogos propios del docente.
- [x] `auditoria.repository.ts` filtra `.eq('docente_id', docenteId)` en todas las tablas consultadas, incluyendo `configuracion_academica` (`línea 271`), `actividades_evaluativas` (`línea 294`) y `calificaciones` (`línea 341`).
- [x] `esErrorTablaFaltante` (`líneas 89-96`) solo degrada con `calificacionesDisponibles: false` ante códigos `42P01` / `PGRST205`; cualquier otro error de BD se relanza para ser saneado por `toSafeUserMessage` en `actions.ts`.

### 3. Exportación CSV segura (`csvExport.ts`)
- [x] `UTF8_BOM = '\uFEFF'` (`línea 11`) aplicado al inicio en `generarCsvSeguro` (`línea 151`).
- [x] Terminadores CRLF (`\r\n`, `línea 151`) y escape RFC 4180 para `"`, `,`, `\r`, `\n` (`líneas 14, 135-137`).
- [x] `neutralizarInyeccionFormulaCsv` (`líneas 13, 120-126`) neutraliza valores que inician con `=`, `+`, `-`, `@`, `\t`, `\r` o espacios seguidos de `=`, `+`, `-`, `@` anteponiendo `'`, cubriendo todas las celdas de `generarCsvCalificaciones` (`líneas 305-335`) y `generarCsvConsolidado` (`líneas 337-494`).
- [x] `construirNombreArchivoCsv` (`líneas 504-513`) sanea fechas eliminando cualquier carácter fuera de `[0-9-]` y mapea el tipo mediante `SLUG_POR_TIPO`.

### 4. Autenticación en Server Component/Actions y manejo de errores (`auditoria/page.tsx`, `auditoria/actions.ts`)
- [x] `auditoria/page.tsx:37-43` verifica `supabase.auth.getUser()` y redirige a `/login` si `!user`.
- [x] `auditoria/actions.ts:198-219` valida con `FiltroAuditoriaSchema.safeParse(input)` y autentica con `supabase.auth.getUser()`.
- [x] `auditoria/actions.ts:230-238` captura errores con `toSafeUserMessage`, evitando filtrar mensajes internos de PostgreSQL/PostgREST al cliente.
- [x] Tanto `page.tsx` como `actions.ts` mapean DTOs explícitos sin `docente_id`.

### 5. `localStorage`, SSR-safety y limpieza de sesión
- [x] `ConsolaDashboardClient.tsx:21, 48-86`: inicializa `bandejaOculta` en `false` durante SSR; lee `window.localStorage.getItem('gd_bandeja_inicio_oculta')` únicamente dentro de `useEffect` (con `try/catch`); no almacena PII, tokens ni datos académicos (solo `'true'`).
- [x] `LogoutButton.tsx:8-27, 36-42`: invoca `offlineQueue.clear()`, elimina toda clave `gd_` de `window.localStorage` (incluyendo `gd_bandeja_inicio_oculta`) de forma SSR-safe (`typeof window === 'undefined'`) y ejecuta `signOutAction()`.

### 6. Escaneo de patrones prohibidos e integridad de archivos protegidos
Comandos ejecutados:
```powershell
git status --short
$pattern = "SERVICE_ROLE_KEY|sb_secret_|getPublicUrl|getSession\s*\(|\.env\.local|dangerouslySetInnerHTML|\binnerHTML\b|\beval\s*\(|:\s*any\b|\bas\s+any\b";
Get-ChildItem -Path src -Recurse -File | Where-Object { $_.Name -notmatch "\.test\." } | Select-String -Pattern $pattern
Get-ChildItem -Path src -Recurse -File | Where-Object { (Get-Content -LiteralPath $_.FullName -First 5 -ErrorAction SilentlyContinue) -match "'use client'" } | Select-String -Pattern "@supabase/|shared/supabase|supabase\.auth|createClient"
git status --short -- supabase/ next.config.ts package.json '.env*' src/features/calificaciones/schemas/calificaciones.schema.ts
```
Resultados observados (exit code `0`):
- **Patrones prohibidos en código de producción `src/` (excluyendo `*.test.*`):** `0` coincidencias (`SERVICE_ROLE_KEY`, `sb_secret_`, `getPublicUrl`, `getSession()`, `.env.local`, `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `: any`, `as any`).
- **Imports Supabase en componentes `'use client'`:** `0` coincidencias de `@supabase/`, `supabase.auth` o `createClient`. Las únicas 2 coincidencias de `shared/supabase` son `src/app/(dashboard)/LogoutButton.tsx:5` y `src/app/(dashboard)/OfflineQueueBridge.tsx:4`, ambas importando exclusivamente la cola local `offlineQueue` (sin cliente Supabase). Ningún componente modificado en S6.1 importa `shared/supabase`.
- **Archivos protegidos:** `0` cambios en `supabase/`, `next.config.ts`, `package.json`, `.env*` y `src/features/calificaciones/schemas/calificaciones.schema.ts`.

## Verificación puntual post-ajuste UI en `/auditoria`
- **Archivos revisados:** `src/features/auditoria/components/AuditoriaView.tsx`, `src/app/(dashboard)/auditoria/actions.ts`, `git diff -- src/features/auditoria/components/AuditoriaView.tsx` y `git status --short`.
- **Resultado del ajuste en `AuditoriaView.tsx`:** El diff mantiene únicamente el selector `<select id="tipo-csv">` (incluyendo `CSV Calificaciones`) y `handleDescargarCsv`, retirando el botón duplicado `CSV Calificaciones`; sin cambios en lógica de seguridad, consultas ni exportación CSV (`generarCsvCalificaciones` / `generarCsvConsolidado`).
- **Aislamiento `'use client'`:** `0` coincidencias de `@supabase/`, `supabase.auth` o `createClient` en componentes `'use client'` (solo `LogoutButton.tsx` y `OfflineQueueBridge.tsx` importan `offlineQueue` desde `@/shared/supabase/offlineQueue`).
- **Tokens modo claro exclusivo:** `0` coincidencias de `dark:`, `--color-dark-` ni `@custom-variant dark` en `src/` (excluyendo `*.test.*`).
- **Saneamiento de errores en `src/app/(dashboard)/auditoria/actions.ts`:** Confirmado `toSafeUserMessage` en `catch` (`líneas 230-238`), junto con `FiltroAuditoriaSchema.safeParse` y `supabase.auth.getUser()`.
- **Integridad de backend/tests/config:** `0` cambios en `supabase/`, `next.config.ts`, `package.json`, `.env*` ni en tests existentes (`*.test.*` modificados: `0`; solo figuran como `??` los tests nuevos de S6.1 `auditoria-calificaciones.test.ts` y `normalizarEntradaNota.test.ts`). Los archivos `auditoria.repository.ts`, `auditoria.schema.ts`, `auditoria.service.ts` y `csvExport.ts` corresponden únicamente a los cambios ya auditados en S6.1.
- **Veredicto post-ajuste:** ✅ Sin regresiones de seguridad (`ALTA: 0`, `MEDIA: 0`, `BAJA: 2` ya registradas).
