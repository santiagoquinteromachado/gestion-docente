'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import {
  esFechaAulaValida,
  formatearFechaAulaLegible,
} from '@/shared/utils/fechaAula';
import {
  MAX_TAMANO_GUIA_BYTES,
  MIME_TYPES_GUIA_PERMITIDOS,
  esRecursoEnlaceObjeto,
  esRecursoStorageGuia,
  esRecursoUrlString,
  type MimeTypeGuiaPermitido,
} from '../schemas/planeacion.schema';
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

function formatearTamanoArchivo(tamanoBytes: number): string {
  if (tamanoBytes < 1024) {
    return `${tamanoBytes} B`;
  }
  if (tamanoBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(tamanoBytes / 1024))} KB`;
  }
  return `${(tamanoBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function esMimePermitido(mimeType: string): mimeType is MimeTypeGuiaPermitido {
  return (MIME_TYPES_GUIA_PERMITIDOS as readonly string[]).includes(mimeType);
}

type TarjetaPlaneacionProps = {
  planeacion: PlaneacionItem;
  onAlternarEjecucion: (planeacion: PlaneacionItem) => Promise<void>;
  onEditar: (planeacion: PlaneacionItem) => void;
  onEliminar: (id: string) => Promise<boolean>;
  onSubirGuia: (planeacionId: string, archivo: File) => Promise<boolean>;
  onAbrirGuia: (planeacionId: string, path: string) => Promise<void>;
  onEliminarGuia: (planeacionId: string, path: string) => Promise<boolean>;
};

export function TarjetaPlaneacion({
  planeacion,
  onAlternarEjecucion,
  onEditar,
  onEliminar,
  onSubirGuia,
  onAbrirGuia,
  onEliminarGuia,
}: TarjetaPlaneacionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [subiendoGuia, setSubiendoGuia] = useState(false);
  const [abriendoGuiaPath, setAbriendoGuiaPath] = useState<string | null>(null);
  const [confirmandoGuiaPath, setConfirmandoGuiaPath] = useState<string | null>(
    null,
  );
  const [eliminandoGuiaPath, setEliminandoGuiaPath] = useState<string | null>(
    null,
  );
  const [errorGuiaLocal, setErrorGuiaLocal] = useState<string | null>(null);

  const colorHex = planeacion.carga?.color_hex ?? '#3B82F6';
  const estilo = obtenerEstiloPastel(colorHex);
  const materiaNombre = planeacion.carga?.materia ?? 'Materia';
  const grupoNombre = planeacion.carga?.grupo?.nombre ?? 'Grupo';
  const ocupado =
    cambiandoEstado ||
    eliminando ||
    subiendoGuia ||
    eliminandoGuiaPath !== null;
  const cupoLleno = planeacion.recursos_urls.length >= 10;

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

  async function handleArchivoSeleccionado(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const archivo = event.target.files?.[0];
    event.target.value = '';
    setErrorGuiaLocal(null);

    if (!archivo) {
      return;
    }

    if (cupoLleno) {
      setErrorGuiaLocal('Puedes adjuntar máximo 10 recursos por clase.');
      return;
    }

    if (!esMimePermitido(archivo.type)) {
      setErrorGuiaLocal(
        'Tipo de archivo no permitido. Usa PDF, JPG, PNG o WEBP.',
      );
      return;
    }

    if (archivo.size <= 0) {
      setErrorGuiaLocal('El archivo está vacío o tiene un tamaño inválido.');
      return;
    }

    if (archivo.size > MAX_TAMANO_GUIA_BYTES) {
      setErrorGuiaLocal('El archivo supera el tamaño máximo permitido de 4 MB.');
      return;
    }

    setSubiendoGuia(true);
    try {
      await onSubirGuia(planeacion.id, archivo);
    } finally {
      setSubiendoGuia(false);
    }
  }

  async function handleAbrirGuiaClick(path: string) {
    if (abriendoGuiaPath !== null) return;
    setErrorGuiaLocal(null);
    setAbriendoGuiaPath(path);
    try {
      await onAbrirGuia(planeacion.id, path);
    } finally {
      setAbriendoGuiaPath(null);
    }
  }

  async function handleConfirmarEliminarGuia(path: string) {
    if (eliminandoGuiaPath !== null) return;
    setErrorGuiaLocal(null);
    setEliminandoGuiaPath(path);
    try {
      const ok = await onEliminarGuia(planeacion.id, path);
      if (ok) {
        setConfirmandoGuiaPath(null);
      }
    } finally {
      setEliminandoGuiaPath(null);
    }
  }

  const enlaces = planeacion.recursos_urls.filter(
    (recurso) => esRecursoEnlaceObjeto(recurso) || esRecursoUrlString(recurso),
  );
  const guiasStorage = planeacion.recursos_urls.filter(esRecursoStorageGuia);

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
          {planeacion.justificacion_ia &&
          planeacion.justificacion_ia.trim().length > 0 ? (
            <div className="mt-gutter-xs rounded-lg border border-light-outline-variant bg-light-surface p-gutter-sm flex flex-col gap-1">
              <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant">
                <AulaIcon
                  name="sparkles"
                  className="w-3.5 h-3.5 shrink-0 text-light-primary"
                />
                <span>Justificación pedagógica</span>
              </span>
              <p className="whitespace-pre-wrap font-body text-body-md text-light-on-surface text-pretty">
                {planeacion.justificacion_ia}
              </p>
            </div>
          ) : null}
        </div>

        {/* Recursos (enlaces + guías privadas Storage) */}
        <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
          <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              Recursos y guías ({planeacion.recursos_urls.length}/10)
            </span>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(event) => void handleArchivoSeleccionado(event)}
                className="hidden"
                aria-label={`Subir guía para ${planeacion.tema}`}
              />
              <button
                type="button"
                disabled={ocupado || cupoLleno}
                title="PDF, JPG, PNG o WEBP · Máximo 4 MB"
                onClick={() => {
                  setErrorGuiaLocal(null);
                  fileInputRef.current?.click();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-label text-label-sm text-light-primary transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
              >
                <AulaIcon name="upload" className="w-4 h-4 shrink-0" />
                <span>
                  {subiendoGuia
                    ? 'Subiendo...'
                    : cupoLleno
                      ? 'Límite (10)'
                      : 'Subir guía'}
                </span>
              </button>
            </div>
          </div>

          {errorGuiaLocal ? (
            <p
              role="alert"
              className="font-label text-label-sm text-on-absent-red-bg"
            >
              {errorGuiaLocal}
            </p>
          ) : null}

          {enlaces.length > 0 ? (
            <ul className="flex flex-wrap gap-gutter-xs">
              {enlaces.map((recurso, index) => {
                const url = esRecursoEnlaceObjeto(recurso)
                  ? recurso.url
                  : recurso;
                const titulo = esRecursoEnlaceObjeto(recurso)
                  ? recurso.titulo
                  : recurso;

                return (
                  <li key={`${url}-${index}`}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface px-gutter-sm py-1 font-label text-label-sm text-light-primary transition-colors duration-state-change hover:bg-light-surface-container"
                    >
                      <AulaIcon name="link" className="w-4 h-4 shrink-0" />
                      <span className="max-w-[200px] truncate">{titulo}</span>
                      <AulaIcon
                        name="external_link"
                        className="w-3.5 h-3.5 shrink-0 opacity-75"
                      />
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {guiasStorage.length > 0 ? (
            <ul className="flex flex-col gap-gutter-xs">
              {guiasStorage.map((guia) => {
                const esPdf = guia.mimeType === 'application/pdf';
                const confirmandoEsta = confirmandoGuiaPath === guia.path;
                const eliminandoEsta = eliminandoGuiaPath === guia.path;
                const abriendoEsta = abriendoGuiaPath === guia.path;

                return (
                  <li
                    key={guia.path}
                    className="rounded-lg border border-light-outline-variant bg-light-surface p-gutter-sm flex flex-col gap-gutter-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-sm px-gutter-sm py-0.5 font-mono text-mono-sm shrink-0 ${
                            esPdf
                              ? 'bg-light-primary-container text-light-on-primary-container'
                              : 'bg-light-secondary-container text-light-on-secondary-container'
                          }`}
                        >
                          <AulaIcon
                            name="file_text"
                            className="w-3.5 h-3.5 shrink-0"
                          />
                          <span>{esPdf ? 'PDF' : 'IMG'}</span>
                        </span>
                        <div className="min-w-0">
                          <p className="font-label text-label-lg text-light-on-surface truncate">
                            {guia.nombre}
                          </p>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {formatearTamanoArchivo(guia.tamanoBytes)} · Guía
                            privada
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-gutter-xs shrink-0">
                        <button
                          type="button"
                          disabled={abriendoEsta || eliminandoEsta}
                          onClick={() => void handleAbrirGuiaClick(guia.path)}
                          className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-primary transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
                        >
                          <AulaIcon
                            name="external_link"
                            className="w-4 h-4 shrink-0"
                          />
                          <span>
                            {abriendoEsta ? 'Abriendo...' : 'Abrir guía'}
                          </span>
                        </button>

                        {!confirmandoEsta ? (
                          <button
                            type="button"
                            disabled={ocupado}
                            onClick={() => setConfirmandoGuiaPath(guia.path)}
                            aria-label={`Quitar guía ${guia.nombre}`}
                            className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-sm font-label text-label-sm text-on-absent-red-bg transition-colors duration-state-change hover:bg-absent-red-bg disabled:opacity-60"
                          >
                            <AulaIcon
                              name="trash"
                              className="w-4 h-4 shrink-0"
                            />
                            <span>Quitar</span>
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {confirmandoEsta ? (
                      <div
                        role="region"
                        aria-label={`Confirmar eliminación de guía ${guia.nombre}`}
                        className="rounded-md border border-absent-red/30 bg-absent-red-bg p-gutter-sm flex flex-wrap items-center justify-between gap-gutter-xs"
                      >
                        <p className="font-label text-label-sm text-on-absent-red-bg">
                          ¿Quitar esta guía de la planeación?
                        </p>
                        <div className="flex items-center gap-gutter-xs">
                          <button
                            type="button"
                            disabled={eliminandoEsta}
                            onClick={() =>
                              void handleConfirmarEliminarGuia(guia.path)
                            }
                            className="min-h-[44px] rounded-md bg-absent-red px-gutter-md font-label text-label-sm text-light-on-error transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
                          >
                            {eliminandoEsta ? 'Quitando...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            disabled={eliminandoEsta}
                            onClick={() => setConfirmandoGuiaPath(null)}
                            className="min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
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
