# REPORT — Agente 02: Frontend / PWA (Sprint S6)

## Metadatos
- Estado: ✅ Completado
- Sprint: S6 — Módulo completo de Calificaciones por Periodo y Configuración Académica (UI AulaClara modo claro exclusivo, Server Actions y puente SSR-safe).

## Archivos creados / modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/app/(dashboard)/cuenta/actions.ts` | creado | Server Action `guardarConfiguracionAcademicaAction` validada con `ConfiguracionAcademicaSchema`, `supabase.auth.getUser()`, `createCalificacionesService(supabase).guardarConfiguracionAcademica(...)`, `revalidatePath('/cuenta')`, `revalidatePath('/')` y `toSafeUserMessage`. |
| `src/app/(dashboard)/cuenta/ConfiguracionAcademicaCard.tsx` | creado | Tarjeta `'use client'` (`0` imports de Supabase) con selector táctil `min-h-12` para `3 periodos` o `4 periodos`, input numérico `1.0–5.0` (`step="0.1"`, default `3.0`) para `Nota mínima aprobatoria`, validación `ConfiguracionAcademicaSchema` y botón `"Guardar configuración"` con feedback inline. |
| `src/app/(dashboard)/cuenta/page.tsx` | modificado | Carga `obtenerConfiguracionAcademica()` en paralelo con `obtenerResumenDashboard()` y lo pasa a `CuentaDocenteView`. |
| `src/app/(dashboard)/cuenta/CuentaDocenteView.tsx` | modificado | Renderiza `<ConfiguracionAcademicaCard initialConfiguracion={configuracionAcademica} onGuardar={guardarConfiguracionAcademicaAction} />` dentro del layout AulaClara. |
| `src/app/(dashboard)/page.tsx` | modificado | Consulta `calificacionesServicio.obtenerResumenDashboardPorAsignacion(idsCargasActivas)` y lo pasa como `resumenCalificacionesPorAsignacion` a `ConsolaDashboardClient`. |
| `src/features/carga-academica/components/types.ts` | modificado | Agrega `ResumenCalificacionTarjeta`. |
| `src/features/carga-academica/components/ConsolaDashboardClient.tsx` | modificado | Recibe `resumenCalificacionesPorAsignacion` y lo pasa por asignación a `TarjetaCargaAcademica`. |
| `src/features/carga-academica/components/TarjetaCargaAcademica.tsx` | modificado | Mantiene intactas las tarjetas pastel 2×2 y añade el indicador compacto junto al conteo de estudiantes: `P{periodoActivo} · Prom. {promedioGeneral.toFixed(1)}` en verde (`bg-sync-green-bg text-on-sync-green-bg`) o rojo (`bg-absent-red-bg text-on-absent-red-bg`) cuando hay promedio, o `P{periodoActivo} · {totalActividades} act.` en estilo neutro cuando hay actividades sin notas. |
| `src/features/calificaciones/components/types.ts` | creado | Tipos DTO serializables (`ConfiguracionAcademicaDTO`, `EstudianteCalificacionDTO`, `ActividadEvaluativaDTO`, `CalificacionDTO`, `PlanillaPeriodoDTO`, `AccionCalificacionesResultado<T>`, `CalificacionesAcciones`), `0` imports de Supabase. |
| `src/app/(dashboard)/clase/[asignacionId]/actions.ts` | modificado | Conserva las Server Actions de asistencia/observador y agrega `obtenerPlanillaPeriodoAction`, `crearActividadEvaluativaAction`, `actualizarActividadEvaluativaAction`, `eliminarActividadEvaluativaAction`, `registrarCalificacionAction`, `registrarCalificacionesLoteAction` y `eliminarCalificacionAction`, todas con Zod `safeParse`, `getClienteAutenticado()` (`auth.getUser()`), `revalidatePath` y `toSafeUserMessage`. |
| `src/features/calificaciones/components/ModalActividadEvaluativa.tsx` | creado | Modal táctil AulaClara (`0` imports de Supabase) para crear/editar actividades evaluativas con validación `CrearActividadSchema`/`ActualizarActividadSchema`, indicador en vivo de porcentaje disponible en el periodo (`validarTopePorcentaje`), fecha por defecto `America/Bogota` y errores saneados. |
| `src/features/calificaciones/components/PlanillaCalificacionesView.tsx` | creado | Vista completa de planilla por periodo (`0` imports de Supabase) con selector dinámico de periodos (`1..3` o `1..4`), barra `role="progressbar"` (`X% / 100%`), métricas (`Promedio general`, `Aprobados`, `En riesgo`), recálculo en vivo con `useMemo` + `calcularResumenMateriaPeriodo`, edición por celdas `1.0–5.0` con guardado por lote (`registrarCalificacionesLote` / `eliminarCalificacion`), confirmación en línea al eliminar actividades, exportación CSV SSR-safe (`generarCsvPlanillaNotas` + `construirNombreArchivoCsvNotas`), tabla escritorio (`hidden md:block`), tarjetas/chips móvil (`md:hidden`) y aviso claro si falta `supabase/calificaciones_migration.sql`. |
| `src/features/asistencia/components/types.ts` | modificado | Agrega `TabSalon = 'asistencia' | 'calificaciones'`. |
| `src/features/asistencia/components/VistaSalonClase.tsx` | modificado | Agrega pestañas contextuales **Asistencia \| Calificaciones** en la cabecera del salón (sin tocar `BottomNav.tsx`), oculta fecha/controles/barra de asistencia cuando está activa **Calificaciones**, preserva `?tab=` al cambiar de materia activa y mantiene intacta toda la experiencia de Asistencia, Observaciones y `offlineQueue`. |
| `src/app/(dashboard)/clase/[asignacionId]/SalonClaseBridge.tsx` | modificado | Conecta `initialTab`, `calificacionesDisponibles`, `initialPlanilla` y `calificacionesAcciones` con las 7 Server Actions de calificaciones manteniendo intacta la cola offline de asistencia/observador. |
| `src/app/(dashboard)/clase/[asignacionId]/page.tsx` | modificado | Lee `searchParams` (`fecha`, `tab`, `periodo`), carga configuración y planilla inicial con `createCalificacionesService(supabase)` capturando `esErrorTablaNoMigrada` / error de migración pendiente para pasar `calificacionesDisponibles: false` (y default `3` / `3.0`) sin romper el salón. |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0`, sin errores de tipos tras la última edición. |
| `npm run lint` | ✅ | `> eslint`, exit code `0`, `0` errores (`4` warnings preexistentes en `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`). |
| `npm run build` (`BypassSandbox: false`) | ✅ | Exit code `0`; Next.js 16.5.0 (Turbopack) compiló `/`, `/_not-found`, `/api/planeacion/guias`, `/auditoria`, `/clase/[asignacionId]`, `/cuenta`, `/gestion`, `/login`, `/pendientes` y `/planeacion`. |
| Barrido `Select-String` en `src/` (excl. `*.test.ts`) | ✅ | `0` ocurrencias de `dark:`, `--color-dark-`, `@custom-variant dark`, `SERVICE_ROLE_KEY`, `getPublicUrl`, `getSession(`, `toISOString().slice(0, 10)`, `: any`, `as any`; `0` imports de `@/shared/supabase` o `@supabase/` en componentes `'use client'` S6. |

## Checks del Gate
- [x] `BottomNav.tsx` intacto (`4` destinos), `next.config.ts`, `package.json`, repositorios, servicios, esquemas Zod, `src/shared/supabase/*`, `supabase/*`, `.env*` y `*.test.ts` intactos.
- [x] Modo claro exclusivo AulaClara, tipografías configuradas, controles táctiles (`min-h-12` / `min-h-[44px]`) y números `tabular-nums`.
- [x] Server Actions protegidas con Zod `safeParse` + `supabase.auth.getUser()` + `toSafeUserMessage`.
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` ejecutados y en verde tras la última edición de código.
