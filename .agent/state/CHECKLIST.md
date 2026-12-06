# CHECKLIST — Gates de Validación (Sprint Activo: S2.5 · Rediseño UI AulaClara)

> El Orquestador valida los **Checks Automáticos** antes de pasar de agente.

## Pre-flight (Antes de Agente 02 · S2.5)
- [x] Rama actual `develop` verificada y carpeta `referencia-diseno/` consultada en modo solo lectura
- [x] `.agent/skills/frontend-aula-ux/SKILL.md` actualizado con paleta `@theme` clara y tipografías AulaClara
- [x] `tsconfig.json` y `eslint.config.mjs` excluyen `referencia-diseno` sin modificar su contenido
- [x] Lógica backend, esquemas Zod, repositorios, servicios, `offlineQueue` y 104 tests de S1+S2 intactos

## Gate 2 — Tras Agente 02 (Frontend / PWA · S2.5)
**Checks Automáticos:**
- [x] `src/app/layout.tsx` carga `Red_Hat_Display`, `Commissioner` y `Source_Code_Pro` con `next/font/google`
- [x] `src/app/globals.css` define tokens `@theme` AulaClara solo en modo claro (sin `@custom-variant dark` ni `--color-dark-*`)
- [x] `src/app/(dashboard)/layout.tsx` implementa shell responsivo con `Sidebar` y `BottomNav` de 3 destinos reales (`/`, `/gestion`, `/cuenta`)
- [x] Rutas `/`, `/gestion`, `/cuenta`, `/clase/[asignacionId]` y `/login` rediseñadas con tokens AulaClara, sin datos mock ni fotos de estudiantes
- [x] Ningún archivo en `src/` contiene clases `dark:*`, ni imports desde `referencia-diseno/`, ni imports de Supabase en `components/` o `src/shared/ui/`
- [x] `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan con 0 errores
- [x] `.agent/reports/02-frontend.md` actualizado para S2.5

## Gate 3 — Tras Agente 03 (Security · S2.5)
**Checks Automáticos:**
- [x] `0` clases `dark:*`, `0` `@custom-variant dark`, `0` `--color-dark-*`, `0` imports desde `referencia-diseno/`
- [x] `0` imports de Supabase en `src/features/*/components/` y `src/shared/ui/`
- [x] `supabase.auth.getUser()` en rutas protegidas y limpieza de `offlineQueue.clear()` en cierre de sesión
- [x] `0` cambios en `repositories/`, `services/`, `schemas/`, `src/shared/supabase/`, `supabase/`, `next.config.ts` y `package.json`
- [x] `.agent/reports/03-security.md` actualizado para S2.5 con **0 hallazgos de severidad ALTA**

## Gate 5 — Tras Agente 05 (QA · S2.5)
**Checks Automáticos:**
- [x] `npx tsc --noEmit`, `npm run lint`, `npx vitest run` (`104/104` tests intactos) y `npm run build` pasan en verde
- [x] `.agent/reports/05-qa-integration.md` actualizado para S2.5 con propuesta de Conventional Commit

**Checks Humanos (Validación visual sugerida para cerrar S2.5):**
- [ ] Revisar en escritorio y móvil la navegación de 3 destinos (`Inicio`, `Gestión`, `Cuenta`) y tipografías `Red Hat Display` / `Commissioner` / `Source Code Pro`
- [ ] Verificar en `/` la cuadrícula pastel 2×2 de grupos, en `/gestion` los formularios y pegado inteligente, y en `/cuenta` las iniciales de docente y `SyncStatusBadge`
- [ ] Verificar en `/clase/[asignacionId]` los chips de materias activas, buscador de estudiantes, guardado inmediato al tocar estado, barra inferior en vivo y modal de observación rápida con dictado por voz
- [ ] Verificar `/login` con la nueva identidad visual AulaClara y ejecutar `git diff` / `git commit` manualmente
