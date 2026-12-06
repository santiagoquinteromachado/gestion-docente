# CHECKLIST — Gates de Validación (Sprint Activo: S1)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.
> Los **Checks Humanos** se entregan al usuario al finalizar el Agente 05 del sprint.

## Pre-flight (Antes de Agente 01)
- [x] `AGENTS.md` y `.agent/rules/*` existen y son legibles
- [x] `package.json` incluye `next`, `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `vitest`
- [x] `src/shared/supabase/client.ts`, `src/shared/supabase/server.ts` y `src/middleware.ts` existen
- [x] `supabase/schema.sql` existe como referencia en el repositorio

## Gate 1 — Tras Agente 01 (Backend · S1)
**Checks Automáticos:**
- [x] `src/shared/supabase/types.ts` creado y sin `any`
- [x] `src/shared/supabase/offlineQueue.ts` implementa el contrato con protección SSR (`typeof window !== 'undefined'`)
- [x] `src/features/auth/schemas/login.schema.ts` creado
- [x] `src/features/carga-academica/{schemas,repositories,services}/` creados (grupos, materias y parser/upsert de pegado inteligente)
- [x] `npx tsc --noEmit` pasa con 0 errores
- [x] `.agent/reports/01-backend.md` generado

## Gate 2 — Tras Agente 02 (Frontend · S1)
**Checks Automáticos:**
- [x] `public/manifest.json` y service worker básico configurados
- [x] `src/app/(auth)/login/page.tsx` conectado con `LoginSchema`
- [x] `src/app/(dashboard)/layout.tsx` incluye `src/shared/ui/SyncStatusBadge.tsx`
- [x] `src/app/(dashboard)/page.tsx` renderiza tarjetas diferenciadas por `color_hex`
- [x] Componentes de gestión de grupos, materias y pegado inteligente con vista previa Zod en `src/features/carga-academica/components/`
- [x] Ningún archivo en `components/` ni `src/shared/ui/` importa `src/shared/supabase/*`
- [x] `npx tsc --noEmit` y `npm run build` pasan con 0 errores
- [x] `.agent/reports/02-frontend.md` generado

## Gate 3 — Tras Agente 03 (Security · S1)
**Checks Automáticos:**
- [x] `grep_search` en `src/` devuelve 0 usos de `SERVICE_ROLE_KEY`, `sb_secret_` y `getSession()` en servidor
- [x] `src/middleware.ts` protege rutas privadas y permite archivos PWA (`manifest.json`, `sw.js`)
- [x] Cierre de sesión limpia `offlineQueue.clear()`
- [x] `.agent/reports/03-security.md` generado con **0 hallazgos de severidad ALTA**

## Gate 4 — Tras Agente 04 (Testing · S1)
**Checks Automáticos:**
- [x] `vitest.config.ts` configurado con alias `@/`
- [x] Tests de `LoginSchema`, `ListaImportacionSchema`, `parseEstudiantesPegados` y `offlineQueue` creados
- [x] `npx vitest run` pasa en verde (0 fallos)
- [x] Ningún archivo de producción modificado por Agente 04
- [x] `.agent/reports/04-testing.md` generado

## Gate 5 — Tras Agente 05 (QA · S1)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` incluye propuesta de Conventional Commit

**Checks Humanos (Validación del usuario para cerrar S1):**
- [x] Iniciar sesión con usuario de prueba en `http://localhost:3000/login`
- [x] Crear grupos `4°` y `5°`, pegar lista real de estudiantes y crear materias con colores distintos
- [x] Instalar la PWA en el celular de la docente y validar legibilidad/tamaño de botones
- [x] Ejecutar `git diff` y `git commit` manualmente antes de cambiar `Sprint activo` a `S2`
