import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/shared/supabase/types';
import {
  createCargaRepository,
  type CargaAcademicaRow,
  type CargaConGrupo,
} from '../repositories/carga.repository';
import {
  createEstudiantesRepository,
  type EstudianteRow,
} from '../repositories/estudiantes.repository';
import {
  createGruposRepository,
  type GrupoRow,
} from '../repositories/grupos.repository';
import {
  CambiarEstadoCargaSchema,
  CargaAcademicaSchema,
} from '../schemas/carga.schema';
import { GrupoSchema } from '../schemas/grupo.schema';
import { ImportarEstudiantesPayloadSchema } from '../schemas/importar-estudiantes.schema';

export type ResumenDashboardS1 = {
  docenteId: string;
  grupos: GrupoRow[];
  cargas: CargaConGrupo[];
  conteoEstudiantesPorGrupo: Record<string, number>;
};

const GrupoIdSchema = z.uuid('El identificador del grupo no es válido.');

function formatZodIssues(error: z.ZodError): string {
  return error.issues.map((issue) => issue.message).join(' ');
}

function parseOrThrow<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown,
): z.infer<TSchema> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new Error(formatZodIssues(parsed.error));
  }
  return parsed.data;
}

async function requireDocenteId(
  supabase: SupabaseClient<Database>,
): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error('Sesión no válida o expirada. Inicia sesión nuevamente.');
  }

  return user.id;
}

export function createCargaAcademicaService(
  supabase: SupabaseClient<Database>,
) {
  const gruposRepo = createGruposRepository(supabase);
  const cargaRepo = createCargaRepository(supabase);
  const estudiantesRepo = createEstudiantesRepository(supabase);

  async function assertGrupoDelDocente(
    grupoId: string,
    docenteId: string,
  ): Promise<GrupoRow> {
    const grupo = await gruposRepo.findById(grupoId);
    if (!grupo || grupo.docente_id !== docenteId) {
      throw new Error('El grupo no existe o no pertenece al docente.');
    }
    return grupo;
  }

  return {
    async obtenerResumenDashboard(): Promise<ResumenDashboardS1> {
      const docenteId = await requireDocenteId(supabase);

      const [grupos, cargas] = await Promise.all([
        gruposRepo.listByDocente(docenteId),
        cargaRepo.listByDocente(docenteId),
      ]);

      const grupoIds = grupos.map((grupo) => grupo.id);
      const conteoEstudiantesPorGrupo =
        await estudiantesRepo.countByGrupoIds(grupoIds);

      return {
        docenteId,
        grupos,
        cargas,
        conteoEstudiantesPorGrupo,
      };
    },

    async crearGrupo(input: unknown): Promise<GrupoRow> {
      const datos = parseOrThrow(GrupoSchema, input);
      const docenteId = await requireDocenteId(supabase);

      return gruposRepo.create({
        docente_id: docenteId,
        nombre: datos.nombre,
        anio_lectivo: datos.anio_lectivo,
      });
    },

    async crearCargaAcademica(input: unknown): Promise<CargaAcademicaRow> {
      const datos = parseOrThrow(CargaAcademicaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertGrupoDelDocente(datos.grupo_id, docenteId);

      return cargaRepo.create({
        docente_id: docenteId,
        grupo_id: datos.grupo_id,
        materia: datos.materia,
        color_hex: datos.color_hex,
      });
    },

    async cambiarEstadoCarga(input: unknown): Promise<CargaAcademicaRow> {
      const datos = parseOrThrow(CambiarEstadoCargaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const carga = await cargaRepo.findById(datos.id);
      if (!carga || carga.docente_id !== docenteId) {
        throw new Error('La materia no existe o no pertenece al docente.');
      }

      return cargaRepo.setActiva(datos.id, datos.activa);
    },

    async importarEstudiantes(input: unknown): Promise<EstudianteRow[]> {
      const datos = parseOrThrow(ImportarEstudiantesPayloadSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertGrupoDelDocente(datos.grupo_id, docenteId);

      const filas = datos.estudiantes.map((estudiante) => ({
        docente_id: docenteId,
        grupo_id: datos.grupo_id,
        numero_lista: estudiante.numero_lista,
        nombre_completo: estudiante.nombre_completo,
        activo: true,
      }));

      return estudiantesRepo.upsertMany(filas);
    },

    async listarEstudiantesDeGrupo(grupoId: string): Promise<EstudianteRow[]> {
      const idValido = parseOrThrow(GrupoIdSchema, grupoId);
      const docenteId = await requireDocenteId(supabase);

      await assertGrupoDelDocente(idValido, docenteId);

      return estudiantesRepo.listByGrupo(idValido);
    },
  };
}
