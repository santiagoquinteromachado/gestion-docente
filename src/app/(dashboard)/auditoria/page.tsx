import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AuditoriaView } from '@/features/auditoria/components/AuditoriaView';
import type {
  JsonSerializable,
  ReporteAuditoriaDTO,
} from '@/features/auditoria/components/types';
import { obtenerRangoAuditoriaPorDefecto } from '@/features/auditoria/schemas/auditoria.schema';
import { createAuditoriaService } from '@/features/auditoria/services/auditoria.service';
import { createClient } from '@/shared/supabase/server';
import { consultarAuditoriaAction } from './actions';

function AuditoriaCargando() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-w-0 px-page-margin md:px-gutter-xl pt-gutter-xl pb-24 flex flex-col gap-gutter-lg max-w-[480px] md:max-w-6xl mx-auto w-full"
    >
      <div className="h-10 w-64 rounded-md bg-light-surface-container-high" />
      <div className="h-32 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
        <div className="h-36 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
        <div className="h-36 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
        <div className="h-36 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
        <div className="h-36 rounded-xl border border-light-outline-variant bg-light-surface-container-low" />
      </div>
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando reporte consolidado de auditoría...
      </p>
    </div>
  );
}

async function AuditoriaContenido() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const rango = obtenerRangoAuditoriaPorDefecto();
  const reporte = await createAuditoriaService(
    supabase,
  ).consultarReporteAuditoria(
    {
      fechaInicio: rango.fechaInicio,
      fechaFin: rango.fechaFin,
      incluirAnuladas: true,
    },
    { incluirCalificaciones: true },
  );

  const initialReporte: ReporteAuditoriaDTO = {
    filtros: { ...reporte.filtros },
    catalogos: {
      grupos: reporte.catalogos.grupos.map((g) => ({
        id: g.id,
        nombre: g.nombre,
        anio_lectivo: g.anio_lectivo,
      })),
      cargas: reporte.catalogos.cargas.map((c) => ({
        id: c.id,
        grupo_id: c.grupo_id,
        materia: c.materia,
        color_hex: c.color_hex,
        activa: c.activa,
        grupo: c.grupo
          ? {
              id: c.grupo.id,
              nombre: c.grupo.nombre,
              anio_lectivo: c.grupo.anio_lectivo,
            }
          : null,
      })),
      estudiantes: reporte.catalogos.estudiantes.map((e) => ({
        id: e.id,
        grupo_id: e.grupo_id,
        numero_lista: e.numero_lista,
        nombre_completo: e.nombre_completo,
        activo: e.activo,
      })),
    },
    metricas: {
      asistencias: { ...reporte.metricas.asistencias },
      observaciones: { ...reporte.metricas.observaciones },
      planeaciones: { ...reporte.metricas.planeaciones },
    },
    asistencias: reporte.asistencias.map((a) => ({
      id: a.id,
      fecha: a.fecha,
      estado: a.estado,
      observacion_excusa: a.observacion_excusa,
      estudiante: a.estudiante
        ? {
            id: a.estudiante.id,
            numero_lista: a.estudiante.numero_lista,
            nombre_completo: a.estudiante.nombre_completo,
            grupo_id: a.estudiante.grupo_id,
          }
        : null,
      carga: a.carga
        ? {
            id: a.carga.id,
            materia: a.carga.materia,
            color_hex: a.carga.color_hex,
            grupo_id: a.carga.grupo_id,
            grupo: a.carga.grupo
              ? {
                  id: a.carga.grupo.id,
                  nombre: a.carga.grupo.nombre,
                  anio_lectivo: a.carga.grupo.anio_lectivo,
                }
              : null,
          }
        : null,
    })),
    observaciones: reporte.observaciones.map((o) => ({
      id: o.id,
      fecha: o.fecha,
      categoria: o.categoria,
      nota_rapida: o.nota_rapida,
      detalle_formal: o.detalle_formal,
      revisada_en_pc: o.revisada_en_pc,
      anulada: o.anulada,
      motivo_anulacion: o.motivo_anulacion,
      estudiante: o.estudiante
        ? {
            id: o.estudiante.id,
            numero_lista: o.estudiante.numero_lista,
            nombre_completo: o.estudiante.nombre_completo,
            grupo_id: o.estudiante.grupo_id,
          }
        : null,
      carga: o.carga
        ? {
            id: o.carga.id,
            materia: o.carga.materia,
            color_hex: o.carga.color_hex,
            grupo_id: o.carga.grupo_id,
            grupo: o.carga.grupo
              ? {
                  id: o.carga.grupo.id,
                  nombre: o.carga.grupo.nombre,
                  anio_lectivo: o.carga.grupo.anio_lectivo,
                }
              : null,
          }
        : null,
    })),
    planeaciones: reporte.planeaciones.map((p) => ({
      id: p.id,
      fecha_clase: p.fecha_clase,
      tema: p.tema,
      objetivo_pedagogico: p.objetivo_pedagogico,
      ejecutada: p.ejecutada,
      recursos_urls: p.recursos_urls as JsonSerializable,
      recursos: p.recursos,
      carga: p.carga
        ? {
            id: p.carga.id,
            materia: p.carga.materia,
            color_hex: p.carga.color_hex,
            grupo_id: p.carga.grupo_id,
            grupo: p.carga.grupo
              ? {
                  id: p.carga.grupo.id,
                  nombre: p.carga.grupo.nombre,
                  anio_lectivo: p.carga.grupo.anio_lectivo,
                }
              : null,
          }
        : null,
    })),
    calificaciones: (reporte.calificaciones ?? []).map((c) => ({
      id: c.id,
      actividad_id: c.actividad_id,
      estudiante_id: c.estudiante_id,
      nota: Number(c.nota),
      updated_at: c.updated_at,
      nota_aprobatoria: Number(c.nota_aprobatoria),
      estado_desempeno: c.estado_desempeno,
      estudiante: c.estudiante
        ? {
            id: c.estudiante.id,
            numero_lista: c.estudiante.numero_lista,
            nombre_completo: c.estudiante.nombre_completo,
            grupo_id: c.estudiante.grupo_id,
          }
        : null,
      actividad: c.actividad
        ? {
            id: c.actividad.id,
            asignacion_id: c.actividad.asignacion_id,
            periodo: Number(c.actividad.periodo),
            nombre: c.actividad.nombre,
            porcentaje: Number(c.actividad.porcentaje),
            fecha: c.actividad.fecha,
          }
        : null,
      carga: c.carga
        ? {
            id: c.carga.id,
            materia: c.carga.materia,
            color_hex: c.carga.color_hex,
            grupo_id: c.carga.grupo_id,
            grupo: c.carga.grupo
              ? {
                  id: c.carga.grupo.id,
                  nombre: c.carga.grupo.nombre,
                  anio_lectivo: c.carga.grupo.anio_lectivo,
                }
              : null,
          }
        : null,
    })),
    metricasCalificaciones: reporte.metricasCalificaciones
      ? { ...reporte.metricasCalificaciones }
      : {
          total: 0,
          aprobadas: 0,
          enRiesgo: 0,
          promedioGeneral: null,
        },
    calificacionesDisponibles: reporte.calificacionesDisponibles ?? true,
    notaAprobatoria: reporte.notaAprobatoria ?? 3.0,
  };

  return (
    <AuditoriaView
      initialReporte={initialReporte}
      consultarAuditoria={consultarAuditoriaAction}
    />
  );
}

export default function AuditoriaPage() {
  return (
    <Suspense fallback={<AuditoriaCargando />}>
      <AuditoriaContenido />
    </Suspense>
  );
}
