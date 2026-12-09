# REPORT — Agente 01: Backend / Supabase (Mini-sprint S6.1)

## Metadatos
- Estado: ✅ Fase 1 Backend S6.1 completada (`0` errores TypeScript, `0` errores ESLint, `222/222` tests existentes en verde)
- Sprint: S6.1

## Archivos modificados
| Ruta | Acción | Exportaciones / Cambios clave |
|---|---|---|
| `src/features/calificaciones/services/calculoNotas.ts` | modificado | Exporta `MENSAJE_NOTA_INVALIDA`, `ResultadoNormalizacionNota` y `normalizarEntradaNota(valorCrudo)` para aceptar entrada rápida (`4` -> `4.0`, `34` -> `3.4`, `3,4` -> `3.4`, vacío -> `null`) y rechazar valores fuera de `1.0–5.0`, manteniendo intacto `NotaSchema`. |
| `src/features/auditoria/schemas/auditoria.schema.ts` | modificado | Amplía `TipoExportacionCsvSchema` con `'CALIFICACIONES'`: `['ASISTENCIAS', 'OBSERVACIONES', 'PLANEACIONES', 'CALIFICACIONES', 'CONSOLIDADO']`. |
| `src/features/auditoria/repositories/auditoria.repository.ts` | modificado | Exporta `ActividadAuditoriaJoin`, `EstadoDesempenoAuditoria`, `CalificacionAuditoriaRow`, `ResultadoCalificacionesAuditoria`, `esErrorTablaFaltante` (`42P01` / `PGRST205`) y método `listarCalificacionesEnRango(docenteId, filtros)` con `.eq('docente_id', docenteId)` en `configuracion_academica`, `actividades_evaluativas` y `calificaciones`, cálculo de `estado_desempeno` y orden `fecha DESC, periodo ASC, numero_lista ASC`. |
| `src/features/auditoria/services/csvExport.ts` | modificado | Exporta `MetricasCalificacionesAuditoria`, `CalificacionCsvItem`, `generarCsvCalificaciones` (reutilizando `generarCsvSeguro` con columnas `Fecha actividad, Periodo, Grupo, Materia, Actividad, Porcentaje, N° Lista, Estudiante, Nota, Estado`), registra `CALIFICACIONES: 'calificaciones'` en `SLUG_POR_TIPO` y amplía `ReporteAuditoriaCsv` / `generarCsvConsolidado` únicamente cuando `reporte.calificaciones !== undefined`. |
| `src/features/auditoria/services/auditoria.service.ts` | modificado | Exporta `CalificacionFiltrable`, `ConsultarReporteAuditoriaOpciones`, `calcularMetricasCalificacionesAuditoria` y `filtrarCalificacionesAuditoriaPorTexto`, y extiende `consultarReporteAuditoria(input, opciones?)` para consultar/filtrar calificaciones solo cuando `opciones?.incluirCalificaciones === true` sin alterar las 3 llaves S4 de `reporte.metricas`. |

## Verificaciones ejecutadas
| Comando | Resultado | Evidencia observada |
|---|---|---|
| `Get-ChildItem -Path src -Recurse -File -Include *.ts,*.tsx \| Select-String -Pattern 'SERVICE_ROLE_KEY\|sb_secret_\|getPublicUrl\|getSession\(\)\|toISOString\(\)\.slice\(0,\s*10\)\|:\s*any\b\|\bas\s+any\b'` | ✅ | Exit code `0`. `0` coincidencias en código de producción; únicas 3 coincidencias corresponden a `getPublicUrlMock` en `src/features/planeacion/services/guiasStorage.test.ts` (líneas 520, 544, 561). |
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin errores ni advertencias. |
| `npm run lint` | ✅ | `> gestion-docente@0.1.0 lint` / `> eslint`, exit code `0` (`0 errors`, 4 warnings preexistentes en `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`). |
| `npx vitest run` | ✅ | Exit code `0`. `Test Files  23 passed (23)`, `Tests  222 passed (222)`, duración `79.06s`. |

## Checks de Seguridad y Territorio
- [x] Toda consulta en `listarCalificacionesEnRango` aplica `.eq('docente_id', docenteId)` y `consultarReporteAuditoria` obtiene `docenteId` desde `requireDocenteId(supabase)` (`auth.getUser()`).
- [x] Fallback seguro ante tablas S6 aún no migradas (`42P01` / `PGRST205`) retornando `{ calificaciones: [], calificacionesDisponibles: false, notaAprobatoria: 3.0 }`.
- [x] Sin modificaciones en `.env*`, `supabase/`, `next.config.ts`, `package.json`, `calificaciones.schema.ts`, `src/app/**`, `src/features/*/components/**` ni `**/*.test.ts`.
