'use client';

import { useState } from 'react';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import {
  esFechaAulaValida,
  formatearFechaAulaLegible,
} from '@/shared/utils/fechaAula';
import type { PlaneacionItem } from './types';

type PastelBadgeStyle = {
  badgeBg: string;
  badgeInk: string;
};

const PASTEL_BADGES: Record<
  'sci' | 'sci-alt' | 'math' | 'math-alt',
  PastelBadgeStyle
> = {
  sci: {
    badgeBg: 'bg-subject-sci-bg',
    badgeInk: 'text-on-subject-sci-bg',
  },
  'sci-alt': {
    badgeBg: 'bg-subject-sci-alt-bg',
    badgeInk: 'text-on-subject-sci-alt-bg',
  },
  math: {
    badgeBg: 'bg-subject-math-bg',
    badgeInk: 'text-on-subject-math-bg',
  },
  'math-alt': {
    badgeBg: 'bg-subject-math-alt-bg',
    badgeInk: 'text-on-subject-math-alt-bg',
  },
};

function obtenerEstiloPastel(colorHex: string): PastelBadgeStyle {
  const hex = colorHex.trim().toUpperCase();

  switch (hex) {
    case '#10B981':
    case '#14B8A6':
    case '#0D9488':
      return PASTEL_BADGES.sci;
    case '#0EA5E9':
    case '#0891B2':
      return PASTEL_BADGES['sci-alt'];
    case '#F59E0B':
    case '#EA580C':
    case '#EC4899':
      return PASTEL_BADGES['math-alt'];
    case '#3B82F6':
    case '#2563EB':
    case '#8B5CF6':
    default:
      return PASTEL_BADGES.math;
  }
}

function formatearFechaClase(fecha: string): string {
  if (!esFechaAulaValida(fecha)) {
    return fecha;
  }
  const texto = formatearFechaAulaLegible(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type TarjetaPlaneacionProps = {
  planeacion: PlaneacionItem;
  onAlternarEjecucion: (planeacion: PlaneacionItem) => Promise<void>;
  onEditar: (planeacion: PlaneacionItem) => void;
  onEliminar: (id: string) => Promise<boolean>;
};

export function TarjetaPlaneacion({
  planeacion,
  onAlternarEjecucion,
  onEditar,
  onEliminar,
}: TarjetaPlaneacionProps) {
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const colorHex = planeacion.carga?.color_hex ?? '#3B82F6';
  const estilo = obtenerEstiloPastel(colorHex);
  const materiaNombre = planeacion.carga?.materia ?? 'Materia';
  const grupoNombre = planeacion.carga?.grupo?.nombre ?? 'Grupo';
  const ocupado = cambiandoEstado || eliminando;

  async function handleToggleEjecutada() {
    if (ocupado) return;
    setCambiandoEstado(true);
    try {
      await onAlternarEjecucion(planeacion);
    } finally {
      setCambiandoEstado(false);
    }
  }

  async function handleConfirmarEliminar() {
    if (ocupado) return;
    setEliminando(true);
    try {
      const ok = await onEliminar(planeacion.id);
      if (!ok) {
        setConfirmandoEliminar(false);
      }
    } finally {
      setEliminando(false);
    }
  }

  return (
    <article className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-sm">
        {/* Badge pastel materia/grupo + fecha */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${estilo.badgeBg} ${estilo.badgeInk}`}
          >
            <span
              aria-hidden="true"
              style={{ backgroundColor: colorHex }}
              className="w-2 h-2 rounded-full shrink-0"
            />
            <span className="truncate">
              {materiaNombre} · {grupoNombre}
            </span>
          </span>

          <time className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant">
            <AulaIcon name="calendar" className="w-4 h-4 shrink-0" />
            <span>{formatearFechaClase(planeacion.fecha_clase)}</span>
          </time>
        </div>

        {/* Tema y objetivo pedagógico */}
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-headline text-title-lg text-light-on-surface text-balance">
            {planeacion.tema}
          </h3>
          {planeacion.objetivo_pedagogico ? (
            <p className="whitespace-pre-wrap font-body text-body-md text-light-on-surface-variant text-pretty">
              {planeacion.objetivo_pedagogico}
            </p>
          ) : null}
        </div>

        {/* Recursos URL */}
        {planeacion.recursos_urls.length > 0 ? (
          <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Recursos ({planeacion.recursos_urls.length})
            </span>
            <ul className="flex flex-wrap gap-gutter-xs">
              {planeacion.recursos_urls.map((recurso, index) => (
                <li key={`${recurso.url}-${index}`}>
                  <a
                    href={recurso.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] inline-flex items-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface px-gutter-sm py-1 font-label text-label-sm text-light-primary transition-colors duration-state-change hover:bg-light-surface-container"
                  >
                    <AulaIcon name="link" className="w-4 h-4 shrink-0" />
                    <span className="max-w-[200px] truncate">
                      {recurso.titulo}
                    </span>
                    <AulaIcon
                      name="external_link"
                      className="w-3.5 h-3.5 shrink-0 opacity-75"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Acciones de tarjeta */}
      <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <button
            type="button"
            disabled={ocupado}
            aria-pressed={planeacion.ejecutada}
            onClick={() => void handleToggleEjecutada()}
            className={`min-h-12 flex-1 sm:flex-none inline-flex items-center justify-center gap-gutter-xs rounded-md px-gutter-md font-label text-label-lg transition-colors duration-state-change disabled:opacity-60 ${
              planeacion.ejecutada
                ? 'bg-sync-green-bg text-on-sync-green-bg border border-sync-green/30'
                : 'border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            <AulaIcon
              name={planeacion.ejecutada ? 'check_circle' : 'check'}
              className="w-5 h-5 shrink-0"
            />
            <span>
              {cambiandoEstado
                ? 'Actualizando...'
                : planeacion.ejecutada
                  ? 'Ejecutada'
                  : 'Marcar ejecutada'}
            </span>
          </button>

          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => onEditar(planeacion)}
              aria-label={`Editar planeación ${planeacion.tema}`}
              className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
            >
              <AulaIcon name="pencil" className="w-4 h-4 shrink-0" />
              <span>Editar</span>
            </button>

            {!confirmandoEliminar ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => setConfirmandoEliminar(true)}
                aria-label={`Eliminar planeación ${planeacion.tema}`}
                className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-lg text-on-absent-red-bg transition-colors duration-state-change hover:bg-absent-red-bg disabled:opacity-60"
              >
                <AulaIcon name="trash" className="w-4 h-4 shrink-0" />
                <span>Eliminar</span>
              </button>
            ) : null}
          </div>
        </div>

        {confirmandoEliminar ? (
          <div
            role="region"
            aria-label="Confirmar eliminación de planeación"
            className="rounded-md border border-absent-red/30 bg-absent-red-bg p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
          >
            <p className="font-label text-label-lg text-on-absent-red-bg">
              ¿Eliminar esta planeación definitivamente?
            </p>
            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                disabled={eliminando}
                onClick={() => void handleConfirmarEliminar()}
                className="min-h-12 rounded-md bg-absent-red px-gutter-md font-label text-label-lg text-light-on-error transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
              >
                {eliminando ? 'Eliminando...' : 'Confirmar'}
              </button>
              <button
                type="button"
                disabled={eliminando}
                onClick={() => setConfirmandoEliminar(false)}
                className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}
