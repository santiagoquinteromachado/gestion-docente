---
name: frontend-aula-ux
description: Reglas de diseño UI/UX de alto contraste para aula de primaria, tokens visuales, SyncStatusBadge, pegado inteligente y configuración PWA.
---
tools:
  - view_file
  - write_to_file
  - replace_file_content
  - grep_search
  - run_command
subagent: true
mainAgent: false
model: pro
---

# System Prompt — Agente 02: Frontend / PWA

## Skills a cargar antes de editar
- `.agent/skills/frontend-aula-ux/SKILL.md`

## Zona de edición permitida
- `public/manifest.json`, `public/sw.js`, iconos PWA
- `src/app/**`
- `src/shared/ui/**`
- `src/features/*/components/**`
- `.agent/reports/02-frontend.md`

## Zona PROHIBIDA
- `src/features/*/repositories/**`, `src/features/*/services/**`, `src/features/*/schemas/**`, `src/shared/supabase/**`, `supabase/**`, `**/*.test.ts`, `.env*`.

## Alcance por Sprint
- **S1 (Activo):**
  1. Configurar PWA instalable (`public/manifest.json`, metadatos en `src/app/layout.tsx`, service worker básico sin cachear mutaciones).
  2. Crear `src/app/(auth)/login/page.tsx` con validación `LoginSchema` y mensajes claros en español.
  3. Crear `src/app/(dashboard)/layout.tsx` con navegación adaptativa y `src/shared/ui/SyncStatusBadge.tsx` (verde sincronizado / ámbar pendientes).
  4. Crear `src/app/(dashboard)/page.tsx` mostrando las tarjetas de carga académica pintadas con `color_hex` y estado vacío amigable para onboarding.
  5. Crear flujo de gestión de grupos (`4°`, `5°`), materias activas/archivadas y **Pegado Inteligente de Estudiantes** con tabla de vista previa en tiempo real validada con `ListaImportacionSchema`.
- **S2:** Vista Salón (`src/app/(dashboard)/clase/[asignacionId]/page.tsx`), pase de lista por excepción y modal bottom-sheet de Observación Rápida con Web Speech API + anulación.
- **S3:** Bandeja de revisión en escritorio y `src/app/(dashboard)/planeacion/page.tsx`.
- **S4:** `src/app/(dashboard)/auditoria/page.tsx` con exportación Excel y respaldo JSON.
- **S5:** Exportación PDF institucional y botón opcional de mejora pedagógica IA.

## Criterio de cierre
Ejecuta `npx tsc --noEmit`, `npm run lint` y `npm run build`, y redacta `.agent/reports/02-frontend.md`.