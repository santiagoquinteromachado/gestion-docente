# CHECKLIST — Gates de Validación (Sprint Activo: S6.1)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.
> Los **Checks Humanos** se entregan al usuario al finalizar el Agente 05 del sprint.

## Pre-flight (Antes de Agente 01 · S6.1)
- [x] Rama `develop` limpia verificada (`git branch --show-current` / `git status --short`); 0 cambios en `supabase/`, `next.config.ts` ni `package.json`
- [x] `.agent/skills/frontend-aula-ux/SKILL.md` vigente (modo claro exclusivo AulaClara)
- [x] Línea base S1–S6 confirmada en verde (`23` archivos, `222/222` tests en `npx vitest run`)
- [x] Prohibido leer/modificar `.env*` y prohibido ejecutar `git commit` o `git push`

## Gate 1 — Tras Agente 01 (Backend · S6.1)
**Checks Automáticos:**
- [x] `normalizarEntradaNota` implementada en `src/features/calificaciones/services/calculoNotas.ts` (acepta `,`/`.`, `1..5`, `10..50`, rechaza `0`, `05`, `51..99`, `<1.0`, `>5.0`, >1 decimal y texto inválido con mensaje descriptivo en español); `NotaSchema` intacto
- [x] `TipoExportacionCsvSchema` ampliado con `'CALIFICACIONES'` en `src/features/auditoria/schemas/auditoria.schema.ts`
- [x] `listarCalificacionesEnRango` en `src/features/auditoria/repositories/auditoria.repository.ts` con `.eq('docente_id', docenteId)` y tolerancia a migración S6 faltante (`42P01`/`PGRST205`)
- [x] `generarCsvCalificaciones` (reutilizando `generarCsvSeguro`, 10 columnas exactas) y `SLUG_POR_TIPO` actualizados en `src/features/auditoria/services/csvExport.ts`
- [x] `auditoria.service.ts` ampliado con soporte opcional `{ incluirCalificaciones?: boolean }` sin romper tests S4 ni `calculoNotas`
- [x] `0` usos de `SERVICE_ROLE_KEY`, `sb_secret_`, `getPublicUrl`, `getSession()`, `toISOString().slice(0, 10)`, `: any`, `as any`
- [x] `npx tsc --noEmit`, `npm run lint` y `npx vitest run` (`222/222` tests previos) pasan con `0` errores
- [x] `.agent/reports/01-backend.md` actualizado para S6.1

## Gate 2 — Tras Agente 02 (Frontend · S6.1)
**Checks Automáticos:**
- [x] `PlanillaCalificacionesView.tsx` integra `normalizarEntradaNota` en escritorio y móvil (`type="text" inputMode="decimal"`), normaliza al perder foco / Enter y muestra feedback descriptivo en línea
- [x] `/auditoria` (`page.tsx`, `actions.ts`, `types.ts`, `ResumenMetricasAuditoria.tsx`, `AuditoriaView.tsx`) incluye pestaña/métricas/impresión de calificaciones y botón **"CSV Calificaciones"** usando Server Actions saneadas con `toSafeUserMessage`
- [x] `BandejaPendientesPanel.tsx` y `ConsolaDashboardClient.tsx` implementan cierre `X` (`aria-label="Ocultar bandeja de pendientes"`), expansión de `<main>` al ocultar `<aside>`, persistencia SSR-safe en `localStorage` (`gd_bandeja_inicio_oculta`) y botón/chip discreto de reapertura en escritorio
- [x] `BottomNav.tsx` intacto; `0` clases `dark:*`, `0` `--color-dark-*`, `0` imports de Supabase en UI `'use client'`, `next.config.ts` / `package.json` / `supabase/` intactos
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan con `0` errores
- [x] `.agent/reports/02-frontend.md` actualizado para S6.1

## Gate 3 — Tras Agente 03 (Security · S6.1)
**Checks Automáticos:**
- [x] Auditoría de `.eq('docente_id', docenteId)` en consultas nuevas de auditoría, protección anti CSV-Injection en `generarCsvCalificaciones`, `toSafeUserMessage` en acciones, `localStorage` SSR-safe con prefijo `gd_`, `0` cambios SQL ni en `.env*`
- [x] `.agent/reports/03-security.md` actualizado para S6.1 con **0 hallazgos de severidad ALTA** (`ALTA: 0`, `MEDIA: 0`, `BAJA: 2`)

## Gate 4 — Tras Agente 04 (Testing · S6.1)
**Checks Automáticos:**
- [x] Nuevas suites S6.1 para `normalizarEntradaNota`, `generarCsvCalificaciones` y `auditoria` de calificaciones (todos los `222` tests previos permanecen en verde)
- [x] `npx vitest run`, `npx tsc --noEmit` y `npm run lint` pasan con `0` errores y `0` omitidas (`25` archivos, `234` tests)
- [x] Ningún archivo de producción ni `package.json` modificado por Agente 04
- [x] `.agent/reports/04-testing.md` actualizado para S6.1

## Gate 5 — Tras Agente 05 (QA · S6.1)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` actualizado para S6.1 con Checks Humanos y propuesta de Conventional Commit

**Checks Humanos (Validación del usuario para cerrar S6.1):**
- [ ] En `/clase/[asignacionId]` → **Calificaciones**, probar entrada rápida `3,4`, `34`, `4` (normaliza al salir del campo a `3.4`, `3.4`, `4.0`) y valores inválidos `0`, `05`, `55`, `3.45` (error descriptivo visible en escritorio y móvil)
- [ ] En `/auditoria`, verificar botón **"CSV Calificaciones"**, descarga segura en Excel Windows y pestaña/impresión de Calificaciones
- [ ] En `/` (escritorio `>= 1024px`), ocultar la bandeja con `X` verificando expansión completa del panel principal, recargar confirmando persistencia en `localStorage` y reabrir con el chip de cabecera
- [ ] Revisar `git status` / `git diff` y ejecutar el commit manual de cierre S6.1
