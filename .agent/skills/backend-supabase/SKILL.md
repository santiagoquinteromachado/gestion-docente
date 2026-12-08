---
name: backend-supabase
description: Esquema relacional PostgreSQL en Supabase, patron de repositorios Vertical Slice, cola offline con proteccion SSR y esquemas Zod.
---

# SKILL: Backend Supabase + Vertical Slice

## 1. Esquema Relacional Vigente (`supabase/schema.sql`)
Ya desplegado en Supabase Cloud con RLS activo (`auth.uid() = docente_id`) en las 6 tablas:

- **ENUMs:**
  - `estado_asistencia`: `'PRESENTE' | 'AUSENTE' | 'TARDANZA' | 'EXCUSA'`
  - `categoria_observacion`: `'TAREA' | 'CONVIVENCIA' | 'PARTICIPACION' | 'ACADEMICO' | 'OTRO'`
- **Consola (Fija por año):**
  - `grupos`: `id, docente_id, nombre, anio_lectivo, created_at` — `UNIQUE(docente_id, nombre, anio_lectivo)`
  - `estudiantes`: `id, docente_id, grupo_id, numero_lista, nombre_completo, activo, created_at` — `UNIQUE(grupo_id, numero_lista)`
- **Cartuchos (Materias intercambiables):**
  - `carga_academica`: `id, docente_id, grupo_id, materia, color_hex, activa, created_at` (si cambia la materia, pasa a `activa = false`; nunca se borra)
- **Operación Diaria:**
  - `asistencias`: `id, docente_id, asignacion_id, estudiante_id, fecha, estado, observacion_excusa, created_at, updated_at` — `UNIQUE(asignacion_id, estudiante_id, fecha)` (asistencia por excepción: solo se guardan novedades)
  - `observaciones`: `id, docente_id, asignacion_id, estudiante_id, fecha, categoria, nota_rapida, detalle_formal, revisada_en_pc, anulada, motivo_anulacion, created_at` (soft delete con `anulada = true`)
  - `planeaciones`: `id, docente_id, asignacion_id, fecha_clase, tema, objetivo_pedagogico, justificacion_ia, recursos_urls (JSONB), ejecutada, created_at`

## 2. Patrón de Repositorio (Inyección de Cliente)
```typescript
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/supabase/types';

export function createAsistenciaRepository(supabase: SupabaseClient<Database>) {
  return {
    async upsertAsistencia(payload: Database['public']['Tables']['asistencias']['Insert']) {
      const { data, error } = await supabase
        .from('asistencias')
        .upsert(payload, { onConflict: 'asignacion_id,estudiante_id,fecha' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
  };
}
```
- El `docente_id` siempre se obtiene en el servicio desde `supabase.auth.getUser()`, nunca desde el formulario.

## 3. Contrato `offlineQueue` (`src/shared/supabase/offlineQueue.ts`)
```typescript
export type QueueOp = {
  id: string;
  table: 'asistencias' | 'observaciones' | 'planeaciones';
  op: 'upsert' | 'insert' | 'update';
  payload: Record<string, unknown>;
  onConflict?: string;
  createdAt: number;
};

export interface OfflineQueue {
  enqueue(op: Omit<QueueOp, 'id' | 'createdAt'>): Promise<void>;
  flush(): Promise<{ ok: number; failed: number }>;
  getPendingCount(): Promise<number>;
  onStatusChange(cb: (count: number) => void): () => void;
  clear(): Promise<void>;
}
```
*Regla SSR:* Verifica siempre `typeof window !== 'undefined'` antes de acceder a `navigator.onLine`, `localStorage` o `indexedDB`.

## 4. Esquemas Zod Base
- **Pegado inteligente (`src/features/carga-academica/schemas/importar-estudiantes.schema.ts`):**
  - `numero_lista`: entero positivo.
  - `nombre_completo`: string trim, mínimo 3 caracteres.
  - `ListaImportacionSchema`: arreglo no vacío de estudiantes válidos.
- **Observación (`src/features/observador/schemas/observacion.schema.ts`):**
  - `asignacion_id` y `estudiante_id`: UUID válido.
  - `fecha`: regex `^\d{4}-\d{2}-\d{2}$`.
  - `categoria`: enum de las 5 categorías de DB.
  - `nota_rapida`: string trim mínimo 5 caracteres.

  