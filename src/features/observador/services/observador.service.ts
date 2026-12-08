import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createCargaRepository } from '@/features/carga-academica/repositories/carga.repository';
import { createEstudiantesRepository } from '@/features/carga-academica/repositories/estudiantes.repository';
import { generarTextoGemini } from '@/shared/ai/geminiClient';
import {
  MARCADOR_ESTUDIANTE,
  sanitizarPiiEstudiante,
} from '@/shared/ai/sanitizarPiiEstudiante';
import {
  offlineQueue,
  type OfflineQueue,
} from '@/shared/supabase/offlineQueue';
import { DomainError } from '@/shared/errors/DomainError';
import type {
  CategoriaObservacion,
  Database,
} from '@/shared/supabase/types';
import { obtenerFechaAulaHoy } from '@/shared/utils/fechaAula';
import {
  FechaAulaSchema,
  parseOrThrow,
  requireDocenteId,
} from '@/shared/utils/serviceHelpers';
import {
  createObservadorRepository,
  type ObservacionBandejaRow,
  type ObservacionRow,
} from '../repositories/observador.repository';
import {
  AnularObservacionSchema,
  FiltroBandejaObservacionesSchema,
  ObservacionSchema,
  RevisarObservacionPcSchema,
  SugerirDetalleFormalIaSchema,
} from '../schemas/observacion.schema';

const AsignacionIdSchema = z.uuid(
  'El identificador de la asignación no es válido.',
);

function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Filtra observaciones de la bandeja PC en memoria por asignación, categoría y texto.
 */
export function filtrarObservacionesBandeja(
  observaciones: ReadonlyArray<ObservacionBandejaRow>,
  filtros: {
    asignacionId?: string;
    categoria?: CategoriaObservacion | 'TODAS';
    busqueda?: string;
  },
): ObservacionBandejaRow[] {
  const termino = filtros.busqueda
    ? normalizarTextoBusqueda(filtros.busqueda)
    : '';

  return observaciones.filter((obs) => {
    if (filtros.asignacionId && obs.asignacion_id !== filtros.asignacionId) {
      return false;
    }

    if (
      filtros.categoria &&
      filtros.categoria !== 'TODAS' &&
      obs.categoria !== filtros.categoria
    ) {
      return false;
    }

    if (termino.length > 0) {
      const nombreEstudiante = normalizarTextoBusqueda(
        obs.estudiante?.nombre_completo ?? '',
      );
      const notaRapida = normalizarTextoBusqueda(obs.nota_rapida);
      const detalleFormal = normalizarTextoBusqueda(obs.detalle_formal ?? '');

      if (
        !nombreEstudiante.includes(termino) &&
        !notaRapida.includes(termino) &&
        !detalleFormal.includes(termino)
      ) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Valida y encola una observación rápida offline generando UUID optimista si falta.
 */
export async function encolarObservacionRapidaOffline(
  input: unknown,
  queue: OfflineQueue = offlineQueue,
): Promise<string | null> {
  const datos = parseOrThrow(ObservacionSchema, input);

  if (typeof window === 'undefined') {
    return null;
  }

  const id = datos.id ?? crypto.randomUUID();

  await queue.enqueue({
    table: 'observaciones',
    op: 'insert',
    payload: {
      id,
      asignacion_id: datos.asignacion_id,
      estudiante_id: datos.estudiante_id,
      fecha: datos.fecha,
      categoria: datos.categoria,
      nota_rapida: datos.nota_rapida,
      revisada_en_pc: false,
      anulada: false,
    },
  });

  return id;
}

/**
 * Valida y encola la anulación lógica (soft delete) de una observación en la cola offline.
 */
export async function encolarAnulacionObservacionOffline(
  input: unknown,
  queue: OfflineQueue = offlineQueue,
): Promise<boolean> {
  const datos = parseOrThrow(AnularObservacionSchema, input);

  if (typeof window === 'undefined') {
    return false;
  }

  await queue.enqueue({
    table: 'observaciones',
    op: 'update',
    payload: {
      id: datos.id,
      anulada: true,
      motivo_anulacion: datos.motivo_anulacion,
    },
  });

  return true;
}

export function createObservadorService(supabase: SupabaseClient<Database>) {
  const cargaRepo = createCargaRepository(supabase);
  const estudiantesRepo = createEstudiantesRepository(supabase);
  const observadorRepo = createObservadorRepository(supabase);

  return {
    async listarObservacionesDelDia(
      asignacionId: string,
      fecha?: string,
    ): Promise<ObservacionRow[]> {
      const asignacionIdValido = parseOrThrow(AsignacionIdSchema, asignacionId);
      const fechaOperativa =
        fecha !== undefined
          ? parseOrThrow(FechaAulaSchema, fecha)
          : obtenerFechaAulaHoy();
      const docenteId = await requireDocenteId(supabase);

      const carga = await cargaRepo.findById(asignacionIdValido, docenteId);
      if (!carga) {
        throw new DomainError(
          'La asignación académica no existe o no pertenece al docente.',
          'NOT_FOUND',
        );
      }

      return observadorRepo.listarPorAsignacionYFecha(
        asignacionIdValido,
        docenteId,
        fechaOperativa,
      );
    },

    async crearObservacionRapida(input: unknown): Promise<ObservacionRow> {
      const datos = parseOrThrow(ObservacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const carga = await cargaRepo.findById(datos.asignacion_id, docenteId);
      if (!carga) {
        throw new DomainError(
          'La asignación académica no existe o no pertenece al docente.',
          'NOT_FOUND',
        );
      }

      const estudiantesGrupo = await estudiantesRepo.listByGrupo(
        carga.grupo_id,
        docenteId,
        { soloActivos: true },
      );

      const perteneceAlGrupo = estudiantesGrupo.some(
        (estudiante) => estudiante.id === datos.estudiante_id,
      );
      if (!perteneceAlGrupo) {
        throw new DomainError(
          'El estudiante no pertenece al grupo de esta asignación.',
          'FORBIDDEN',
        );
      }

      return observadorRepo.crearRapida({
        ...(datos.id ? { id: datos.id } : {}),
        docente_id: docenteId,
        asignacion_id: datos.asignacion_id,
        estudiante_id: datos.estudiante_id,
        fecha: datos.fecha,
        categoria: datos.categoria,
        nota_rapida: datos.nota_rapida,
        revisada_en_pc: false,
        anulada: false,
      });
    },

    async anularObservacion(input: unknown): Promise<ObservacionRow> {
      const datos = parseOrThrow(AnularObservacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const existente = await observadorRepo.findById(datos.id, docenteId);
      if (!existente) {
        throw new DomainError(
          'La observación no existe o no pertenece al docente.',
          'NOT_FOUND',
        );
      }

      return observadorRepo.anular(
        datos.id,
        docenteId,
        datos.motivo_anulacion,
      );
    },

    async obtenerBandejaObservaciones(filtrosInput?: unknown): Promise<{
      observaciones: ObservacionBandejaRow[];
      totalPendientes: number;
    }> {
      const filtros = parseOrThrow(
        FiltroBandejaObservacionesSchema,
        filtrosInput ?? {},
      );
      const docenteId = await requireDocenteId(supabase);

      const [observaciones, totalPendientes] = await Promise.all([
        observadorRepo.listarBandejaDocente(docenteId, {
          soloPendientes: filtros.solo_pendientes,
          asignacionId: filtros.asignacion_id,
        }),
        observadorRepo.contarPendientesRevision(docenteId),
      ]);

      return {
        observaciones,
        totalPendientes,
      };
    },

    async revisarObservacionEnPc(input: unknown): Promise<ObservacionRow> {
      const datos = parseOrThrow(RevisarObservacionPcSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const existente = await observadorRepo.findById(datos.id, docenteId);
      if (!existente) {
        throw new DomainError(
          'La observación no existe o no pertenece al docente.',
          'NOT_FOUND',
        );
      }

      if (existente.anulada) {
        throw new DomainError(
          'No se puede revisar una observación anulada.',
          'DOMAIN_RULE',
        );
      }

      return observadorRepo.actualizarRevisionPc(datos.id, docenteId, {
        detalle_formal: datos.detalle_formal,
        revisada_en_pc: datos.revisada_en_pc,
        ...(datos.categoria !== undefined
          ? { categoria: datos.categoria }
          : {}),
      });
    },

    async sugerirDetalleFormalConIa(
      input: unknown,
      aiDeps?: { generarTexto?: typeof generarTextoGemini },
    ): Promise<{ sugerencia: string }> {
      const datos = parseOrThrow(SugerirDetalleFormalIaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const observacion = await observadorRepo.findByIdConContexto(
        datos.id,
        docenteId,
      );
      if (!observacion) {
        throw new DomainError(
          'La observación no existe o no pertenece al docente.',
          'NOT_FOUND',
        );
      }

      if (observacion.anulada) {
        throw new DomainError(
          'No se puede generar redacción para una observación anulada.',
          'DOMAIN_RULE',
        );
      }

      const nombreEstudiante = observacion.estudiante?.nombre_completo;
      const notaSaneadaRaw = sanitizarPiiEstudiante(
        observacion.nota_rapida,
        nombreEstudiante,
      );
      const notaSaneada =
        notaSaneadaRaw.length >= 3
          ? notaSaneadaRaw
          : `Registro realizado sobre ${MARCADOR_ESTUDIANTE}.`;

      const borradorSaneado = datos.borrador_actual
        ? sanitizarPiiEstudiante(datos.borrador_actual, nombreEstudiante)
        : '';

      const categoriaEfectiva = datos.categoria ?? observacion.categoria;
      const materia = observacion.carga?.materia ?? 'Área académica';
      const grado = observacion.carga?.grupo?.nombre ?? 'Primaria';
      const fecha = observacion.fecha;

      const systemInstruction = [
        'Eres un asistente de redacción pedagógica para docentes de educación primaria en Colombia.',
        'Transforma una nota rápida de aula en un registro formal, objetivo, respetuoso y constructivo para el observador institucional del estudiante.',
        `Redacta en tercera persona refiriéndote exclusivamente como "${MARCADOR_ESTUDIANTE}", sin usar nombres propios, números de lista ni datos personales.`,
        'No inventes hechos, diagnósticos clínicos ni sanciones que no aparezcan en la nota.',
        'Entrega únicamente el texto formal sugerido en 1 o 2 párrafos claros para revisión humana del docente.',
      ].join(' ');

      const userPromptLineas = [
        `Categoría: ${categoriaEfectiva}`,
        `Área / Materia: ${materia}`,
        `Grado: ${grado}`,
        `Fecha: ${fecha}`,
        `Nota rápida de aula (anonimizada): ${notaSaneada}`,
      ];

      if (borradorSaneado.length > 0) {
        userPromptLineas.push(
          `Borrador actual del docente (anonimizado): ${borradorSaneado}`,
        );
      }

      const generarTexto = aiDeps?.generarTexto ?? generarTextoGemini;
      const texto = await generarTexto({
        systemInstruction,
        userPrompt: userPromptLineas.join('\n'),
        temperature: 0.3,
        maxOutputTokens: 450,
      });

      return {
        sugerencia: texto.slice(0, 2000).trim(),
      };
    },
  };
}
