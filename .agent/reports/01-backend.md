# REPORT — Agente 01: Backend / Supabase (Sprint S2)

## Metadatos
- Estado: ✅ Completado
- Sprint: S2

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/shared/utils/fechaAula.ts` | creado | Exporta `AULA_TIMEZONE = 'America/Bogota'`, `obtenerFechaAulaHoy`, `esFechaAulaValida` (validación de calendario real) y `formatearFechaAulaLegible` (con hora neutra `T12:00:00Z`). |
| `src/shared/utils/serviceHelpers.ts` | creado | Exporta `FechaAulaSchema`, `formatZodIssues`, `parseOrThrow` y `requireDocenteId` (vía `supabase.auth.getUser()`). |
| `src/features/carga-academica/repositories/grupos.repository.ts` | modificado | `findById(id, docenteId)` encadena `.eq('id', id).eq('docente_id', docenteId)`. |
| `src/features/carga-academica/repositories/carga.repository.ts` | modificado | `findById(id, docenteId)`, `findByIdWithGrupo(id, docenteId)` (join `grupos(id, nombre, anio_lectivo)`) y `setActiva(id, docenteId, activa)` encadenan `.eq('id', id).eq('docente_id', docenteId)`. |
| `src/features/carga-academica/repositories/estudiantes.repository.ts` | modificado | `listByGrupo(grupoId, docenteId, options?)` y `countByGrupoIds(grupoIds, docenteId)` encadenan `.eq('docente_id', docenteId)`. |
| `src/features/carga-academica/services/carga-academica.service.ts` | modificado | Actualizado para pasar `docenteId` en todas las llamadas a repositorios y reutilizar `parseOrThrow` y `requireDocenteId` desde `src/shared/utils/serviceHelpers.ts`. |
| `src/shared/supabase/offlineQueue.ts` | modificado | En `flush()`, si el cliente expone `auth.getUser`, valida la sesión una vez al inicio (si hay error o `!user` aborta sin mutar y retorna `{ ok: 0, failed: snapshot.length }`), inyecta `docente_id` en `upsert`/`insert`, limpia `docente_id` del body en `update` (añadiendo `updated_at` si falta en `asistencias`) y encadena `.eq('docente_id', user.id)` si el builder lo soporta. Mantiene retrocompatibilidad con mocks S1 sin `auth.getUser`. |
| `src/features/asistencia/schemas/asistencia.schema.ts` | creado | Exporta `EstadoAsistenciaSchema`, `FechaAulaSchema`, `RegistroAsistenciaSchema`, `RegistroAsistenciaItemSchema` y `GuardarPaseListaSchema` (sin `estudiante_id` duplicados vía `.superRefine`). |
| `src/features/asistencia/repositories/asistencia.repository.ts` | creado | `createAsistenciaRepository` con `listarPorAsignacionYFecha`, `upsertExcepcion`, `upsertExcepcionesLote`, `eliminarExcepcion` y `eliminarExcepcionesLote`, todas encadenando `.eq('docente_id', docenteId)` cuando aplica lectura/borrado. |
| `src/features/asistencia/services/asistencia.service.ts` | creado | Funciones puras `construirListaAsistenciaAula`, `particionarRegistrosAsistencia` y `encolarAsistenciaOffline`; servicio servidor `createAsistenciaService` con `obtenerContextoSalon`, `registrarAsistenciaEstudiante` y `guardarPaseListaPorExcepcion` (asistencia por excepción y validación de pertenencia). |
| `src/features/observador/schemas/observacion.schema.ts` | creado | Exporta `CategoriaObservacionSchema`, `ObservacionSchema` y `AnularObservacionSchema`. |
| `src/features/observador/repositories/observador.repository.ts` | creado | `createObservadorRepository` con `listarPorAsignacionYFecha` (`anulada = false`), `findById`, `crearRapida` y `anular` (soft delete `anulada = true`, sin `DELETE` físico), encadenando `.eq('docente_id', docenteId)`. |
| `src/features/observador/services/observador.service.ts` | creado | `createObservadorService` (`listarObservacionesDelDia`, `crearObservacionRapida`, `anularObservacion`) y helpers offline `encolarObservacionRapidaOffline` (con UUID optimista vía `crypto.randomUUID()`) y `encolarAnulacionObservacionOffline`. |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | `TSC_EXIT=0` tras todas las ediciones. |
| `npm run lint` | ✅ | `> eslint`, `LINT_EXIT=0` sin errores. |
| `npx vitest run` | ✅ | `4 passed (4)` archivos de prueba, `65 passed (65)` pruebas S1 ejecutadas sin fallos. |
| `Get-ChildItem -Path src -Recurse -File \| Select-String -Pattern "SERVICE_ROLE\|sb_secret_\|getSession\("\|:\s*any\b\|\bas\s+any\b\|toISOString\(\)\.slice"` | ✅ | Exit code `0`, sin coincidencias encontradas en `src/`. |

## Checks del Gate
- [x] `src/shared/utils/fechaAula.ts` calcula fechas operativas en `America/Bogota` con `Intl.DateTimeFormat`, valida fechas calendario reales y evita `toISOString().slice(0, 10)`.
- [x] Defensa en profundidad aplicada con `.eq('docente_id', docenteId)` en repositorios de `carga-academica`, `asistencia` y `observador`.
- [x] `src/shared/supabase/offlineQueue.ts` actualizado de forma retrocompatible para S1 y seguro en sesión para S2.
- [x] Slices `src/features/asistencia/` y `src/features/observador/` implementados con `safeParse()`, `getUser()`, verificación de pertenencia y soporte offline SSR-safe.
- [x] Cero `any`, sin acceso a `.env*`, sin `SERVICE_ROLE_KEY`, sin `getSession()`, sin modificaciones a zonas prohibidas ni comandos destructivos de Git.
- [x] `npx tsc --noEmit`, `npm run lint` y `npx vitest run` (65/65) en verde tras la última edición.

## Blockers / Hallazgos
- Ninguno.

## Próximo paso
- Lanzar Agente 02 (`02-frontend`) para implementar la UI/UX de Aula en `asistencia` y `observador` (S2) consumiendo los esquemas, servicios, utilidades de fecha y helpers offline creados.
