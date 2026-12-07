# REPORT — Agente 01: Backend / Supabase (Sprint S4)

## Metadatos
- Estado: ✅ Fase 1 Backend completada (con acople TypeScript esperado en UI/Actions S3 de planeación pendiente de Fase 2 Frontend)
- Sprint: S4

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/features/planeacion/schemas/planeacion.schema.ts` | modificado | Mantiene `RecursoPlaneacionSchema` intacto (retrocompatibilidad S3). Exporta `BUCKET_GUIAS`, `MAX_TAMANO_GUIA_BYTES`, `MIME_TYPES_GUIA_PERMITIDOS`, `MimeTypeGuiaPermitido`, `RecursoUrlStringSchema`, `RecursoStorageGuiaSchema`, `RecursoPlaneacionEntradaSchema`, `ObtenerUrlFirmadaGuiaSchema`, `EliminarGuiaPlaneacionSchema`, tipos (`RecursoEnlacePlaneacion`, `RecursoStorageGuia`, `RecursoPlaneacionMixto`, etc.), type guards (`esRecursoStorageGuia`, `esRecursoEnlaceObjeto`, `esRecursoUrlString`), actualiza `CrearPlaneacionSchema` / `ActualizarPlaneacionSchema` y `normalizarRecursosUrls(raw: Json): RecursoPlaneacionMixto[]`. |
| `src/features/planeacion/services/guiasStorage.ts` | creado | Exporta `SIGNED_URL_TTL_SEGUNDOS` (`300`), `EXTENSION_POR_MIME`, `sanitizarNombreArchivoGuia`, `validarArchivoGuia`, `construirRutaGuiaStorage`, `perteneceRutaGuiaADocente` y `validarPropiedadRutaGuia` usando `DomainError` y alineación con `supabase/storage_policies.sql` (`<docente_id>/planeaciones/<planeacion_id>/<sufijo>-<archivo>`). |
| `src/features/planeacion/services/planeacion.service.ts` | modificado | Endurece `crearPlaneacion` y `actualizarPlaneacion` validando pertenencia de `RecursoStorageGuia`; actualiza `eliminarPlaneacion` para borrar objetos de `guias` en Storage solo cuando `storagePaths.length > 0`; agrega `subirGuiaPlaneacion` (con rollback best-effort en Storage si falla la actualización en BD), `obtenerUrlFirmadaGuia` (`createSignedUrl` con TTL 300s, sin `getPublicUrl`) y `eliminarGuiaPlaneacion`. |
| `src/features/auditoria/schemas/auditoria.schema.ts` | creado | Exporta `FiltroAuditoriaSchema` (validando rango `fechaInicio <= fechaFin` con `FechaAulaSchema`), `TipoExportacionCsvSchema`, tipos inferidos y `obtenerRangoAuditoriaPorDefecto` (`America/Bogota`). |
| `src/features/auditoria/repositories/auditoria.repository.ts` | creado | Exporta `createAuditoriaRepository` y tipos de catálogos y filas JOIN (`CatalogosAuditoria`, `AsistenciaAuditoriaRow`, `ObservacionAuditoriaRow`, `PlaneacionAuditoriaRow`) encadenando `.eq('docente_id', docenteId)` en todas las consultas (`listarCatalogosFiltro`, `listarAsistenciasEnRango`, `listarObservacionesEnRango`, `listarPlaneacionesEnRango`). |
| `src/features/auditoria/services/csvExport.ts` | creado | Exporta `UTF8_BOM`, `neutralizarInyeccionFormulaCsv`, `escaparCeldaCsv`, `generarCsvSeguro`, `generarCsvAsistencias`, `generarCsvObservaciones`, `generarCsvPlaneaciones`, `generarCsvConsolidado` y `construirNombreArchivoCsv`. |
| `src/features/auditoria/services/auditoria.service.ts` | creado | Exporta `calcularMetricasAuditoria`, `filtrarRegistrosAuditoriaPorTexto` y `createAuditoriaService` (`obtenerCatalogosAuditoria`, `consultarReporteAuditoria` con verificación de propiedad de catálogos, normalización de recursos y métricas consolidadas). |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `Get-ChildItem -Path src -Recurse -File -Include *.ts,*.tsx \| Select-String -Pattern 'getPublicUrl\|GEMINI_API_KEY\|SERVICE_ROLE_KEY\|sb_secret_\|getSession\(\)\|toISOString\(\)\.slice\(0,\s*10\)'` | ✅ | Exit code `0`, `0` coincidencias. |
| `Get-ChildItem -Path src/features/planeacion/schemas,src/features/planeacion/services,src/features/auditoria -Recurse -File -Include *.ts \| Select-String -Pattern '\bany\b'` | ✅ | Exit code `0`, `0` coincidencias. |
| `npx tsc --noEmit` | ⚠️ | Exit code `1`. `0` errores en archivos Backend S4; 5 errores TS esperados en archivos S3 de UI/Actions fuera de territorio (`src/app/(dashboard)/planeacion/actions.ts` líneas 68 y 120, `src/app/(dashboard)/planeacion/page.tsx` línea 52, y `src/features/planeacion/components/FormularioPlaneacionModal.tsx` líneas 167 y 171) porque aún tipan `recursos_urls` como `RecursoPlaneacionItem[]` (`{ titulo, url }[]`) en lugar de `RecursoPlaneacionMixto[]` hasta que Fase 2 (Frontend) los actualice. |
| `npm run lint` | ✅ | `> gestion-docente@0.1.0 lint` / `> eslint`, exit code `0`. |
| `npx vitest run` | ✅ | Exit code `0`. `13 passed (13)` archivos, `151 passed (151)` tests S1–S3 sin editar ningún test. |

## Checks del Gate
- [x] `planeacion.schema.ts` conserva `RecursoPlaneacionSchema` intacto y soporta los 3 formatos en `RecursoPlaneacionEntradaSchema` y `normalizarRecursosUrls`.
- [x] Bucket privado `guias` en `guiasStorage.ts` y `planeacion.service.ts` usa exclusivamente rutas `<docente_id>/planeaciones/<planeacion_id>/...` y `createSignedUrl(..., 300)` (sin `getPublicUrl`).
- [x] `eliminarPlaneacion` no invoca `supabase.storage` cuando no hay recursos `storage`.
- [x] Nuevo slice `src/features/auditoria/` implementado (`schemas`, `repositories`, `services`, `csvExport.ts`) con `.eq('docente_id', docenteId)` y `requireDocenteId` en todas las operaciones.
- [x] Sin `any`, sin `getPublicUrl`, sin `GEMINI_API_KEY`, sin `SERVICE_ROLE_KEY`, sin `sb_secret_`, sin `getSession()`, sin `toISOString().slice(0, 10)`, sin tocar archivos prohibidos ni ejecutar comandos de `git`.

## Blockers / Hallazgos
- Acoplamiento temporal esperado en `npx tsc --noEmit`: `src/app/(dashboard)/planeacion/actions.ts`, `src/app/(dashboard)/planeacion/page.tsx` y `src/features/planeacion/components/FormularioPlaneacionModal.tsx` (territorio Frontend S3) consumen `normalizarRecursosUrls` y `CrearPlaneacionSchema` / `ActualizarPlaneacionSchema` esperando `RecursoPlaneacionItem[]` (`{ titulo, url }[]`). Al pasar `normalizarRecursosUrls` y `CrearPlaneacionSchema.recursos_urls` a `RecursoPlaneacionMixto[]`, esos 3 archivos arrojan 5 errores TS2322/TS2345 hasta que el Agente 02 (Frontend) los actualice en Fase 2.

## Próximo paso
- Lanzar Fase 2 (Frontend) para actualizar UI/Actions de `planeacion` (`RecursoPlaneacionMixto[]` + guías privadas en Storage) y construir la vista de `auditoria` con exportación CSV segura.
