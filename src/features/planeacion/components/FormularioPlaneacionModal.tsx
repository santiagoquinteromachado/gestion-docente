'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { useEstadoConexion } from '@/shared/ui/useEstadoConexion';
import {
  ActualizarPlaneacionSchema,
  CrearPlaneacionSchema,
  RecursoPlaneacionSchema,
  esRecursoEnlaceObjeto,
  esRecursoStorageGuia,
  esRecursoUrlString,
  type RecursoPlaneacionMixto,
  type RecursoStorageGuia,
} from '../schemas/planeacion.schema';
import type {
  AccionPlaneacionResultado,
  ActualizarPlaneacionPayload,
  CrearPlaneacionPayload,
  MateriaPlaneacionItem,
  PlaneacionItem,
  RecursoEnlaceItem,
} from './types';

function extraerEnlacesEditables(
  recursos: ReadonlyArray<RecursoPlaneacionMixto>,
): RecursoEnlaceItem[] {
  const enlaces: RecursoEnlaceItem[] = [];

  for (const recurso of recursos) {
    if (esRecursoEnlaceObjeto(recurso)) {
      enlaces.push({
        titulo: recurso.titulo,
        url: recurso.url,
      });
    } else if (esRecursoUrlString(recurso)) {
      enlaces.push({
        titulo: recurso,
        url: recurso,
      });
    }
  }

  return enlaces;
}

function extraerAdjuntosStorage(
  recursos: ReadonlyArray<RecursoPlaneacionMixto>,
): RecursoStorageGuia[] {
  return recursos.filter(esRecursoStorageGuia);
}

function formatearTamanoCorto(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type FormularioPlaneacionModalProps = {
  abierto: boolean;
  planeacionEditar: PlaneacionItem | null;
  materiasActivas: MateriaPlaneacionItem[];
  fechaHoy: string;
  onCerrar: () => void;
  onCrear: (input: CrearPlaneacionPayload) => Promise<string | null>;
  onActualizar: (input: ActualizarPlaneacionPayload) => Promise<string | null>;
  onGenerarJustificacionIa: (input: {
    asignacion_id: string;
    tema: string;
    objetivo_pedagogico?: string | null;
  }) => Promise<AccionPlaneacionResultado<{ justificacion: string }>>;
};

export function FormularioPlaneacionModal({
  abierto,
  planeacionEditar,
  materiasActivas,
  fechaHoy,
  onCerrar,
  onCrear,
  onActualizar,
  onGenerarJustificacionIa,
}: FormularioPlaneacionModalProps) {
  const sessionKey = `${abierto ? 'open' : 'closed'}-${planeacionEditar?.id ?? 'new'}-${fechaHoy}`;
  const [prevSessionKey, setPrevSessionKey] = useState(sessionKey);

  const [asignacionId, setAsignacionId] = useState<string>(
    planeacionEditar?.asignacion_id ?? materiasActivas[0]?.id ?? '',
  );
  const [fechaClase, setFechaClase] = useState<string>(
    planeacionEditar?.fecha_clase ?? fechaHoy,
  );
  const [tema, setTema] = useState<string>(planeacionEditar?.tema ?? '');
  const [objetivoPedagogico, setObjetivoPedagogico] = useState<string>(
    planeacionEditar?.objetivo_pedagogico ?? '',
  );
  const [justificacionIa, setJustificacionIa] = useState<string>(
    planeacionEditar?.justificacion_ia ?? '',
  );
  const [enlaces, setEnlaces] = useState<RecursoEnlaceItem[]>(() =>
    extraerEnlacesEditables(planeacionEditar?.recursos_urls ?? []),
  );
  const [adjuntosStorage, setAdjuntosStorage] = useState<RecursoStorageGuia[]>(
    () => extraerAdjuntosStorage(planeacionEditar?.recursos_urls ?? []),
  );
  const [ejecutada, setEjecutada] = useState<boolean>(
    planeacionEditar?.ejecutada ?? false,
  );

  const [nuevoTituloRecurso, setNuevoTituloRecurso] = useState('');
  const [nuevaUrlRecurso, setNuevaUrlRecurso] = useState('');
  const [errorRecurso, setErrorRecurso] = useState<string | null>(null);
  const [tocado, setTocado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [generandoIa, setGenerandoIa] = useState(false);
  const [errorIa, setErrorIa] = useState<string | null>(null);
  const [avisoIa, setAvisoIa] = useState<string | null>(null);

  const enLinea = useEstadoConexion();

  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    setAsignacionId(
      planeacionEditar?.asignacion_id ?? materiasActivas[0]?.id ?? '',
    );
    setFechaClase(planeacionEditar?.fecha_clase ?? fechaHoy);
    setTema(planeacionEditar?.tema ?? '');
    setObjetivoPedagogico(planeacionEditar?.objetivo_pedagogico ?? '');
    setJustificacionIa(planeacionEditar?.justificacion_ia ?? '');
    setEnlaces(extraerEnlacesEditables(planeacionEditar?.recursos_urls ?? []));
    setAdjuntosStorage(
      extraerAdjuntosStorage(planeacionEditar?.recursos_urls ?? []),
    );
    setEjecutada(planeacionEditar?.ejecutada ?? false);
    setNuevoTituloRecurso('');
    setNuevaUrlRecurso('');
    setErrorRecurso(null);
    setTocado(false);
    setErrorServidor(null);
    setGenerandoIa(false);
    setErrorIa(null);
    setAvisoIa(null);
  }

  useEffect(() => {
    if (!abierto) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !guardando) {
        onCerrar();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierto, guardando, onCerrar]);

  if (!abierto) {
    return null;
  }

  const esEdicion = planeacionEditar !== null;
  const totalRecursos = enlaces.length + adjuntosStorage.length;
  const recursosCombinados: RecursoPlaneacionMixto[] = [
    ...enlaces,
    ...adjuntosStorage,
  ];

  const payloadBase: CrearPlaneacionPayload = {
    asignacion_id: asignacionId,
    fecha_clase: fechaClase,
    tema,
    objetivo_pedagogico:
      objetivoPedagogico.trim().length > 0 ? objetivoPedagogico : null,
    justificacion_ia:
      justificacionIa.trim().length > 0 ? justificacionIa : null,
    recursos_urls: recursosCombinados,
    ejecutada,
  };

  const validacion = esEdicion
    ? ActualizarPlaneacionSchema.safeParse({
        ...payloadBase,
        id: planeacionEditar.id,
      })
    : CrearPlaneacionSchema.safeParse(payloadBase);

  const errorValidacion = !validacion.success
    ? validacion.error.issues[0]?.message ??
      'Revisa los campos de la planeación.'
    : null;

  function agregarRecurso() {
    setErrorRecurso(null);

    if (totalRecursos >= 10) {
      setErrorRecurso('Puedes adjuntar máximo 10 recursos por clase.');
      return;
    }

    const parsedRecurso = RecursoPlaneacionSchema.safeParse({
      titulo: nuevoTituloRecurso,
      url: nuevaUrlRecurso,
    });

    if (!parsedRecurso.success) {
      setErrorRecurso(
        parsedRecurso.error.issues[0]?.message ??
          'Revisa el título y la URL del recurso.',
      );
      return;
    }

    setEnlaces((prev) => [...prev, parsedRecurso.data]);
    setNuevoTituloRecurso('');
    setNuevaUrlRecurso('');
  }

  function eliminarEnlace(index: number) {
    setEnlaces((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleGenerarJustificacionIa() {
    if (
      !enLinea ||
      guardando ||
      generandoIa ||
      materiasActivas.length === 0 ||
      tema.trim().length < 3 ||
      !asignacionId
    ) {
      return;
    }

    setErrorIa(null);
    setAvisoIa(null);
    setGenerandoIa(true);
    try {
      const resultado = await onGenerarJustificacionIa({
        asignacion_id: asignacionId,
        tema: tema.trim(),
        objetivo_pedagogico:
          objetivoPedagogico.trim().length > 0
            ? objetivoPedagogico.trim()
            : null,
      });

      if (!resultado.ok) {
        setErrorIa(resultado.error);
        return;
      }

      setJustificacionIa(resultado.data.justificacion);
      setAvisoIa(
        'Borrador sugerido por IA. Revisa y ajusta el texto antes de guardar.',
      );
      if (!tocado) {
        setTocado(true);
      }
    } catch {
      setErrorIa(
        'No fue posible generar la justificación pedagógica en este momento.',
      );
    } finally {
      setGenerandoIa(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTocado(true);
    setErrorServidor(null);

    if (!validacion.success) {
      return;
    }

    setGuardando(true);
    try {
      const error = esEdicion
        ? await onActualizar({
            ...validacion.data,
            id: planeacionEditar.id,
          })
        : await onCrear(validacion.data);

      if (error) {
        setErrorServidor(error);
        return;
      }

      onCerrar();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-[2px] flex items-stretch md:items-center justify-center md:p-gutter-lg"
      onClick={(event) => {
        if (event.target === event.currentTarget && !guardando) {
          onCerrar();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-planeacion-titulo"
        className="w-full max-w-[480px] md:max-w-2xl min-h-screen md:min-h-0 md:max-h-[92vh] bg-light-surface-container-low md:rounded-xl md:border md:border-light-outline-variant md:shadow-xl flex flex-col justify-between overflow-hidden"
      >
        <header className="px-page-margin md:px-gutter-xl py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              disabled={guardando}
              onClick={onCerrar}
              aria-label="Cerrar formulario de planeación"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full hover:bg-light-surface-container text-light-on-surface transition-colors duration-state-change disabled:opacity-60"
            >
              <AulaIcon name="close" className="w-5 h-5" />
            </button>
            <h2
              id="modal-planeacion-titulo"
              className="font-headline text-title-lg text-light-on-surface"
            >
              {esEdicion ? 'Editar planeación' : 'Nueva planeación'}
            </h2>
          </div>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 flex flex-col justify-between overflow-hidden"
        >
          <div className="flex-1 px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg overflow-y-auto">
            {/* Materia y fecha */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="plan-materia"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Materia y grupo
                </label>
                <select
                  id="plan-materia"
                  disabled={guardando}
                  value={asignacionId}
                  onChange={(event) => {
                    setAsignacionId(event.target.value);
                    if (!tocado) setTocado(true);
                  }}
                  className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface disabled:opacity-60"
                >
                  {materiasActivas.length === 0 ? (
                    <option value="">No hay materias activas</option>
                  ) : (
                    materiasActivas.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.materia} · {m.grupoNombre}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="plan-fecha"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Fecha de clase
                </label>
                <input
                  id="plan-fecha"
                  type="date"
                  disabled={guardando}
                  value={fechaClase}
                  onChange={(event) => {
                    setFechaClase(event.target.value);
                    if (!tocado) setTocado(true);
                  }}
                  className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-md text-light-on-surface disabled:opacity-60"
                />
              </div>
            </div>

            {/* Tema */}
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label
                  htmlFor="plan-tema"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Tema de la clase
                </label>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {tema.trim().length}/200
                </span>
              </div>
              <input
                id="plan-tema"
                type="text"
                maxLength={200}
                disabled={guardando}
                value={tema}
                onChange={(event) => {
                  setTema(event.target.value);
                  if (!tocado) setTocado(true);
                }}
                placeholder="Ej: Fracciones equivalentes con material concreto"
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 disabled:opacity-60"
              />
            </div>

            {/* Objetivo pedagógico */}
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label
                  htmlFor="plan-objetivo"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Objetivo pedagógico (opcional)
                </label>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {objetivoPedagogico.trim().length}/2000
                </span>
              </div>
              <textarea
                id="plan-objetivo"
                rows={3}
                maxLength={2000}
                disabled={guardando}
                value={objetivoPedagogico}
                onChange={(event) => {
                  setObjetivoPedagogico(event.target.value);
                  if (!tocado) setTocado(true);
                }}
                placeholder="Describe qué aprenderán los estudiantes y las actividades clave..."
                className="w-full min-h-[100px] rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 disabled:opacity-60"
              />
            </div>

            {/* Justificación pedagógica (opcional, asistida por IA) */}
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <label
                    htmlFor="plan-justificacion"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Justificación pedagógica (opcional)
                  </label>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {justificacionIa.trim().length}/2500
                  </span>
                </div>

                <button
                  type="button"
                  disabled={
                    !enLinea ||
                    guardando ||
                    generandoIa ||
                    materiasActivas.length === 0 ||
                    tema.trim().length < 3
                  }
                  onClick={() => void handleGenerarJustificacionIa()}
                  className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-light-primary transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
                >
                  <AulaIcon name="sparkles" className="w-4 h-4 shrink-0" />
                  <span>
                    {generandoIa
                      ? 'Generando...'
                      : 'Generar justificación con IA'}
                  </span>
                </button>
              </div>

              <textarea
                id="plan-justificacion"
                rows={4}
                maxLength={2500}
                disabled={guardando || generandoIa}
                value={justificacionIa}
                onChange={(event) => {
                  setJustificacionIa(event.target.value);
                  setErrorIa(null);
                  if (!tocado) setTocado(true);
                }}
                placeholder="Sustenta por qué es pertinente esta clase para el grupo o solicita un borrador con IA..."
                className="w-full min-h-[112px] rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 disabled:opacity-60"
              />

              {!enLinea ? (
                <p className="font-label text-label-sm text-on-pending-amber-bg">
                  Conéctate a internet para generar sugerencias con IA.
                </p>
              ) : null}

              {avisoIa ? (
                <p
                  role="status"
                  className="rounded-md border border-brand-blue/25 bg-light-primary-container/50 px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-primary-container"
                >
                  {avisoIa}
                </p>
              ) : null}

              {errorIa ? (
                <p
                  role="alert"
                  className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-xs font-label text-label-sm text-on-absent-red-bg"
                >
                  {errorIa}
                </p>
              ) : null}
            </div>

            {/* Enlaces externos y guías privadas preservadas */}
            <section
              aria-labelledby="plan-recursos-heading"
              className="rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <h3
                  id="plan-recursos-heading"
                  className="font-label text-label-lg text-light-on-surface tabular-nums"
                >
                  Enlaces de apoyo ({totalRecursos}/10 recursos totales)
                </h3>
              </div>

              {adjuntosStorage.length > 0 ? (
                <div className="rounded-md border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
                  <p className="font-label text-label-sm text-light-on-surface">
                    Guías privadas adjuntas ({adjuntosStorage.length}) · Se
                    conservan automáticamente y puedes gestionarlas desde la
                    tarjeta de la clase.
                  </p>
                  <ul className="flex flex-wrap gap-gutter-xs">
                    {adjuntosStorage.map((guia) => (
                      <li
                        key={guia.path}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-0.5 font-label text-label-sm text-light-on-surface-variant"
                      >
                        <AulaIcon
                          name="file_text"
                          className="w-3.5 h-3.5 shrink-0 text-light-primary"
                        />
                        <span className="max-w-[180px] truncate">
                          {guia.nombre}
                        </span>
                        <span className="font-mono text-mono-sm">
                          ({formatearTamanoCorto(guia.tamanoBytes)})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {enlaces.length > 0 ? (
                <ul className="flex flex-col gap-gutter-xs">
                  {enlaces.map((rec, index) => (
                    <li
                      key={`${rec.url}-${index}`}
                      className="rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-xs flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-label text-label-lg text-light-on-surface truncate">
                          {rec.titulo}
                        </p>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                          {rec.url}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => eliminarEnlace(index)}
                        aria-label={`Quitar recurso ${rec.titulo}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md text-on-absent-red-bg hover:bg-absent-red-bg"
                      >
                        <AulaIcon name="trash" className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-gutter-sm items-end">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="recurso-titulo"
                    className="font-label text-label-sm text-light-on-surface-variant"
                  >
                    Título del recurso
                  </label>
                  <input
                    id="recurso-titulo"
                    type="text"
                    maxLength={120}
                    disabled={guardando}
                    value={nuevoTituloRecurso}
                    onChange={(event) => {
                      setNuevoTituloRecurso(event.target.value);
                      setErrorRecurso(null);
                    }}
                    placeholder="Ej: Video interactivo"
                    className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-body text-body-md text-light-on-surface"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="recurso-url"
                    className="font-label text-label-sm text-light-on-surface-variant"
                  >
                    URL (https://...)
                  </label>
                  <input
                    id="recurso-url"
                    type="url"
                    maxLength={500}
                    disabled={guardando}
                    value={nuevaUrlRecurso}
                    onChange={(event) => {
                      setNuevaUrlRecurso(event.target.value);
                      setErrorRecurso(null);
                    }}
                    placeholder="https://..."
                    className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-body text-body-md text-light-on-surface"
                  />
                </div>

                <button
                  type="button"
                  disabled={guardando || totalRecursos >= 10}
                  onClick={agregarRecurso}
                  className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-lg text-light-primary transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
                >
                  <AulaIcon name="add" className="w-5 h-5 shrink-0" />
                  <span>Agregar</span>
                </button>
              </div>

              {errorRecurso ? (
                <p
                  role="alert"
                  className="font-label text-label-sm text-on-absent-red-bg"
                >
                  {errorRecurso}
                </p>
              ) : null}
            </section>

            {/* Checkbox ejecutada */}
            <label className="min-h-12 flex items-center gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                disabled={guardando}
                checked={ejecutada}
                onChange={(event) => setEjecutada(event.target.checked)}
                className="w-5 h-5 accent-light-primary rounded-sm"
              />
              <span className="font-label text-label-lg text-light-on-surface">
                Marcar clase como ya ejecutada
              </span>
            </label>

            {tocado && errorValidacion ? (
              <p
                role="alert"
                className="font-label text-label-sm text-on-absent-red-bg"
              >
                {errorValidacion}
              </p>
            ) : null}

            {errorServidor ? (
              <p
                role="alert"
                className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-sm font-body text-body-md text-on-absent-red-bg"
              >
                {errorServidor}
              </p>
            ) : null}
          </div>

          <footer className="px-page-margin md:px-gutter-xl py-gutter-lg border-t border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-end gap-gutter-sm shrink-0">
            <button
              type="button"
              disabled={guardando}
              onClick={onCerrar}
              className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando || materiasActivas.length === 0}
              className="min-h-12 inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
            >
              <AulaIcon name="check" className="w-5 h-5 shrink-0" />
              <span>
                {guardando
                  ? 'Guardando...'
                  : esEdicion
                    ? 'Guardar cambios'
                    : 'Crear planeación'}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
