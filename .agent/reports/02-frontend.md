# REPORT — Agente 02: Frontend / PWA (Mini-Sprint S6.1)

## Metadatos
- Estado: ✅ Completado
- Sprint: S6.1 — Entrada inteligente de notas con feedback descriptivo, extensión de `/auditoria` con Calificaciones + CSV Calificaciones, y bandeja de pendientes descartable en escritorio (`/`).

## Archivos modificados
| Ruta | Acción | Notas |
|---|---|---|
| `src/features/calificaciones/components/PlanillaCalificacionesView.tsx` | modificado | Reemplaza `validarTextoNota` por `normalizarEntradaNota` e importa `MENSAJE_NOTA_INVALIDA` desde `../services/calculoNotas`; cambia inputs de notas en escritorio y móvil de `type="number"` a `type="text" inputMode="decimal" autoComplete="off"` (sin `min`, `max` ni `step`) con `aria-invalid={Boolean(errorCelda)}`; agrega `handleConfirmarNotaCelda(actividadId, estudianteId)` en `onBlur` y `onKeyDown` (`Enter`); muestra error inline `role="alert"` por celda en escritorio y móvil, más banner superior `role="alert"` con conteo de celdas inválidas y `MENSAJE_NOTA_INVALIDA` cuando `analisisBorradores.totalErrores > 0`. |
| `src/features/auditoria/components/types.ts` | modificado | Define `ActividadAuditoriaJoinDTO`, `EstadoDesempenoAuditoriaDTO` y `CalificacionAuditoriaDTO`; amplía `ReporteAuditoriaDTO` con `calificaciones`, `metricasCalificaciones`, `calificacionesDisponibles` y `notaAprobatoria`. |
| `src/app/(dashboard)/auditoria/page.tsx` | modificado | Pasa `{ incluirCalificaciones: true }` a `consultarReporteAuditoria`, serializa `calificaciones`, `metricasCalificaciones`, `calificacionesDisponibles` y `notaAprobatoria` en `initialReporte`, y ajusta el skeleton de carga a `lg:grid-cols-4`. |
| `src/app/(dashboard)/auditoria/actions.ts` | modificado | Pasa `{ incluirCalificaciones: true }` a `consultarReporteAuditoria` y serializa los campos de calificaciones en `serializarReporteAuditoria`, manteniendo `DomainError` + `toSafeUserMessage`. |
| `src/features/auditoria/components/ResumenMetricasAuditoria.tsx` | modificado | Acepta props opcionales `metricasCalificaciones` y `calificacionesDisponibles`; amplía la grilla a `grid-cols-1 md:grid-cols-2 lg:grid-cols-4` e incorpora la 4ta tarjeta **Calificaciones** (Total notas, Promedio general, Aprobadas en `bg-sync-green-bg`, En riesgo en `bg-absent-red-bg`, o aviso discreto si `calificacionesDisponibles === false`). |
| `src/features/auditoria/components/AuditoriaView.tsx` | modificado | Agrega `<option value="CALIFICACIONES">CSV Calificaciones</option>` al selector `#tipo-csv` (unificando la descarga en `handleDescargarCsv` con `generarCsvCalificaciones` + `construirNombreArchivoCsv` y aviso `setAvisoExport`, sin botón redundante junto a `"Descargar CSV"`); incluye `calificaciones` y `metricasCalificaciones` al exportar `CONSOLIDADO`; agrega la 4ta pestaña `Calificaciones (${reporte.calificaciones.length})` y `<section aria-label="Detalle de calificaciones">` visible en pestaña activa e impresión (`hidden print:flex`) con aviso de migración pendiente, estado vacío o tabla completa. |
| `src/features/observador/components/BandejaPendientesPanel.tsx` | modificado | Agrega prop opcional `onCerrar?: () => void`; cuando está definida renderiza el botón `X` en la esquina superior derecha (`type="button"`, `aria-label="Ocultar bandeja de pendientes"`, `min-h-[44px] min-w-[44px]`, `<AulaIcon name="close" className="w-5 h-5" />`). |
| `src/features/carga-academica/components/ConsolaDashboardClient.tsx` | modificado | Agrega estado `bandejaOculta` inicializado en `false` (SSR-safe) y sincronizado dentro de `useEffect` (vía `requestAnimationFrame` + evento `storage` para cumplir `react-hooks/set-state-in-effect`) con `window.localStorage` clave `'gd_bandeja_inicio_oculta'`; implementa `ocultarBandeja` y `mostrarBandeja`; desmonta `<aside>` al ocultar para expandir `<main>` y muestra botón discreto `"Mostrar bandeja"` solo en escritorio (`hidden lg:inline-flex min-h-[44px]`) junto a `<SyncStatusBadge />` con icono `inbox` y contador cuando `totalPendientes > 0`. |

## Comandos ejecutados
| Comando | Resultado | Evidencia |
|---|---|---|
| `npx tsc --noEmit` | ✅ | Exit code `0` tras la última edición. |
| `npm run lint` | ✅ | `> eslint`, exit code `0`, `0` errores (`4` warnings preexistentes en `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`). |
| `npm run build` | ✅ | Exit code `0`; Next.js 16.5.0 (Turbopack) compiló todas las rutas (`/`, `/_not-found`, `/api/planeacion/guias`, `/auditoria`, `/clase/[asignacionId]`, `/cuenta`, `/gestion`, `/login`, `/pendientes`, `/planeacion`). |
| Escaneo estático en `src/` (`*.ts`, `*.tsx`, `*.css`) | ✅ | `0` ocurrencias de `dark:`, `--color-dark-`, `@custom-variant dark`, `: any` o `as any`; `0` imports de `@supabase/supabase-js` o `@/shared/supabase` en componentes `'use client'` modificados (solo los preexistentes en `LogoutButton.tsx` y `OfflineQueueBridge.tsx` hacia `offlineQueue`). |

## Checks del Gate
- [x] `BottomNav.tsx`, `src/features/*/repositories/`, `src/features/*/services/`, `src/features/*/schemas/`, `supabase/`, `next.config.ts`, `package.json` y `.env*` sin modificaciones.
- [x] Modo claro exclusivo AulaClara, controles táctiles (`min-h-12` / `min-h-[44px]`) y números `tabular-nums`.
- [x] Server Actions saneadas con `DomainError` + `toSafeUserMessage`.
- [x] Cero hydration mismatch en `localStorage` (lectura diferida en `useEffect` con prefijo `gd_`).
