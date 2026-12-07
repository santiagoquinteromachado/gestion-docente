# REPORT — Agente 03: Security / RLS Auditor (Sprint S4)

## Metadatos
- Estado: ✅ Completado
- Sprint: S4

## Archivos auditados (solo lectura sobre `src/`, `supabase/`, `next.config.ts`, `package.json`)
| Ruta | Alcance S4 | Notas |
|---|---|---|
| `supabase/schema.sql` | Intacto | 6 tablas con RLS `auth.uid() = docente_id` verificadas sin cambios. |
| `supabase/storage_policies.sql` | Intacto | Buckets privados `'guias'` y `'evidencias'` y políticas idempotentes por `(storage.foldername(name))[1] = auth.uid()::text` sin cambios. |
| `src/features/auditoria/schemas/auditoria.schema.ts` | Auditado | `FiltroAuditoriaSchema` (validación `fechaInicio <= fechaFin`, UUIDs opcionales, `busqueda` máx 120, `incluirAnuladas` booleano) y `TipoExportacionCsvSchema`. |
| `src/features/auditoria/repositories/auditoria.repository.ts` | Auditado | Todas las consultas (`listarCatalogosFiltro`, `listarAsistenciasEnRango`, `listarObservacionesEnRango`, `listarPlaneacionesEnRango`) filtran por `.eq('docente_id', docenteId)`. |
| `src/features/auditoria/services/auditoria.service.ts` | Auditado | `requireDocenteId(supabase)`, `parseOrThrow` y verificación de propiedad de `grupoId`, `asignacionId`, relación `carga.grupo_id === filtros.grupoId` y `estudianteId`. |
| `src/features/auditoria/services/csvExport.ts` | Auditado | Exportación CSV con BOM UTF-8 (`\uFEFF`), neutralización anti Formula Injection y escape RFC 4180 (`""`, comas, CRLF/LF). |
| `src/features/auditoria/components/AuditoriaView.tsx` | Auditado | Componente `'use client'` sin imports de Supabase; guarda `typeof window === 'undefined'` en descarga CSV e impresión; enlaces `rel="noopener noreferrer"`. |
| `src/app/(dashboard)/auditoria/actions.ts` | Auditado | `FiltroAuditoriaSchema.safeParse`, `supabase.auth.getUser()` y saneamiento de errores con `toSafeUserMessage`. |
| `src/app/(dashboard)/auditoria/page.tsx` | Auditado | Server Component protegido con `supabase.auth.getUser()` y `redirect('/login')`. |
| `src/features/planeacion/schemas/planeacion.schema.ts` | Auditado | `RecursoStorageGuiaSchema` (`bucket: 'guias'`, MIME allowlist, tamaño entero `> 0 && <= 5 MB`, bloqueo de `..`/`\`/`/` inicial y regex estricta de ruta). |
| `src/features/planeacion/services/guiasStorage.ts` | Re-auditado (cierre) | `SIGNED_URL_TTL_SEGUNDOS = 300`, `sanitizarNombreArchivoGuia`, `validarArchivoGuia`, `validarFirmaBinariaGuia` (*magic bytes* `%PDF-`, JPEG `\xFF\xD8\xFF`, PNG `\x89PNG\r\n\x1a\n`, WEBP `RIFF....WEBP`), `construirRutaGuiaStorage`, `perteneceRutaGuiaADocente`, `validarPropiedadRutaGuia`. |
| `src/features/planeacion/repositories/planeacion.repository.ts` | Auditado | Todas las consultas y mutaciones (`listarPorDocente`, `findById`, `update`, `setEjecutada`, `remove`) filtran por `.eq('docente_id', docenteId)`. |
| `src/features/planeacion/services/planeacion.service.ts` | Re-auditado (cierre) | `requireDocenteId`, bloqueo explícito de `RecursoStorageGuia` en `crearPlaneacion` (`FORBIDDEN`), bloqueo de rutas ajenas en `actualizarPlaneacion`, filtro `perteneceRutaGuiaADocente(..., docenteId, datos.id)` en `eliminarPlaneacion`, `validarFirmaBinariaGuia` en `subirGuiaPlaneacion`, y `createSignedUrl(..., 300)` sin `getPublicUrl`. |
| `src/app/api/planeacion/guias/route.ts` | Auditado | `POST /api/planeacion/guias` valida `supabase.auth.getUser()`, `FormData`, tamaño `> 0 && <= 5 MB`, y sanea errores con `DomainError` + `toSafeUserMessage`. |
| `src/app/(dashboard)/planeacion/actions.ts` | Auditado | Todas las 6 Server Actions usan `safeParse`, `getClienteAutenticado()` (`supabase.auth.getUser()`) y `toSafeUserMessage`. |
| `src/app/(dashboard)/planeacion/PlaneacionBridge.tsx` | Auditado | `'use client'` sin imports de Supabase; valida `content-type` JSON y redirección en `fetch('/api/planeacion/guias')`. |
| `src/features/planeacion/components/TarjetaPlaneacion.tsx` | Auditado | `'use client'` sin imports de Supabase; valida MIME/tamaño antes de subir y usa `rel="noopener noreferrer"` en enlaces. |
| `src/features/planeacion/components/FormularioPlaneacionModal.tsx` | Auditado | `'use client'` sin imports de Supabase; preserva `adjuntosStorage` solo en lectura durante edición sin permitir adjuntar rutas arbitrarias en creación. |

## Hallazgos por severidad

| Severidad (ALTA/MEDIA/BAJA) | Archivo:Línea | Hallazgo | Corrección requerida |
|---|---|---|---|
| — | — | Ningún hallazgo abierto de severidad ALTA, MEDIA o BAJA en Sprint S4 tras la verificación de remediación. | Ninguna requerida. |

**Resumen de conteo actual:**
- **ALTA:** `0`
- **MEDIA:** `0`
- **BAJA:** `0`

### Historial de hallazgos cerrados en S4
1. **[CERRADO — MEDIA]** Inyección de `RecursoStorageGuia` en `crearPlaneacion` y alcance de `eliminarPlaneacion` (`src/features/planeacion/services/planeacion.service.ts:216-223, 300-305`):
   - **Verificación de cierre:** Confirmado en `planeacion.service.ts:216-223` que `crearPlaneacion` rechaza con `throw new DomainError('Las guías privadas solo pueden adjuntarse después de crear la planeación.', 'FORBIDDEN')` cualquier recurso que cumpla `esRecursoStorageGuia(recurso)`. Confirmado además en `planeacion.service.ts:302-304` que `eliminarPlaneacion` filtra con `perteneceRutaGuiaADocente(recurso.path, docenteId, datos.id)` restringiendo la eliminación en Storage estrictamente a objetos de la planeación eliminada.
2. **[CERRADO — BAJA]** Validación de firma binaria (*magic bytes*) en subida de guías (`src/features/planeacion/services/guiasStorage.ts:134-187` y `src/features/planeacion/services/planeacion.service.ts:353`):
   - **Verificación de cierre:** Confirmado en `guiasStorage.ts:153-187` la implementación de `validarFirmaBinariaGuia(bytes, mimeType)` que verifica encabezados reales (`%PDF-`, JPEG `\xFF\xD8\xFF`, PNG `\x89PNG\r\n\x1a\n`, WEBP `RIFF` en offset `0` + `WEBP` en offset `8`), invocada en `planeacion.service.ts:353` dentro de `subirGuiaPlaneacion` antes de ejecutar `supabase.storage.from(BUCKET_GUIAS).upload(...)`.

## Checklist completo de verificaciones S4

### 1. Defensa en profundidad y aislamiento multi-tenant
- [x] `requireDocenteId` (`supabase.auth.getUser()`) verificado en `auditoria.service.ts` (`obtenerCatalogosAuditoria`, `consultarReporteAuditoria`) y `planeacion.service.ts` (`listarPlaneaciones`, `crearPlaneacion`, `actualizarPlaneacion`, `cambiarEjecucionPlaneacion`, `eliminarPlaneacion`, `subirGuiaPlaneacion`, `obtenerUrlFirmadaGuia`, `eliminarGuiaPlaneacion`).
- [x] `supabase.auth.getUser()` verificado en todas las Server Actions y Server Components nuevos/modificados (`auditoria/actions.ts`, `auditoria/page.tsx`, `planeacion/actions.ts`, `planeacion/page.tsx`) y en el Route Handler `POST /api/planeacion/guias` (`src/app/api/planeacion/guias/route.ts:31-44`).
- [x] `.eq('docente_id', docenteId)` verificado en **todas** las consultas de `auditoria.repository.ts` (`grupos`, `carga_academica`, `estudiantes`, `asistencias`, `observaciones`, `planeaciones`) y `planeacion.repository.ts` (`listarPorDocente`, `findById`, `update`, `setEjecutada`, `remove`; `create` recibe `docente_id` resuelto en el servicio).
- [x] Validación de propiedad de `grupoId`, `asignacionId`, `estudianteId` (y consistencia `carga.grupo_id === filtros.grupoId`) confirmada en `auditoria.service.ts:260-301`; validación de propiedad de `asignacion_id` y `planeacionId` confirmada en `planeacion.service.ts:170-193`.

### 2. Seguridad del bucket privado `'guias'` (Supabase Storage)
- [x] `0` usos de `getPublicUrl` en todo `src/`.
- [x] Uso exclusivo de `createSignedUrl(datos.path, SIGNED_URL_TTL_SEGUNDOS)` con `SIGNED_URL_TTL_SEGUNDOS = 300` (`guiasStorage.ts:9`, `planeacion.service.ts:445-447`).
- [x] Validación previa en `obtenerUrlFirmadaGuia` y `eliminarGuiaPlaneacion` de propiedad de ruta `${docenteId}/planeaciones/${planeacionId}/...` (`validarPropiedadRutaGuia(datos.path, docenteId, datos.planeacionId)`), propiedad de la planeación en BD (`assertPlaneacionDelDocente`) y presencia real de `datos.path` dentro de `planeacion.recursos_urls`.
- [x] Validación estricta de MIME (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`), firma binaria (*magic bytes*) en `validarFirmaBinariaGuia` y tamaño `> 0 && <= 5 MB` (`MAX_TAMANO_GUIA_BYTES = 5 * 1024 * 1024`) tanto en `route.ts` como en `validarArchivoGuia` y verificación de bytes reales (`payloadBytes.byteLength === archivoValidado.tamanoBytes`) en `planeacion.service.ts:342-353`.
- [x] Bloqueo de path traversal (`..`, `\`, `/`, espacios en blanco, segmentos vacíos, archivos ocultos que inicien con `.`) en `perteneceRutaGuiaADocente` (`guiasStorage.ts:225-280`) y `RecursoStorageGuiaSchema` (`planeacion.schema.ts:42-57`).
- [x] Bloqueo total de inyección de rutas de Storage tanto en `crearPlaneacion` (`planeacion.service.ts:216-223`) como en `actualizarPlaneacion` (`planeacion.service.ts:253-269`), y alcance por `planeacionId` en `eliminarPlaneacion` (`planeacion.service.ts:302-304`).
- [x] Confirmado que `src/features/observador/` (`observaciones`) y el bucket `'evidencias'` NO fueron tocados en S4.

### 3. Anti CSV/Formula Injection y escape RFC 4180
- [x] BOM UTF-8 (`UTF8_BOM = '\uFEFF'`) antepuesto en `generarCsvSeguro` (`csvExport.ts:10, 127`).
- [x] Neutralización de fórmulas (`FORMULA_INJECTION_REGEX = /^(?:[=+\-@\t\r]|\s+[=+\-@])/`) anteponiendo `'` en `neutralizarInyeccionFormulaCsv` (`csvExport.ts:12, 96-102`), cubriendo `=`, `+`, `-`, `@`, `\t`, `\r` y espacios iniciales antes de `=`, `+`, `-`, `@`.
- [x] Escape RFC 4180 en `escaparCeldaCsv` (`csvExport.ts:13, 107-116`): envuelve entre comillas dobles si contiene `,`, `"`, `\r` o `\n`, duplica comillas internas (`""`), y une filas con `\r\n`.

### 4. Saneamiento de errores
- [x] Uso sistemático de `DomainError` + `toSafeUserMessage` en `src/app/api/planeacion/guias/route.ts`, `src/app/(dashboard)/planeacion/actions.ts` y `src/app/(dashboard)/auditoria/actions.ts` sin exponer trazas ni mensajes SQL crudos.

### 5. Reglas generales, estéticas e integridad de archivos
- [x] Barrido PowerShell en `src/` (re-ejecutado tras la remediación) con `0` coincidencias de `getPublicUrl`, `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()`, `toISOString().slice(0, 10)`, `dark:`, `--color-dark-`, `@custom-variant dark`, `.env.local`, `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `: any` ni `as any`.
- [x] `0` imports de `@supabase/` o `shared/supabase` en componentes `'use client'` de `auditoria` y `planeacion` (y en todo `src/features/*/components` y `src/shared/ui`).
- [x] Confirmado vía `git status --short` que `supabase/schema.sql`, `supabase/storage_policies.sql`, `next.config.ts`, `package.json` y `src/features/observador/` permanecen intactos.

## Salida exacta de los barridos ejecutados

### 1. Re-barrido tras remediación (patrones prohibidos, patrones peligrosos e integridad de archivos protegidos)
Comando:
```powershell
$files = Get-ChildItem -Path src -Recurse -File; Write-Output "=== PROHIBITED PATTERNS IN SRC ==="; $files | Select-String -Pattern "getPublicUrl|GEMINI_API_KEY|SERVICE_ROLE_KEY|sb_secret_|getSession\s*\(|toISOString\(\)\.slice\(0,\s*10\)|(?<![A-Za-z0-9_-])dark:|--color-dark-|@custom-variant\s+dark|\.env\.local" | Format-Table Path, LineNumber, Line -AutoSize; Write-Output "=== DANGEROUS PATTERNS ==="; $files | Select-String -Pattern "dangerouslySetInnerHTML|innerHTML|\beval\s*\(|:\s*any\b|\bas\s+any\b" | Format-Table Path, LineNumber, Line -AutoSize; Write-Output "=== CHECK UNTOUCHED FILES ==="; git status --short -- supabase/schema.sql supabase/storage_policies.sql next.config.ts package.json src/features/observador/
```
Salida exacta (exit code `0`):
```text
=== PROHIBITED PATTERNS IN SRC ===
=== DANGEROUS PATTERNS ===
=== CHECK UNTOUCHED FILES ===
```

### 2. Aislamiento UI, uso de `createSignedUrl`, `auth.getUser()` y `toSafeUserMessage`
Comando:
```powershell
Write-Output "=== SUPABASE IMPORTS IN AUDITORIA/PLANEACION COMPONENTS & BRIDGES ==="; Get-ChildItem -Path src\features\auditoria\components, src\features\planeacion\components, src\app\`(dashboard`)\auditoria, src\app\`(dashboard`)\planeacion -Recurse -File | Where-Object { (Get-Content $_.FullName -First 5) -match "'use client'" } | Select-String -Pattern "@supabase/|shared/supabase" | Format-Table Path, LineNumber, Line -AutoSize; Write-Output "=== CREATE SIGNED URL ==="; Get-ChildItem -Path src -Recurse -File | Select-String -Pattern "createSignedUrl" | Format-Table Path, LineNumber, Line -AutoSize
```
Salida verificada: `0` coincidencias de imports Supabase en componentes `'use client'`; única llamada a `createSignedUrl` en `src/features/planeacion/services/planeacion.service.ts:447` (con `SIGNED_URL_TTL_SEGUNDOS = 300`).

## Próximo paso
- Proceder con Fase 4 (`04-testing`) cubriendo pruebas unitarias y de seguridad para `guiasStorage` (incluyendo `validarFirmaBinariaGuia`), `planeacion.service` (`crearPlaneacion` bloqueando `RecursoStorageGuia`, `eliminarPlaneacion` con `planeacionId`, `subirGuiaPlaneacion`, `obtenerUrlFirmadaGuia`), `/api/planeacion/guias`, `csvExport` y `auditoria.service`.
