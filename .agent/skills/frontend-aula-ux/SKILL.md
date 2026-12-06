---
name: frontend-aula-ux
description: Sistema de diseño UI/UX AulaClara en modo claro exclusivo para aula de primaria, tokens @theme, tipografías Google Fonts, shell de 3 destinos, SyncStatusBadge, pegado inteligente y configuración PWA.
---

# SKILL: UI/UX de Aula de Primaria — Sistema AulaClara (Modo Claro Exclusivo)

## 1. Principios No Negociables
- **Modo diurno de alto contraste obligatorio (Solo Modo Claro):** Superficie principal `bg-light-surface` (`#F8FAFC`), tarjetas `bg-light-surface-container-low` (`#FFFFFF`) con borde `border-light-outline-variant` (`#E2E8F0`), texto principal `text-light-on-surface` (`#191B23`).
- **Prohibiciones estrictas:** PROHIBIDO `@custom-variant dark`, `--color-dark-*`, `.dark body`, clases `dark:*`, toggles de modo oscuro, gráficas/KPIs decorativos, datos mock (`AulaClaraContext`) y fotos estáticas de estudiantes.
- **Ergonomía táctil (WCAG):** Todos los botones interactivos miden mínimo `min-h-12` (48px) o `min-h-[44px]` en barras compactas de navegación/estado, texto legible (`text-body-lg` 16px / `text-body-md` 14px), máximo 1 acción primaria por pantalla.
- **Identidad real sin fotos estáticas:** Estudiantes representados por número de lista monoespaciado de 2 dígitos (`01`, `02`, etc. en `Source Code Pro`). Docente representada por iniciales derivadas de su correo real (`DocenteAvatar`).
- **Cero acoplamiento:** Los componentes en `src/features/*/components/` y `src/shared/ui/` reciben datos y handlers por props o Server Actions; jamás importan `@supabase/*` ni `src/shared/supabase/*`.

## 2. Tipografías (`next/font/google`) y Tokens `@theme` (`src/app/globals.css`)
- **Tipografías:**
  - `--font-display` / `--font-headline` / `--font-title`: `Red Hat Display` (600, 700)
  - `--font-body` / `--font-label`: `Commissioner` (400, 500, 600)
  - `--font-mono`: `Source Code Pro` (500, 600) para números de lista (`01`), códigos de grupo y horas.
- **Marca y Semánticos:**
  - `--color-brand-blue: #3B82F6`
  - `--color-sync-green: #22C55E`, `--color-sync-green-bg: #ECFDF5`, `--color-on-sync-green-bg: #065F46`
  - `--color-pending-amber: #F59E0B`, `--color-pending-amber-bg: #FFFBEB`, `--color-on-pending-amber-bg: #92400E`
  - `--color-absent-red: #EF4444`, `--color-absent-red-bg: #FEF2F2`, `--color-on-absent-red-bg: #991B1B`
- **Superficies e Ink (Solo Claro):**
  - `--color-light-primary: #005AC2`, `--color-light-on-primary: #FFFFFF`
  - `--color-light-primary-container: #D8E2FF`, `--color-light-on-primary-container: #001A42`
  - `--color-light-secondary: #495E8A`, `--color-light-secondary-container: #EDF0FF`, `--color-light-on-secondary-container: #182F59`
  - `--color-light-surface: #F8FAFC`, `--color-light-on-surface: #191B23`, `--color-light-on-surface-variant: #44474F`
  - `--color-light-surface-container-low: #FFFFFF`, `--color-light-surface-container: #F1F5F9`, `--color-light-surface-container-high: #E2E8F0`
  - `--color-light-outline: #757780`, `--color-light-outline-variant: #E2E8F0`
  - `--color-light-error: #BA1A1A`, `--color-light-error-container: #FFDAD6`, `--color-light-on-error-container: #410002`
- **Paletas Pastel de Materias:**
  - `sci`: `#F0FDFA` / `#115E59` (acento `#0D9488`)
  - `sci-alt`: `#ECFEFF` / `#155E75` (acento `#0891B2`)
  - `math`: `#EFF6FF` / `#1E40AF` (acento `#2563EB`)
  - `math-alt`: `#FFF7ED` / `#9A3412` (acento `#EA580C`)
- **Espaciados y Radios:** `--spacing-gutter-xs` (4px) .. `xl` (24px), `--spacing-section` (32px), `--spacing-page-margin` (16px); `--radius-sm` (8px), `--radius-md` (12px), `--radius-lg` (16px), `--radius-xl` (24px); transiciones `120ms` (`cubic-bezier(0.16, 1, 0.3, 1)`).

## 3. Navegación y Componentes Clave
- **Shell responsivo de 3 destinos reales:**
  - `Sidebar` en escritorio (`md:flex`, colapsable `w-60` / `w-20`) y `BottomNav` en móvil (`md:hidden`, `grid-cols-3`):
    1. **Inicio** (`/` — tarjetas pastel 2×2 `"Tus grupos de hoy · Toca para pasar lista"`)
    2. **Gestión** (`/gestion` — grupos, pegado inteligente y materias activas/archivadas)
    3. **Cuenta** (`/cuenta` — perfil real con iniciales, resumen, sincronización manual y `LogoutButton`)
- **Vista Salón (`/clase/[asignacionId]`):**
  - Cabecera compacta sticky con botón volver a `/` + `<SyncStatusBadge />`, chips horizontales para cambiar entre materias activas reales del docente, buscador en cliente por nombre o número de lista, botones de estado (`Presente`, `Ausente`, `Tardanza`, `Excusa`) con guardado inmediato al tocar y barra inferior en vivo respaldada por `offlineQueue`.
- **Observación Rápida (`ObservacionRapidaSheet`):**
  - Modal limpio con selector de estudiante (`#01`), 5 categorías, dictado por voz Web Speech API en `es-CO` SSR-safe y anulación lógica (`anulada = true`).
- **`SyncStatusBadge` (`src/shared/ui/SyncStatusBadge.tsx`):**
  - `0 pendientes` → `bg-sync-green-bg text-on-sync-green-bg` + `"Sincronizado"`.
  - `> 0 pendientes` → `bg-pending-amber-bg text-on-pending-amber-bg` + `"Guardado en celular · N pendientes"`.
  - Escucha `gd:offline-queue-count` y `window.addEventListener('online')` para disparar `gd:offline-queue-flush`.

## 4. Reglas PWA
- `public/manifest.json` con `name`, `short_name: "Mis Clases"`, `start_url: "/"`, `display: "standalone"`, `theme_color: "#3B82F6"`, `background_color: "#F8FAFC"`, iconos 192×192 y 512×512.
- Service Worker minimalista en `public/sw.js` registrado desde cliente; nunca cachear peticiones `POST/PUT/PATCH/DELETE` hacia Supabase ni `/auth/`.
