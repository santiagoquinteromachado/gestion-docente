import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createCargaRepository } from '@/features/carga-academica/repositories/carga.repository';
import { generarTextoGemini } from '@/shared/ai/geminiClient';
import { DomainError } from '@/shared/errors/DomainError';
import {
  offlineQueue,
  type OfflineQueue,
} from '@/shared/supabase/offlineQueue';
import type { Database, Json } from '@/shared/supabase/types';
import { parseOrThrow, requireDocenteId } from '@/shared/utils/serviceHelpers';
import {
  createPlaneacionRepository,
  type PlaneacionConCarga,
  type PlaneacionRow,
} from '../repositories/planeacion.repository';
import {
  ActualizarPlaneacionSchema,
  BUCKET_GUIAS,
  CambiarEjecucionPlaneacionSchema,
  CrearPlaneacionSchema,
  EliminarGuiaPlaneacionSchema,
  EliminarPlaneacionSchema,
  GenerarJustificacionIaSchema,
  MAX_TAMANO_GUIA_BYTES,
  ObtenerUrlFirmadaGuiaSchema,
  esRecursoStorageGuia,
  normalizarRecursosUrls,
  type RecursoStorageGuia,
} from '../schemas/planeacion.schema';
import {
  SIGNED_URL_TTL_SEGUNDOS,
  construirRutaGuiaStorage,
  perteneceRutaGuiaADocente,
  validarArchivoGuia,
  validarFirmaBinariaGuia,
  validarPropiedadRutaGuia,
} from './guiasStorage';

const AsignacionIdSchema = z.uuid(
  'El identificador de la asignación no es válido.',
);
const PlaneacionIdSchema = z.uuid(
  'El identificador de la planeación no es válido.',
);

function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export type EstadoFiltroPlaneacion = 'TODAS' | 'PENDIENTES' | 'EJECUTADAS';

export type ConteosPlaneaciones = {
  total: number;
  pendientes: number;
  ejecutadas: number;
};

export type SubirGuiaPlaneacionInput = {
  planeacionId: string;
  archivo: {
    nombre: string;
    mimeType: string;
    tamanoBytes: number;
    bytes: ArrayBuffer | Uint8Array;
  };
};

/**
 * Filtra planeaciones en memoria por asignación, búsqueda textual y estado de ejecución.
 */
export function filtrarPlaneaciones(
  planeaciones: ReadonlyArray<PlaneacionConCarga>,
  filtros: {
    asignacionId?: string;
    estado?: EstadoFiltroPlaneacion;
    busqueda?: string;
  },
): {
  planeaciones: PlaneacionConCarga[];
  conteos: ConteosPlaneaciones;
} {
  const termino = filtros.busqueda
    ? normalizarTextoBusqueda(filtros.busqueda)
    : '';

  const baseFiltrada = planeaciones.filter((item) => {
    if (filtros.asignacionId && item.asignacion_id !== filtros.asignacionId) {
      return false;
    }

    if (termino.length > 0) {
      const tema = normalizarTextoBusqueda(item.tema);
      const objetivo = normalizarTextoBusqueda(item.objetivo_pedagogico ?? '');
      const materia = normalizarTextoBusqueda(item.carga?.materia ?? '');
      const grupo = normalizarTextoBusqueda(item.carga?.grupo?.nombre ?? '');

      if (
        !tema.includes(termino) &&
        !objetivo.includes(termino) &&
        !materia.includes(termino) &&
        !grupo.includes(termino)
      ) {
        return false;
      }
    }

    return true;
  });

  let pendientes = 0;
  let ejecutadas = 0;
  for (const item of baseFiltrada) {
    if (item.ejecutada) {
      ejecutadas += 1;
    } else {
      pendientes += 1;
    }
  }

  const estado = filtros.estado ?? 'TODAS';
  const filtradasPorEstado =
    estado === 'PENDIENTES'
      ? baseFiltrada.filter((item) => !item.ejecutada)
      : estado === 'EJECUTADAS'
        ? baseFiltrada.filter((item) => item.ejecutada)
        : baseFiltrada;

  return {
    planeaciones: filtradasPorEstado,
    conteos: {
      total: baseFiltrada.length,
      pendientes,
      ejecutadas,
    },
  };
}

/**
 * Valida y encola el cambio de estado de ejecución de una planeación en la cola offline.
 */
export async function encolarEjecucionPlaneacionOffline(
  input: unknown,
  queue: OfflineQueue = offlineQueue,
): Promise<boolean> {
  const datos = parseOrThrow(CambiarEjecucionPlaneacionSchema, input);

  if (typeof window === 'undefined') {
    return false;
  }

  await queue.enqueue({
    table: 'planeaciones',
    op: 'update',
    payload: {
      id: datos.id,
      ejecutada: datos.ejecutada,
    },
  });

  return true;
}

export function createPlaneacionService(supabase: SupabaseClient<Database>) {
  const cargaRepo = createCargaRepository(supabase);
  const planeacionRepo = createPlaneacionRepository(supabase);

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

  async function assertPlaneacionDelDocente(id: string, docenteId: string) {
    const planeacion = await planeacionRepo.findById(id, docenteId);
    if (!planeacion) {
      throw new DomainError(
        'La planeación no existe o no pertenece al docente.',
        'NOT_FOUND',
      );
    }
    return planeacion;
  }

  return {
    async listarPlaneaciones(opciones?: {
      asignacionId?: string;
      soloPendientes?: boolean;
    }): Promise<PlaneacionConCarga[]> {
      const docenteId = await requireDocenteId(supabase);
      const asignacionIdValido =
        opciones?.asignacionId !== undefined
          ? parseOrThrow(AsignacionIdSchema, opciones.asignacionId)
          : undefined;

      return planeacionRepo.listarPorDocente(docenteId, {
        asignacionId: asignacionIdValido,
        soloPendientes: opciones?.soloPendientes,
      });
    },

    async crearPlaneacion(input: unknown): Promise<PlaneacionRow> {
      const datos = parseOrThrow(CrearPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      for (const recurso of datos.recursos_urls) {
        if (esRecursoStorageGuia(recurso)) {
          throw new DomainError(
            'Las guías privadas solo pueden adjuntarse después de crear la planeación.',
            'FORBIDDEN',
          );
        }
      }

      await assertAsignacionDelDocente(datos.asignacion_id, docenteId);

      const objetivo =
        datos.objetivo_pedagogico && datos.objetivo_pedagogico.length > 0
          ? datos.objetivo_pedagogico
          : null;

      const justificacion =
        datos.justificacion_ia && datos.justificacion_ia.length > 0
          ? datos.justificacion_ia
          : null;

      return planeacionRepo.create({
        docente_id: docenteId,
        asignacion_id: datos.asignacion_id,
        fecha_clase: datos.fecha_clase,
        tema: datos.tema,
        objetivo_pedagogico: objetivo,
        ...(datos.justificacion_ia !== undefined
          ? { justificacion_ia: justificacion }
          : {}),
        recursos_urls: datos.recursos_urls as unknown as Json,
        ejecutada: datos.ejecutada,
      });
    },

    async actualizarPlaneacion(input: unknown): Promise<PlaneacionRow> {
      const datos = parseOrThrow(ActualizarPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const planeacionActual = await assertPlaneacionDelDocente(
        datos.id,
        docenteId,
      );
      await assertAsignacionDelDocente(datos.asignacion_id, docenteId);

      const rutasActuales = new Set(
        normalizarRecursosUrls(planeacionActual.recursos_urls)
          .filter(esRecursoStorageGuia)
          .map((recurso) => recurso.path),
      );

      for (const recurso of datos.recursos_urls) {
        if (esRecursoStorageGuia(recurso)) {
          validarPropiedadRutaGuia(recurso.path, docenteId, datos.id);
          if (!rutasActuales.has(recurso.path)) {
            throw new DomainError(
              'No tienes permiso para asociar una guía ajena a esta planeación.',
              'FORBIDDEN',
            );
          }
        }
      }

      const objetivo =
        datos.objetivo_pedagogico && datos.objetivo_pedagogico.length > 0
          ? datos.objetivo_pedagogico
          : null;

      const justificacion =
        datos.justificacion_ia && datos.justificacion_ia.length > 0
          ? datos.justificacion_ia
          : null;

      return planeacionRepo.update(datos.id, docenteId, {
        asignacion_id: datos.asignacion_id,
        fecha_clase: datos.fecha_clase,
        tema: datos.tema,
        objetivo_pedagogico: objetivo,
        ...(datos.justificacion_ia !== undefined
          ? { justificacion_ia: justificacion }
          : {}),
        recursos_urls: datos.recursos_urls as unknown as Json,
        ejecutada: datos.ejecutada,
      });
    },

    async cambiarEjecucionPlaneacion(input: unknown): Promise<PlaneacionRow> {
      const datos = parseOrThrow(CambiarEjecucionPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      await assertPlaneacionDelDocente(datos.id, docenteId);

      return planeacionRepo.setEjecutada(datos.id, docenteId, datos.ejecutada);
    },

    async eliminarPlaneacion(input: unknown): Promise<void> {
      const datos = parseOrThrow(EliminarPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      const planeacion = await assertPlaneacionDelDocente(datos.id, docenteId);
      const storagePaths = normalizarRecursosUrls(planeacion.recursos_urls)
        .filter(esRecursoStorageGuia)
        .filter((recurso) =>
          perteneceRutaGuiaADocente(recurso.path, docenteId, datos.id),
        )
        .map((recurso) => recurso.path);

      await planeacionRepo.remove(datos.id, docenteId);

      if (storagePaths.length > 0) {
        await supabase.storage.from(BUCKET_GUIAS).remove(storagePaths);
      }
    },

    async subirGuiaPlaneacion(
      input: SubirGuiaPlaneacionInput,
    ): Promise<{ planeacion: PlaneacionRow; recurso: RecursoStorageGuia }> {
      const planeacionId = parseOrThrow(PlaneacionIdSchema, input?.planeacionId);
      const docenteId = await requireDocenteId(supabase);

      if (
        !input?.archivo ||
        (!(input.archivo.bytes instanceof ArrayBuffer) &&
          !(input.archivo.bytes instanceof Uint8Array))
      ) {
        throw new DomainError(
          'Debes seleccionar un archivo válido para subir.',
          'VALIDATION_ERROR',
        );
      }

      const archivoValidado = validarArchivoGuia({
        nombre: input.archivo.nombre,
        mimeType: input.archivo.mimeType,
        tamanoBytes: input.archivo.tamanoBytes,
      });

      const payloadBytes =
        input.archivo.bytes instanceof Uint8Array
          ? input.archivo.bytes
          : new Uint8Array(input.archivo.bytes);

      if (
        payloadBytes.byteLength <= 0 ||
        payloadBytes.byteLength > MAX_TAMANO_GUIA_BYTES ||
        payloadBytes.byteLength !== archivoValidado.tamanoBytes
      ) {
        throw new DomainError(
          'El tamaño real del archivo no coincide o supera el límite de 4 MB.',
          'VALIDATION_ERROR',
        );
      }

      validarFirmaBinariaGuia(payloadBytes, archivoValidado.mimeType);

      const planeacion = await assertPlaneacionDelDocente(
        planeacionId,
        docenteId,
      );
      const actuales = normalizarRecursosUrls(planeacion.recursos_urls);

      if (actuales.length >= 10) {
        throw new DomainError(
          'Puedes adjuntar máximo 10 recursos por clase.',
          'VALIDATION_ERROR',
        );
      }

      const path = construirRutaGuiaStorage(
        docenteId,
        planeacionId,
        archivoValidado.nombre,
        archivoValidado.mimeType,
      );

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_GUIAS)
        .upload(path, payloadBytes, {
          contentType: archivoValidado.mimeType,
          upsert: false,
        });

      if (uploadError) {
        throw new DomainError(
          'No fue posible subir la guía adjunta. Intenta de nuevo.',
          'CONFLICT',
        );
      }

      const nuevoRecurso: RecursoStorageGuia = {
        tipo: 'storage',
        bucket: BUCKET_GUIAS,
        path,
        nombre: archivoValidado.nombre,
        mimeType: archivoValidado.mimeType,
        tamanoBytes: archivoValidado.tamanoBytes,
      };

      try {
        const planeacionActualizada = await planeacionRepo.update(
          planeacionId,
          docenteId,
          {
            recursos_urls: [...actuales, nuevoRecurso] as unknown as Json,
          },
        );

        return {
          planeacion: planeacionActualizada,
          recurso: nuevoRecurso,
        };
      } catch (error) {
        try {
          await supabase.storage.from(BUCKET_GUIAS).remove([path]);
        } catch {
          // Rollback best-effort si falló la persistencia en base de datos.
        }
        throw error;
      }
    },

    async obtenerUrlFirmadaGuia(
      input: unknown,
    ): Promise<{ signedUrl: string; path: string; expiresIn: number }> {
      const datos = parseOrThrow(ObtenerUrlFirmadaGuiaSchema, input);
      const docenteId = await requireDocenteId(supabase);

      validarPropiedadRutaGuia(datos.path, docenteId, datos.planeacionId);

      const planeacion = await assertPlaneacionDelDocente(
        datos.planeacionId,
        docenteId,
      );

      const existeEnPlaneacion = normalizarRecursosUrls(planeacion.recursos_urls)
        .filter(esRecursoStorageGuia)
        .some((recurso) => recurso.path === datos.path);

      if (!existeEnPlaneacion) {
        throw new DomainError(
          'La guía solicitada no pertenece a esta planeación.',
          'NOT_FOUND',
        );
      }

      const { data, error } = await supabase.storage
        .from(BUCKET_GUIAS)
        .createSignedUrl(datos.path, SIGNED_URL_TTL_SEGUNDOS);

      if (error || !data?.signedUrl) {
        throw new DomainError(
          'No fue posible generar el enlace temporal de la guía.',
          'DOMAIN_RULE',
        );
      }

      return {
        signedUrl: data.signedUrl,
        path: datos.path,
        expiresIn: SIGNED_URL_TTL_SEGUNDOS,
      };
    },

    async eliminarGuiaPlaneacion(
      input: unknown,
    ): Promise<{ planeacion: PlaneacionRow; pathEliminado: string }> {
      const datos = parseOrThrow(EliminarGuiaPlaneacionSchema, input);
      const docenteId = await requireDocenteId(supabase);

      validarPropiedadRutaGuia(datos.path, docenteId, datos.planeacionId);

      const planeacion = await assertPlaneacionDelDocente(
        datos.planeacionId,
        docenteId,
      );

      const recursos = normalizarRecursosUrls(planeacion.recursos_urls);
      const existeEnPlaneacion = recursos
        .filter(esRecursoStorageGuia)
        .some((recurso) => recurso.path === datos.path);

      if (!existeEnPlaneacion) {
        throw new DomainError(
          'La guía solicitada no se encuentra adjunta en esta planeación.',
          'NOT_FOUND',
        );
      }

      const { error: removeError } = await supabase.storage
        .from(BUCKET_GUIAS)
        .remove([datos.path]);

      if (removeError) {
        throw new DomainError(
          'No fue posible eliminar la guía del almacenamiento.',
          'DOMAIN_RULE',
        );
      }

      const restantes = recursos.filter(
        (recurso) =>
          !(esRecursoStorageGuia(recurso) && recurso.path === datos.path),
      );

      const planeacionActualizada = await planeacionRepo.update(
        datos.planeacionId,
        docenteId,
        {
          recursos_urls: restantes as unknown as Json,
        },
      );

      return {
        planeacion: planeacionActualizada,
        pathEliminado: datos.path,
      };
    },

    async generarJustificacionIa(
      input: unknown,
      aiDeps?: { generarTexto?: typeof generarTextoGemini },
    ): Promise<{ justificacion: string }> {
      const datos = parseOrThrow(GenerarJustificacionIaSchema, input);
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

      const grado = carga.grupo?.nombre ?? 'Primaria';
      const materia = carga.materia;
      const objetivo =
        datos.objetivo_pedagogico && datos.objetivo_pedagogico.length > 0
          ? datos.objetivo_pedagogico
          : 'Por definir según la secuencia didáctica';

      const systemInstruction = [
        'Eres un asesor pedagógico especializado en educación básica primaria en Colombia.',
        'Redacta una justificación pedagógica breve, clara y accionable en español para una planeación de clase.',
        'Usa un tono profesional docente, en 1 o 2 párrafos concretos.',
        'No inventes cifras estadísticas, enlaces ni nombres de estudiantes.',
      ].join(' ');

      const userPrompt = [
        `Grado: ${grado}`,
        `Área / Materia: ${materia}`,
        `Tema de la clase: ${datos.tema}`,
        `Objetivo pedagógico: ${objetivo}`,
        'Redacta únicamente la justificación pedagógica pertinente para este grado y tema.',
      ].join('\n');

      const generarTexto = aiDeps?.generarTexto ?? generarTextoGemini;
      const texto = await generarTexto({
        systemInstruction,
        userPrompt,
        temperature: 0.4,
        maxOutputTokens: 550,
      });

      return {
        justificacion: texto.slice(0, 2500).trim(),
      };
    },
  };
}
