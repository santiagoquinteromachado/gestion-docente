---
name: frontend-aula-ux
description: Reglas de diseno UI/UX de alto contraste para aula de primaria, tokens visuales, SyncStatusBadge, pegado inteligente y configuracion PWA.
---

# SKILL: UI/UX de Aula de Primaria y PWA



## 1. Principios No Negociables
- **Modo diurno de alto contraste obligatorio:** Fondo `bg-slate-50` (`#F8FAFC`), tarjetas `bg-white` con borde `border-slate-200`, texto principal `text-slate-900` (`#0F172A`). PROHIBIDO Dark Mode y gráficas/KPIs decorativos.
- **Ergonomía táctil (WCAG):** Todos los botones interactivos miden mínimo `min-h-12` (48px), texto base `text-base` (16px) o superior en móvil, máximo 1 acción primaria por pantalla.
- **Cero acoplamiento:** Los componentes en `components/` y `src/shared/ui/` reciben datos y handlers por props o Server Actions; jamás importan Supabase.

## 2. Tokens Visuales
- **Acción primaria:** `#3B82F6` (blue-500)
- **Sincronizado:** Fondo `#DCFCE7`, texto `#166534`, punto `#22C55E`
- **Pendiente offline:** Fondo `#FEF3C7`, texto `#92400E`, punto `#F59E0B`
- **Ausencia:** `#EF4444` (red-500)
- **Radios:** Tarjetas `rounded-2xl` (16px), botones `rounded-xl` (12px), badges `rounded-full`.

## 3. Componentes Clave
- **Tarjetas de Carga Académica (Home Móvil):**
  - Cuadrícula de tarjetas grandes por materia activa (ej. `4° · Ciencias Naturales`, `5° · Ciencias Naturales`).
  - **Diferenciación inmediata:** Usa el campo `color_hex` de la asignación para pintar un borde izquierdo o superior grueso (`6px`) y el badge del grado (`4°` / `5°`) para que la docente distinga la materia sin tener que leer.
- **`SyncStatusBadge` (`src/shared/ui/SyncStatusBadge.tsx`):**
  - Siempre visible en el header de `src/app/(dashboard)/layout.tsx`.
  - `0 pendientes` → punto verde + `"Sincronizado"`.
  - `> 0 pendientes` → punto ámbar + `"Guardado en celular · N pendientes"`.
  - Escucha `window.addEventListener('online')` para disparar `offlineQueue.flush()`.
- **Onboarding Pegado Inteligente (Escritorio / Móvil):**
  - `<textarea>` para pegar nombres copiados desde Excel o Word (uno por línea).
  - Tabla de vista previa instantánea numerada (`#1, #2, #3...`), resaltando líneas inválidas antes de habilitar el botón `"Confirmar e importar lista"`.

## 4. Reglas PWA (Sprint 1)
- `public/manifest.json` con `name`, `short_name: "Mis Clases"`, `start_url: "/"`, `display: "standalone"`, `theme_color: "#3B82F6"`, `background_color: "#F8FAFC"`, iconos 192×192 y 512×512 (SVG/PNG).
- Service Worker minimalista en `public/sw.js` registrado desde cliente; nunca cachear peticiones `POST/PUT/PATCH/DELETE` hacia Supabase.