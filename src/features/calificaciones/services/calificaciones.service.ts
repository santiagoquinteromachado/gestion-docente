import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import {
  createCargaRepository,
  type CargaConGrupo,
} from '@/features/carga-academica/repositories/carga.repository';
import {
  createEstudiantesRepository,
  type EstudianteRow,
} from '@/features/carga-academica/repositories/estudiantes.repository';
import { DomainError } from '@/shared/errors/DomainError';
import type { Database } from '@/shared/supabase/types';
import { parseOrThrow, requireDocenteId } from '@/shared/utils/serviceHelpers';
import {
  createCalificacionesRepository,
  type ActividadEvaluativaRow,
  type CalificacionRow,
} from '../repositories/calificaciones.repository';
import {
  ActualizarActividadSchema,
  CANTIDAD_PERIODOS_DEFAULT,
  ConfiguracionAcademicaSchema,
  ConsultarPlanillaPeriodoSchema,
  CrearActividadSchema,
  EliminarActividadSchema,
  EliminarCalificacionSchema,
  NOTA_APROBATORIA_DEFAULT,
  RegistrarCalificacionSchema,
  RegistrarCalificacionesLoteSchema,
  type CantidadPeriodos,
} from '../schemas/calificaciones.schema';
import {
  calcularResumenMateriaPeriodo,
  redondearUnDecimal,
  validarTopePorcentaje,
  type ResumenMateriaPeriodo,
} from './calculoNotas';

export type ConfiguracionAcademicaResult = {
  cantidad_periodos: CantidadPeriodos;
  nota_aprobatoria: number;
};

export type PlanillaPeriodoResult = {
  configuracion: ConfiguracionAcademicaResult;
  carga: CargaConGrupo;
  periodo: number;
  estudiantes: EstudianteRow[];
  actividades: ActividadEvaluativaRow[];
  calificaciones: CalificacionRow[];
  resumen: ResumenMateriaPeriodo;
};

export type ResumenDashboardAsignacion = {
  periodoActivo: number;
  totalActividades: number;
  porcentajeConfigurado: number;
  promedioGeneral: number | null;
  notaAprobatoria: number;
};

const AsignacionIdsSchema = z.array(
  z.uuid('El identificador de la asignación no es válido.'),
);

const MENSAJE_MIGRACION_PENDIENTE =
  'Falta ejecutar la migración de calificaciones en Supabase Cloud.';

/**
 * Detecta errores de PostgREST/PostgreSQL cuando las tablas de calificaciones aún no han sido migradas.
 */
export function esErrorTablaNoMigrada(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }

  const codigo = (error as { code?: unknown }).code;
  return codigo === '42P01' || codigo === 'PGRST205';
}

function crearConfiguracionDefault(): ConfiguracionAcademicaResult {
  return {
    cantidad_periodos: CANTIDAD_PERIODOS_DEFAULT,
    nota_aprobatoria: NOTA_APROBATORIA_DEFAULT,
  };
}

function normalizarCantidadPeriodos(valor: number): CantidadPeriodos {
  return valor === 4 ? 4 : 3;
}

export function createCalificacionesService(
  supabase: SupabaseClient<Database>,
) {
  const repo = createCalificacionesRepository(supabase);
  const cargaRepo = createCargaRepository(supabase);
  const estudiantesRepo = createEstudiantesRepository(supabase);

  async function obtenerConfiguracionPorDocente(
    docenteId: string,
  ): Promise<ConfiguracionAcademicaResult> {
    try {
      const fila = await repo.obtenerConfiguracionAcademica(docenteId);
      if (!fila) {
        return crearConfiguracionDefault();
      }
      return {
        cantidad_periodos: normalizarCantidadPeriodos(fila.cantidad_periodos),
        nota_aprobatoria: Number(fila.nota_aprobatoria),
      };
    } catch (error) {
      if (esErrorTablaNoMigrada(error)) {
        return crearConfiguracionDefault();
      }
      throw error;
    }
  }

  async function assertAsignacionDelDocente(
    asignacionId: string,
    docenteId: string,
  ) {
    const carga = await cargaRepo.findById(asignacionId, docenteId);
    if (!carga) {
      throw new DomainError(
        'La asignación académica no existe o no pertenece al docente.',
        'NOT_FOUND',
      );
    }
    return carga;
  }

  async function assertActividadDelDocente(
    actividadId: string,
    docenteId: string,
  ): Promise<ActividadEvaluativaRow> {
    let actividad: ActividadEvaluativaRow | null;
    try {
      actividad = await repo.findActividadById(actividadId, docenteId);
    } catch (error) {
      if (esErrorTablaNoMigrada(error)) {
        throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
      }
      throw error;
    }

    if (!actividad) {
      throw new DomainError(
        'La actividad evaluativa no existe o no pertenece al docente.',
        'NOT_FOUND',
      );
    }
    return actividad;
  }

  return {
    async obtenerConfiguracionAcademica(): Promise<ConfiguracionAcademicaResult> {
      const docenteId = await requireDocenteId(supabase);
      return obtenerConfiguracionPorDocente(docenteId);
    },

    async guardarConfiguracionAcademica(
      input: unknown,
    ): Promise<ConfiguracionAcademicaResult> {
      const datos = parseOrThrow(ConfiguracionAcademicaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      try {
        const guardada = await repo.upsertConfiguracionAcademica({
          docente_id: docenteId,
          cantidad_periodos: datos.cantidad_periodos,
          nota_aprobatoria: redondearUnDecimal(datos.nota_aprobatoria),
          updated_at: new Date().toISOString(),
        });

        return {
          cantidad_periodos: normalizarCantidadPeriodos(
            guardada.cantidad_periodos,
          ),
          nota_aprobatoria: Number(guardada.nota_aprobatoria),
        };
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async obtenerPlanillaPeriodo(
      asignacionId: unknown,
      periodo: unknown,
    ): Promise<PlanillaPeriodoResult> {
      const datos = parseOrThrow(ConsultarPlanillaPeriodoSchema, {
        asignacion_id: asignacionId,
        periodo,
      });
      const docenteId = await requireDocenteId(supabase);

      const carga = await cargaRepo.findByIdWithGrupo(
        datos.asignacion_id,
        docenteId,
      );
      if (!carga) {
        throw new DomainError(
          'La asignación académica no existe o no pertenece al docente.',
          'NOT_FOUND',
        );
      }

      try {
        const [configuracion, estudiantes, actividades] = await Promise.all([
          obtenerConfiguracionPorDocente(docenteId),
          estudiantesRepo.listByGrupo(carga.grupo_id, docenteId, {
            soloActivos: true,
          }),
          repo.listarActividadesPorAsignacionYPeriodo(
            datos.asignacion_id,
            docenteId,
            datos.periodo,
          ),
        ]);

        const calificaciones =
          actividades.length === 0
            ? []
            : await repo.listarCalificacionesPorActividades(
                actividades.map((actividad) => actividad.id),
                docenteId,
              );

        const resumen = calcularResumenMateriaPeriodo({
          estudiantesIds: estudiantes.map((estudiante) => estudiante.id),
          actividades,
          calificaciones,
          notaAprobatoria: configuracion.nota_aprobatoria,
        });

        return {
          configuracion,
          carga,
          periodo: datos.periodo,
          estudiantes,
          actividades,
          calificaciones,
          resumen,
        };
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async crearActividadEvaluativa(
      input: unknown,
    ): Promise<ActividadEvaluativaRow> {
      const datos = parseOrThrow(CrearActividadSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertAsignacionDelDocente(datos.asignacion_id, docenteId);
      const config = await obtenerConfiguracionPorDocente(docenteId);

      if (datos.periodo > config.cantidad_periodos) {
        throw new DomainError(
          `El periodo ${datos.periodo} supera los ${config.cantidad_periodos} periodos configurados.`,
          'VALIDATION_ERROR',
        );
      }

      try {
        const existentes = await repo.listarActividadesPorAsignacionYPeriodo(
          datos.asignacion_id,
          docenteId,
          datos.periodo,
        );

        const validacion = validarTopePorcentaje(existentes, datos.porcentaje);
        if (validacion.excede) {
          throw new DomainError(
            `La suma de porcentajes (${validacion.totalResultante}%) supera el 100% del periodo. Disponible: ${validacion.disponible}%.`,
            'VALIDATION_ERROR',
          );
        }

        return await repo.crearActividad({
          docente_id: docenteId,
          asignacion_id: datos.asignacion_id,
          periodo: datos.periodo,
          nombre: datos.nombre,
          porcentaje: datos.porcentaje,
          fecha: datos.fecha,
        });
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async actualizarActividadEvaluativa(
      input: unknown,
    ): Promise<ActividadEvaluativaRow> {
      const datos = parseOrThrow(ActualizarActividadSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const actividadActual = await assertActividadDelDocente(
        datos.id,
        docenteId,
      );
      const config = await obtenerConfiguracionPorDocente(docenteId);

      if (datos.periodo > config.cantidad_periodos) {
        throw new DomainError(
          `El periodo ${datos.periodo} supera los ${config.cantidad_periodos} periodos configurados.`,
          'VALIDATION_ERROR',
        );
      }

      try {
        const existentes = await repo.listarActividadesPorAsignacionYPeriodo(
          actividadActual.asignacion_id,
          docenteId,
          datos.periodo,
        );

        const validacion = validarTopePorcentaje(
          existentes,
          datos.porcentaje,
          datos.id,
        );
        if (validacion.excede) {
          throw new DomainError(
            `La suma de porcentajes (${validacion.totalResultante}%) supera el 100% del periodo. Disponible: ${validacion.disponible}%.`,
            'VALIDATION_ERROR',
          );
        }

        return await repo.actualizarActividad(datos.id, docenteId, {
          periodo: datos.periodo,
          nombre: datos.nombre,
          porcentaje: datos.porcentaje,
          fecha: datos.fecha,
        });
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async eliminarActividadEvaluativa(input: unknown): Promise<void> {
      const datos = parseOrThrow(EliminarActividadSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertActividadDelDocente(datos.id, docenteId);

      try {
        await repo.eliminarActividad(datos.id, docenteId);
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async registrarCalificacion(input: unknown): Promise<CalificacionRow> {
      const datos = parseOrThrow(RegistrarCalificacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const actividad = await assertActividadDelDocente(
        datos.actividad_id,
        docenteId,
      );
      const carga = await assertAsignacionDelDocente(
        actividad.asignacion_id,
        docenteId,
      );

      const estudiantesActivos = await estudiantesRepo.listByGrupo(
        carga.grupo_id,
        docenteId,
        { soloActivos: true },
      );

      const perteneceAlGrupo = estudiantesActivos.some(
        (estudiante) => estudiante.id === datos.estudiante_id,
      );
      if (!perteneceAlGrupo) {
        throw new DomainError(
          'El estudiante no pertenece al grupo activo de esta materia.',
          'FORBIDDEN',
        );
      }

      try {
        return await repo.upsertCalificacion({
          docente_id: docenteId,
          actividad_id: datos.actividad_id,
          estudiante_id: datos.estudiante_id,
          nota: redondearUnDecimal(datos.nota),
          updated_at: new Date().toISOString(),
        });
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async registrarCalificacionesLote(
      input: unknown,
    ): Promise<CalificacionRow[]> {
      const datos = parseOrThrow(RegistrarCalificacionesLoteSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const actividad = await assertActividadDelDocente(
        datos.actividad_id,
        docenteId,
      );
      const carga = await assertAsignacionDelDocente(
        actividad.asignacion_id,
        docenteId,
      );

      const estudiantesActivos = await estudiantesRepo.listByGrupo(
        carga.grupo_id,
        docenteId,
        { soloActivos: true },
      );
      const idsActivos = new Set(
        estudiantesActivos.map((estudiante) => estudiante.id),
      );

      const notasPorEstudiante = new Map<string, number>();
      for (const item of datos.calificaciones) {
        if (!idsActivos.has(item.estudiante_id)) {
          throw new DomainError(
            'Uno o más estudiantes no pertenecen al grupo activo de esta materia.',
            'FORBIDDEN',
          );
        }
        notasPorEstudiante.set(
          item.estudiante_id,
          redondearUnDecimal(item.nota),
        );
      }

      const ahora = new Date().toISOString();
      const payloads = Array.from(notasPorEstudiante.entries()).map(
        ([estudianteId, nota]) => ({
          docente_id: docenteId,
          actividad_id: datos.actividad_id,
          estudiante_id: estudianteId,
          nota,
          updated_at: ahora,
        }),
      );

      try {
        return await repo.upsertCalificacionesLote(payloads);
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async eliminarCalificacion(input: unknown): Promise<void> {
      const datos = parseOrThrow(EliminarCalificacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertActividadDelDocente(datos.actividad_id, docenteId);

      try {
        await repo.eliminarCalificacion(
          datos.actividad_id,
          datos.estudiante_id,
          docenteId,
        );
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          throw new DomainError(MENSAJE_MIGRACION_PENDIENTE, 'DOMAIN_RULE');
        }
        throw error;
      }
    },

    async obtenerResumenDashboardPorAsignacion(
      asignacionIds: ReadonlyArray<string>,
    ): Promise<Record<string, ResumenDashboardAsignacion>> {
      const docenteId = await requireDocenteId(supabase);

      if (asignacionIds.length === 0) {
        return {};
      }

      const idsValidos = parseOrThrow(AsignacionIdsSchema, asignacionIds);

      try {
        const [config, actividades] = await Promise.all([
          obtenerConfiguracionPorDocente(docenteId),
          repo.listarActividadesPorDocente(docenteId, idsValidos),
        ]);

        if (actividades.length === 0) {
          return {};
        }

        const actividadesPorAsignacion = new Map<
          string,
          ActividadEvaluativaRow[]
        >();
        for (const actividad of actividades) {
          const lista = actividadesPorAsignacion.get(actividad.asignacion_id);
          if (lista) {
            lista.push(actividad);
          } else {
            actividadesPorAsignacion.set(actividad.asignacion_id, [actividad]);
          }
        }

        const actividadesActivasPorAsignacion = new Map<
          string,
          { periodoActivo: number; actividades: ActividadEvaluativaRow[] }
        >();
        const idsActividadesActivas: string[] = [];

        for (const [asignacionId, lista] of actividadesPorAsignacion.entries()) {
          const periodoActivo = Math.max(
            ...lista.map((actividad) => actividad.periodo),
          );
          const actividadesPeriodo = lista.filter(
            (actividad) => actividad.periodo === periodoActivo,
          );
          actividadesActivasPorAsignacion.set(asignacionId, {
            periodoActivo,
            actividades: actividadesPeriodo,
          });
          for (const actividad of actividadesPeriodo) {
            idsActividadesActivas.push(actividad.id);
          }
        }

        const calificaciones = await repo.listarCalificacionesPorActividades(
          idsActividadesActivas,
          docenteId,
        );

        const calificacionesPorActividad = new Map<string, CalificacionRow[]>();
        for (const calificacion of calificaciones) {
          const lista = calificacionesPorActividad.get(
            calificacion.actividad_id,
          );
          if (lista) {
            lista.push(calificacion);
          } else {
            calificacionesPorActividad.set(calificacion.actividad_id, [
              calificacion,
            ]);
          }
        }

        const resultado: Record<string, ResumenDashboardAsignacion> = {};

        for (const [
          asignacionId,
          bloque,
        ] of actividadesActivasPorAsignacion.entries()) {
          const calificacionesAsignacion: CalificacionRow[] = [];
          const estudiantesConNotaIds = new Set<string>();

          for (const actividad of bloque.actividades) {
            const notasActividad =
              calificacionesPorActividad.get(actividad.id) ?? [];
            for (const nota of notasActividad) {
              calificacionesAsignacion.push(nota);
              estudiantesConNotaIds.add(nota.estudiante_id);
            }
          }

          const resumen = calcularResumenMateriaPeriodo({
            estudiantesIds: Array.from(estudiantesConNotaIds),
            actividades: bloque.actividades,
            calificaciones: calificacionesAsignacion,
            notaAprobatoria: config.nota_aprobatoria,
          });

          resultado[asignacionId] = {
            periodoActivo: bloque.periodoActivo,
            totalActividades: resumen.totalActividades,
            porcentajeConfigurado: resumen.porcentajeConfigurado,
            promedioGeneral: resumen.promedioGeneral,
            notaAprobatoria: config.nota_aprobatoria,
          };
        }

        return resultado;
      } catch (error) {
        if (esErrorTablaNoMigrada(error)) {
          return {};
        }
        throw error;
      }
    },
  };
}
