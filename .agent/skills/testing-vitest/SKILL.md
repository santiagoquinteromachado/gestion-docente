---
name: testing-vitest
description: Configuracion de Vitest con jsdom y alias de rutas, pruebas de esquemas Zod, parser de pegado inteligente y cola offline.
---

# SKILL: Pruebas Unitarias con Vitest y Zod



## 1. Configuración (`vitest.config.ts`)
- Configura el alias `@` apuntando a `./src` (usando `path.resolve(__dirname, './src')`) para que las importaciones `@/features/...` y `@/shared/...` funcionen en Vitest.
- Usa `environment: 'jsdom'` para probar código que interactúe con `window`, `localStorage` o `navigator.onLine`.

## 2. Principios de Pruebas
- Escribe tests desde los requisitos de la especificación, nunca copiando errores del código de producción.
- Ubica cada archivo junto a su módulo (`*.test.ts`).
- Mockea el cliente de Supabase con `vi.fn()` inyectándolo en las factory functions de los repositorios.

## 3. Casos Borde Obligatorios
- **Parser de pegado inteligente:**
  - Lista con líneas vacías al inicio, medio y final.
  - Nombres con espacios múltiples y tabulaciones copiadas de Excel (ej. `"1\tSofía Martínez"` o `"  Juan Pérez  "`).
  - Nombres inválidos (< 3 caracteres) detectados por `ListaImportacionSchema`.
  - Entrada completamente vacía rechazada.
- **Esquemas Zod:** UUID malformado, fecha fuera de `YYYY-MM-DD`, categoría fuera del ENUM, texto menor al mínimo.
- **Cola Offline (`offlineQueue`):** Encolado cuando `navigator.onLine === false`, conteo de pendientes, `clear()` en logout e idempotencia al ejecutar `flush()`.