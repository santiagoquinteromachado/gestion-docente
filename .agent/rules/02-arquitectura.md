# Arquitectura Vertical Slice y Convenciones Técnicas

1. **Gestor de paquetes:** Usa exclusivamente `npm` y `npx` (`npx tsc --noEmit`, `npm run lint`, `npm run build`, `npx vitest run`). PROHIBIDO usar `pnpm` o `yarn`.
2. **Raíz del código en `src/`:** Todas las rutas de Next.js viven en `src/app/`, los módulos en `src/features/` y el código compartido en `src/shared/`. Nunca crees carpetas `app/`, `components/`, `hooks/`, `services/` o `types/` en la raíz.
3. **Clientes Supabase existentes:** Reutiliza `src/shared/supabase/client.ts` (navegador), `src/shared/supabase/server.ts` (servidor) y `src/middleware.ts` (sesión). No dupliques clientes (`browser.ts` queda prohibido).
4. **Separación por dominio (Vertical Slice):**
   - `src/features/<modulo>/schemas/` → Contratos y validación Zod (creados por Backend).
   - `src/features/<modulo>/repositories/` → Acceso a Supabase por inyección de cliente.
   - `src/features/<modulo>/services/` → Lógica de negocio pura y manejo de cola offline.
   - `src/features/<modulo>/components/` → UI presentacional; PROHIBIDO importar `@supabase/supabase-js` o `src/shared/supabase/*` dentro de `components/` o `src/shared/ui/`.
5. **Rutas delgadas:** Los archivos en `src/app/` solo manejan enrutamiento, layouts y composición de componentes/servicios.
6. **TypeScript estricto y Zod:** `strict: true`, cero `any`. Toda entrada de usuario o red pasa por `safeParse()` de Zod antes de tocar un repositorio.
7. **Seguridad SSR:** Cualquier acceso a `window`, `navigator.onLine`, `localStorage` o `indexedDB` debe ir protegido con `typeof window !== 'undefined'` y ejecutarse solo en cliente.