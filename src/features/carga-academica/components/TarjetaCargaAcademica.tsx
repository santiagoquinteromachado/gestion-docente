import type { ReactNode } from 'react';
import Link from 'next/link';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import type {
  CargaConGrupoItem,
  ResumenCalificacionTarjeta,
} from './types';

type PastelStyle = {
  cardBg: string;
  titleInk: string;
  codeInk: string;
};

const PASTEL_VARIANTS: Record<'sci' | 'sci-alt' | 'math' | 'math-alt', PastelStyle> = {
  sci: {
    cardBg: 'bg-subject-sci-bg',
    titleInk: 'text-on-subject-sci-bg',
    codeInk: 'text-on-subject-sci-bg',
  },
  'sci-alt': {
    cardBg: 'bg-subject-sci-alt-bg',
    titleInk: 'text-on-subject-sci-alt-bg',
    codeInk: 'text-on-subject-sci-alt-bg',
  },
  math: {
    cardBg: 'bg-subject-math-bg',
    titleInk: 'text-on-subject-math-bg',
    codeInk: 'text-on-subject-math-bg',
  },
  'math-alt': {
    cardBg: 'bg-subject-math-alt-bg',
    titleInk: 'text-on-subject-math-alt-bg',
    codeInk: 'text-on-subject-math-alt-bg',
  },
};

function obtenerEstiloPastel(colorHex: string): PastelStyle {
  const hex = colorHex.trim().toUpperCase();

  switch (hex) {
    case '#10B981':
    case '#14B8A6':
    case '#0D9488':
      return PASTEL_VARIANTS.sci;
    case '#0EA5E9':
    case '#0891B2':
      return PASTEL_VARIANTS['sci-alt'];
    case '#F59E0B':
    case '#EA580C':
    case '#EC4899':
      return PASTEL_VARIANTS['math-alt'];
    case '#3B82F6':
    case '#2563EB':
    case '#8B5CF6':
    default:
      return PASTEL_VARIANTS.math;
  }
}

type TarjetaCargaAcademicaProps = {
  carga: CargaConGrupoItem;
  cantidadEstudiantes: number;
  resumenCalificaciones?: ResumenCalificacionTarjeta;
};

export function TarjetaCargaAcademica({
  carga,
  cantidadEstudiantes,
  resumenCalificaciones,
}: TarjetaCargaAcademicaProps) {
  const nombreGrupo = carga.grupo?.nombre ?? 'Sin grupo';
  const etiquetaEstudiantes =
    cantidadEstudiantes === 1
      ? '1 estudiante'
      : `${cantidadEstudiantes} estudiantes`;
  const style = obtenerEstiloPastel(carga.color_hex);

  let indicadorCalificaciones: ReactNode = null;
  if (resumenCalificaciones) {
    if (resumenCalificaciones.promedioGeneral !== null) {
      const aprobado =
        resumenCalificaciones.promedioGeneral >=
        resumenCalificaciones.notaAprobatoria;
      indicadorCalificaciones = (
        <span
          className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full font-mono text-mono-sm tabular-nums ${
            aprobado
              ? 'bg-sync-green-bg text-on-sync-green-bg'
              : 'bg-absent-red-bg text-on-absent-red-bg'
          }`}
        >
          P{resumenCalificaciones.periodoActivo} · Prom.{' '}
          {resumenCalificaciones.promedioGeneral.toFixed(1)}
        </span>
      );
    } else if (resumenCalificaciones.totalActividades > 0) {
      indicadorCalificaciones = (
        <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full font-mono text-mono-sm tabular-nums bg-light-surface-container-low/90 text-light-on-surface-variant border border-light-outline-variant">
          P{resumenCalificaciones.periodoActivo} ·{' '}
          {resumenCalificaciones.totalActividades} act.
        </span>
      );
    }
  }

  return (
    <Link
      href={`/clase/${carga.id}`}
      className={`group h-full min-h-[144px] text-left rounded-lg ${style.cardBg} border border-light-outline-variant p-gutter-lg shadow-sm hover:shadow-md transition-shadow duration-state-change ease-state-change flex flex-col justify-between gap-gutter-lg`}
    >
      <div className="w-full flex items-center justify-between gap-gutter-xs">
        <span
          className={`inline-flex items-center gap-1.5 font-mono text-mono-sm ${style.codeInk} bg-light-surface-container-low px-gutter-sm py-gutter-xs rounded-full`}
        >
          <span
            aria-hidden="true"
            style={{ backgroundColor: carga.color_hex }}
            className="w-2 h-2 rounded-full shrink-0"
          />
          <span className="truncate">{nombreGrupo}</span>
        </span>

        <span
          title="Sincronizado"
          aria-label="Sincronizado"
          className="inline-flex items-center justify-center text-sync-green shrink-0"
        >
          <AulaIcon name="cloud_done" className="w-[18px] h-[18px]" />
        </span>
      </div>

      <div className="flex flex-col gap-gutter-xs">
        <h3
          className={`font-headline text-title-lg ${style.titleInk} text-balance group-hover:underline decoration-1 underline-offset-2`}
        >
          {carga.materia}
        </h3>
        <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {etiquetaEstudiantes}
          </p>
          {indicadorCalificaciones}
        </div>
      </div>
    </Link>
  );
}
