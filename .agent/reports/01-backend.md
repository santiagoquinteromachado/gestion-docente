# REPORT — Agente 01: Backend / Supabase (Sprint S6)

## Metadatos
- Estado: ✅ Fase 1 Backend S6 completada (`0` errores TypeScript, `0` errores ESLint, `198/198` tests previos intactos en verde)
- Sprint: S6

## Archivos creados / modificados
| Ruta | Acción | Exportaciones / Cambios clave |
|---|---|---|
| `supabase/calificaciones_migration.sql` | creado | Migración SQL idempotente con `CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`, tablas `public.configuracion_academica`, `public.actividades_evaluativas`, `public.calificaciones`, índices `IF NOT EXISTS` (`idx_actividades_docente_asignacion_periodo`, `idx_calificaciones_docente_actividad`, `idx_calificaciones_docente_estudiante`), RLS habilitado con políticas `DROP POLICY IF EXISTS` + `CREATE POLICY ... FOR ALL TO authenticated` y `GRANT SELECT, INSERT, UPDATE, DELETE` a `authenticated`. |
| `src/shared/supabase/types.ts` | modificado | Añade las 3 tablas (`configuracion_academica`, `actividades_evaluativas`, `calificaciones`) y sus `Relationships` en `Database['public']['Tables']`, conservando intactas todas las tablas existentes. |
| `src/features/calificaciones/schemas/calificaciones.schema.ts` | creado | Exporta constantes (`CANTIDAD_PERIODOS_DEFAULT`, `NOTA_APROBATORIA_DEFAULT`, `NOTA_MINIMA`, `NOTA_MAXIMA`), esquemas (`CantidadPeriodosSchema`, `PeriodoNumeroSchema`, `NotaSchema`, `PorcentajeActividadSchema`, `ConfiguracionAcademicaSchema`, `CrearActividadSchema`, `ActualizarActividadSchema`, `EliminarActividadSchema`, `RegistrarCalificacionSchema`, `CalificacionLoteItemSchema`, `RegistrarCalificacionesLoteSchema`, `EliminarCalificacionSchema`, `ConsultarPlanillaPeriodoSchema`) y todos sus tipos inferidos. |
| `src/features/calificaciones/services/calculoNotas.ts` | creado | Exporta `EstadoDesempeno`, `ActividadPonderada`, `CalificacionParaCalculo`, `ValidacionTopePorcentaje`, `ResumenEstudiantePeriodo`, `ResumenMateriaPeriodo`, `redondearUnDecimal`, `redondearDosDecimales`, `calcularPorcentajeAcumulado`, `validarTopePorcentaje`, `calcularResumenEstudiantePeriodo`, `calcularResumenMateriaPeriodo` usando aritmética entera en centésimas/décimas para evitar errores de punto flotante. |
| `src/features/calificaciones/services/csvNotas.ts` | creado | Exporta `ActividadCsvNotas`, `EstudianteCsvNotas`, `GenerarCsvPlanillaNotasInput`, `generarCsvPlanillaNotas` y `construirNombreArchivoCsvNotas` reutilizando `generarCsvSeguro` (UTF-8 BOM, CRLF y neutralización anti CSV-Injection). |
| `src/features/calificaciones/repositories/calificaciones.repository.ts` | creado | Exporta tipos de fila/inserción/actualización y `createCalificacionesRepository(supabase)` con `.eq('docente_id', docenteId)` y conversión `Number(...)` en `NUMERIC`: `obtenerConfiguracionAcademica`, `upsertConfiguracionAcademica`, `listarActividadesPorAsignacionYPeriodo`, `listarActividadesPorDocente`, `findActividadById`, `crearActividad`, `actualizarActividad`, `eliminarActividad`, `listarCalificacionesPorActividades`, `upsertCalificacion`, `upsertCalificacionesLote`, `eliminarCalificacion`. |
| `src/features/calificaciones/services/calificaciones.service.ts` | creado | Exporta `ConfiguracionAcademicaResult`, `PlanillaPeriodoResult`, `ResumenDashboardAsignacion`, `esErrorTablaNoMigrada` y `createCalificacionesService(supabase)` con: `obtenerConfiguracionAcademica`, `guardarConfiguracionAcademica`, `obtenerPlanillaPeriodo`, `crearActividadEvaluativa`, `actualizarActividadEvaluativa`, `eliminarActividadEvaluativa`, `registrarCalificacion`, `registrarCalificacionesLote`, `eliminarCalificacion`, `obtenerResumenDashboardPorAsignacion`. |

## Verificaciones ejecutadas
| Comando | Resultado | Evidencia observada |
|---|---|---|
| `Get-ChildItem -Path src -Recurse -File -Include *.ts,*.tsx \| Select-String -Pattern 'SERVICE_ROLE_KEY\|sb_secret_\|getPublicUrl\|getSession\(\)\|toISOString\(\)\.slice\(0,\s*10\)\|:\s*any\b\|\bas\s+any\b'` | ✅ | Exit code `0`. `0` usos en código de producción; únicas 3 coincidencias corresponden al mock `getPublicUrlMock` en `src/features/planeacion/services/guiasStorage.test.ts` (líneas 520, 544, 561). |
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin errores ni advertencias. |
| `npm run lint` | ✅ | `> gestion-docente@0.1.0 lint` / `> eslint`, exit code `0` (`0 errors`; 4 warnings preexistentes en `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`). |
| `npx vitest run` | ✅ | Exit code `0`. `Test Files  20 passed (20)`, `Tests  198 passed (198)`, duración `24.70s`. |

## Checks de Seguridad y Territorio
- [x] Toda lectura y mutación en `calificaciones.service.ts` valida sesión con `requireDocenteId(supabase)` (`auth.getUser()`) y encadena `.eq('docente_id', docenteId)` en el repositorio.
- [x] Validación estricta de pertenencia de asignación (`cargaRepo`) y estudiantes activos del grupo (`estudiantesRepo`) antes de registrar o editar calificaciones.
- [x] Fallback seguro ante tablas aún no migradas (`42P01` / `PGRST205`) en configuración por defecto, dashboard y errores `DomainError(..., 'DOMAIN_RULE')` en operaciones de planilla.
- [x] Sin modificaciones en UI, `src/app/`, `supabase/schema.sql`, `supabase/storage_policies.sql`, `next.config.ts`, `package.json`, `.env*`, ni archivos `*.test.ts`.
