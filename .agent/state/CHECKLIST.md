# CHECKLIST — Gates de Validación (Sprint Activo: S2)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.
> Los **Checks Humanos** se entregan al usuario al finalizar el Agente 05 del sprint.

## Pre-flight (Antes de Agente 01 · S2)
- [x] Estructura S1 íntegra (`src/features/auth`, `src/features/carga-academica`, `src/shared/supabase`, `src/shared/ui/SyncStatusBadge.tsx`, PWA)
- [x] `supabase/schema.sql` vigente con tablas `asistencias`, `observaciones`, `ENUM`s y RLS activo
- [x] `next.config.ts` sin `cacheComponents` ni `partialPrefetching`
- [x] Base S1 en verde (`npx tsc --noEmit` y `npx vitest run` con 65/65 tests)

## Gate 1 — Tras Agente 01 (Backend · S2)
**Checks Automáticos:**
- [x] `src/shared/utils/fechaAula.ts` calcula `YYYY-MM-DD` en `America/Bogota` sin `toISOString().slice(0, 10)`
- [x] Repositorios de `asistencia`, `observador` y `carga-academica` encadenan `.eq('docente_id', docenteId)` en lecturas/mutaciones por `id`, `asignacion_id` o `grupo_id`
- [x] `src/features/asistencia/{schemas,repositories,services}/` creados (asistencia por excepción + soporte `offlineQueue`)
- [x] `src/features/observador/{schemas,repositories,services}/` creados (creación rápida + soft delete `anulada = true` + soporte `offlineQueue`)
- [x] `npx tsc --noEmit` y `npm run lint` pasan con 0 errores
- [x] `.agent/reports/01-backend.md` actualizado para S2

## Gate 2 — Tras Agente 02 (Frontend · S2)
**Checks Automáticos:**
- [x] `TarjetaCargaAcademica.tsx` enlaza cada materia activa a `/clase/[asignacionId]`
- [x] `src/app/(dashboard)/clase/[asignacionId]/page.tsx` implementa Vista Salón con pase de lista por excepción y conexión a `offlineQueue` / `SyncStatusBadge`
- [x] Modal bottom-sheet de Observación Rápida con Web Speech API (con guarda SSR y fallback) y anulación (`anulada = true`) en `src/features/observador/components/`
- [x] Ningún archivo en `components/` ni `src/shared/ui/` importa `src/shared/supabase/*` ni `@supabase/*`, y 0 clases `dark:*`
- [x] `next.config.ts` no reactiva `cacheComponents` ni `partialPrefetching`
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan con 0 errores
- [x] `.agent/reports/02-frontend.md` actualizado para S2

## Gate 3 — Tras Agente 03 (Security · S2)
**Checks Automáticos:**
- [x] 0 usos de `SERVICE_ROLE_KEY`, `sb_secret_`, `getSession()` en servidor y `toISOString().slice(0, 10)` en `src/`
- [x] Verificado `.eq('docente_id', docenteId)` y `docente_id` desde `supabase.auth.getUser()` en todos los repositorios y servicios de S2
- [x] Soft delete verificado en `observaciones` (`anulada = true`, sin `DELETE` físico)
- [x] `.agent/reports/03-security.md` actualizado para S2 con **0 hallazgos de severidad ALTA**

## Gate 4 — Tras Agente 04 (Testing · S2)
**Checks Automáticos:**
- [x] Suites de tests S2 creadas (`fechaAula`, `ObservacionSchema`, asistencia por excepción e idempotencia/sincronización de `offlineQueue` con `navigator.onLine = false`)
- [x] `npx vitest run` pasa en verde conservando las 65 pruebas de S1 más las nuevas suites de S2 (0 fallos)
- [x] Ningún archivo de producción ni `package.json` modificado por Agente 04
- [x] `.agent/reports/04-testing.md` actualizado para S2

## Gate 5 — Tras Agente 05 (QA · S2)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` actualizado para S2 con Checks Humanos y propuesta de Conventional Commit

**Checks Humanos (Validación del usuario para cerrar S2):**
- [ ] Entrar desde una tarjeta de materia activa en `/` hacia `/clase/[asignacionId]` y verificar que todos los estudiantes aparecen en `PRESENTE` por defecto con fecha local Colombia (`America/Bogota`)
- [ ] Marcar novedades (`AUSENTE`, `TARDANZA`, `EXCUSA` con nota) y revertir un estudiante a `PRESENTE`, comprobando persistencia en Supabase
- [ ] Abrir el bottom-sheet de Observación Rápida en el celular, probar el dictado por voz (Web Speech API) o escritura rápida, guardar una observación y probar su anulación (`anulada = true`) con motivo
- [ ] Desactivar Wi-Fi/datos del celular, registrar una novedad de asistencia o nota rápida, verificar que `SyncStatusBadge` cambia a ámbar (`Guardado en celular · N pendientes`) y vuelve a verde (`Sincronizado`) al reconectar
- [ ] Ejecutar `git diff` y `git commit` manualmente antes de cambiar `Sprint activo` a `S3`
