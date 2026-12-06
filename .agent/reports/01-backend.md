# REPORT — Agente 01: Backend / Supabase (Sprint S3)

## Metadatos
- Estado: ✅ Completado
- Sprint: S3

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/shared/errors/DomainError.ts` | creado | Exporta `DomainErrorCode`, `DomainError` (código por defecto `'DOMAIN_RULE'`), `isDomainError` y `toSafeUserMessage` (mapea `23505` a mensaje seguro y oculta errores técnicos). |
| `src/shared/utils/serviceHelpers.ts` | modificado | `parseOrThrow` lanza `DomainError(..., 'VALIDATION_ERROR')` y `requireDocenteId` lanza `DomainError(..., 'UNAUTHORIZED')`. |
| `src/features/carga-academica/services/carga-academica.service.ts` | modificado | Reemplaza `Error` de negocio/pertenencia por `DomainError` preservando mensajes exactos en español. |
| `src/features/asistencia/services/asistencia.service.ts` | modificado | Reemplaza `Error` de negocio/pertenencia por `DomainError` preservando mensajes exactos en español. |
| `src/shared/supabase/offlineQueue.ts` | modificado | Endurecimiento fail-closed en `flush()` (exige `auth.getUser` y `user.id` no vacío; de lo contrario aborta sin mutar y retorna `{ ok: 0, failed: snapshot.length }`) y en `runTableMutation` (`docenteId: string` obligatorio, inyección en `upsert`/`insert`, limpieza de `id`/`docente_id` y `.eq('id', id).eq('docente_id', docenteId)` incondicional en `update`). |
| `src/features/observador/schemas/observacion.schema.ts` | modificado | Agrega `RevisarObservacionPcSchema`, `FiltroBandejaObservacionesSchema` y tipos `RevisarObservacionPcInput`, `RevisarObservacionPcFormInput` y `FiltroBandejaObservacionesInput`. |
| `src/features/observador/repositories/observador.repository.ts` | modificado | Exporta `ObservacionBandejaRow` y agrega `listarBandejaDocente`, `contarPendientesRevision` y `actualizarRevisionPc` con `.eq('docente_id', docenteId)` y `.eq('anulada', false)`. |
| `src/features/observador/services/observador.service.ts` | modificado | Adopta `DomainError`, exporta función pura `filtrarObservacionesBandeja` y agrega `obtenerBandejaObservaciones` y `revisarObservacionEnPc` en `createObservadorService`. |
| `src/features/planeacion/schemas/planeacion.schema.ts` | creado | Exporta `RecursoPlaneacionSchema` (URLs `http`/`https`), `CrearPlaneacionSchema`, `ActualizarPlaneacionSchema`, `CambiarEjecucionPlaneacionSchema`, `EliminarPlaneacionSchema`, tipos inferidos y `normalizarRecursosUrls`. |
| `src/features/planeacion/repositories/planeacion.repository.ts` | creado | Exporta `PlaneacionRow`, `PlaneacionInsert`, `PlaneacionUpdate`, `PlaneacionConCarga` y `createPlaneacionRepository` con `.eq('docente_id', docenteId)` en todas las lecturas/mutaciones (`listarPorDocente`, `findById`, `create`, `update`, `setEjecutada`, `remove`). |
| `src/features/planeacion/services/planeacion.service.ts` | creado | Exporta `filtrarPlaneaciones`, `encolarEjecucionPlaneacionOffline` (SSR-safe) y `createPlaneacionService` (`listarPlaneaciones`, `crearPlaneacion`, `actualizarPlaneacion`, `cambiarEjecucionPlaneacion`, `eliminarPlaneacion`) con verificación de pertenencia y `DomainError`. |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin salida de errores. |
| `npm run lint` | ✅ | `> gestion-docente@0.1.0 lint` / `> eslint`, exit code `0`. |
| `Get-ChildItem -Path src -Recurse -File -Include *.ts,*.tsx \| Select-String -Pattern 'GEMINI_API_KEY\|SERVICE_ROLE_KEY\|sb_secret_\|getSession\(\)\|toISOString\(\)\.slice\|\bany\b'` | ✅ | Exit code `0`, salida `0_MATCHES`. |

## Checks del Gate
- [x] `DomainError`, `isDomainError` y `toSafeUserMessage` implementados y adoptados en `serviceHelpers.ts`, `carga-academica.service.ts`, `asistencia.service.ts`, `observador.service.ts` y `planeacion.service.ts` conservando mensajes S2.
- [x] `offlineQueue.ts` endurecido con comportamiento fail-closed en `flush()` y `runTableMutation` sin tocar `offlineQueue.test.ts`.
- [x] Slice `observador` completado con bandeja de revisión PC y filtrado puro en memoria.
- [x] Slice `planeacion` creado (`schemas`, `repositories`, `services`) sin `GEMINI_API_KEY` y con defensa en profundidad `.eq('docente_id', docenteId)`.
- [x] Cero `any`, sin acceso a `.env*`, sin `SERVICE_ROLE_KEY`, sin `getSession()`, sin `toISOString().slice`, sin cambios en zonas prohibidas ni en `git`.
- [x] `npx tsc --noEmit`, `npm run lint` y `Select-String` ejecutados tras la última edición de código con 0 errores.

## Blockers / Hallazgos
- Ninguno. Nota esperada: `offlineQueue.test.ts` (mocks S1) queda pendiente de actualización por el Agente 04 en Fase 4 según alcance del Sprint S3.

## Próximo paso
- Lanzar Agente 02 (`02-frontend`) para implementar la UI/UX de Bandeja de Observaciones en PC y Planeación (S3) consumiendo los nuevos esquemas, servicios y `toSafeUserMessage`.
