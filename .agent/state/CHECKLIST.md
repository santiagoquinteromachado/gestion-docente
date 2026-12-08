# CHECKLIST — Gates de Validación (Sprint Activo: S6)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.
> Los **Checks Humanos** se entregan al usuario al finalizar el Agente 05 del sprint.

## Pre-flight (Antes de Agente 01 · S6)
- [x] Rama `develop` verificada; `supabase/schema.sql`, `next.config.ts` y `package.json` intactos
- [x] `.agent/skills/frontend-aula-ux/SKILL.md` vigente (modo claro exclusivo AulaClara)
- [x] Línea base S1–S5 confirmada en verde (`20` archivos, `198/198` tests en `npx vitest run`)
- [x] Prohibido leer/modificar `.env*` y prohibido ejecutar `git commit` o `git push`

## Gate 1 — Tras Agente 01 (Backend · S6)
**Checks Automáticos:**
- [x] Migración SQL idempotente `supabase/calificaciones_migration.sql` creada (`configuracion_academica`, `actividades_evaluativas`, `calificaciones` con RLS `auth.uid() = docente_id` e índices)
- [x] `src/shared/supabase/types.ts` actualizado con tipos estrictos para las 3 nuevas tablas
- [x] `src/features/calificaciones/` creado (`calificaciones.schema.ts`, `calculoNotas.ts`, `csvNotas.ts`, `calificaciones.repository.ts`, `calificaciones.service.ts`) con `.eq('docente_id', docenteId)` en todas las consultas/mutaciones y tope `100%` en servidor
- [x] `0` usos de `SERVICE_ROLE_KEY`, `sb_secret_`, `getPublicUrl`, `getSession()`, `toISOString().slice(0, 10)`, `: any`, `as any`
- [x] `npx tsc --noEmit`, `npm run lint` y `npx vitest run` (`198/198` tests previos) pasan con `0` errores
- [x] `.agent/reports/01-backend.md` actualizado para S6

## Gate 2 — Tras Agente 02 (Frontend · S6)
**Checks Automáticos:**
- [x] `/cuenta` ampliado con "Configuración académica" (`3`/`4` periodos y nota aprobatoria) con Server Action saneada mediante `toSafeUserMessage`
- [x] Dashboard (`/`) con indicador compacto y discreto de desempeño en `TarjetaCargaAcademica.tsx` manteniendo estética pastel 2×2
- [x] Salón (`/clase/[asignacionId]`) con pestañas **Asistencia | Calificaciones**, selector dinámico de periodo, indicador `X% / 100%`, CRUD de actividades, planilla responsiva (escritorio tabla + móvil ergonómico) y exportación CSV segura
- [x] `BottomNav.tsx` intacto con 4 destinos; `0` clases `dark:*`, `0` `--color-dark-*`, `0` imports de Supabase en UI `'use client'`, `next.config.ts` / `package.json` intactos
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan con `0` errores
- [x] `.agent/reports/02-frontend.md` actualizado para S6

## Gate 3 — Tras Agente 03 (Security · S6)
**Checks Automáticos:**
- [x] Auditoría de `supabase/calificaciones_migration.sql` (idempotencia, RLS, `CHECK`), defensa en profundidad (`.eq('docente_id', docenteId)`, pertenencia de estudiante al grupo de la actividad, tope `100%`), `csvNotas.ts` (anti CSV-Injection) y saneamiento `toSafeUserMessage`
- [x] `.agent/reports/03-security.md` actualizado para S6 con **0 hallazgos de severidad ALTA** (`0 ALTA`, `0 MEDIA`, `0 BAJA`)

## Gate 4 — Tras Agente 04 (Testing · S6)
**Checks Automáticos:**
- [x] Nuevas suites S6 creadas (`calculoNotas.test.ts`, `calificaciones.service.test.ts`, `csvNotas.test.ts`)
- [x] `npx vitest run` pasa en verde conservando los `198` tests previos + nuevas suites S6 (`0` fallos, `0` omitidas; `23` archivos, `222` tests)
- [x] Ningún archivo de producción ni `package.json` modificado por Agente 04
- [x] `.agent/reports/04-testing.md` actualizado para S6

## Gate 5 — Tras Agente 05 (QA · S6)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` actualizado para S6 con Checks Humanos y propuesta de Conventional Commit

**Checks Humanos (Validación del usuario para cerrar S6):**
- [ ] Ejecutar `supabase/calificaciones_migration.sql` en el SQL Editor de Supabase Cloud (idealmente 2 veces seguidas para comprobar idempotencia) y verificar las 3 tablas con RLS e índices activos
- [ ] En `/cuenta`, configurar `3` o `4` periodos (y nota aprobatoria) y comprobar persistencia tras recargar
- [ ] En `/clase/[asignacionId]` → pestaña **Calificaciones**, crear actividades evaluativas hasta `100%`, verificar bloqueo al superar `100%`, editar y eliminar una actividad
- [ ] Registrar notas `1.0–5.0` (1 decimal) en escritorio y móvil verificando definitiva acumulada/proyectada, badge verde/rojo y actualización del indicador en `/`
- [ ] Exportar planilla del periodo a CSV y abrir en Excel Windows comprobando `\uFEFF`, decimales y neutralización anti-fórmulas (`=`, `+`, `-`, `@`)
- [ ] Revisar `git status` / `git diff` y ejecutar el commit manual de cierre S6
