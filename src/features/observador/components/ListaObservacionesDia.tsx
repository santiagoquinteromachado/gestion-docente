'use client';

import { useState, type FormEvent } from 'react';
import type {
  AccionSalonResultado,
  CategoriaObservacionUI,
  EstudianteSalonItem,
  ObservacionSalonItem,
} from '@/features/asistencia/components/types';
import { AULA_TIMEZONE } from '@/shared/utils/fechaAula';
import { AnularObservacionSchema } from '../schemas/observacion.schema';

const CATEGORIA_META: Record<
  CategoriaObservacionUI,
  { label: string; badgeClass: string }
> = {
  TAREA: {
    label: 'Tarea',
    badgeClass: 'bg-pending-amber-bg text-on-pending-amber-bg',
  },
  CONVIVENCIA: {
    label: 'Convivencia',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  PARTICIPACION: {
    label: 'Participación',
    badgeClass: 'bg-light-primary-container text-light-on-primary-container',
  },
  ACADEMICO: {
    label: 'Académico',
    badgeClass: 'bg-subject-sci-bg text-on-subject-sci-bg',
  },
  OTRO: {
    label: 'Otro',
    badgeClass: 'bg-light-surface-container text-light-on-surface-variant',
  },
};

function formatearHoraAula(isoString: string): string {
  const fecha = new Date(isoString);
  if (Number.isNaN(fecha.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat('es-CO', {
    timeZone: AULA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(fecha);
}

type ListaObservacionesDiaProps = {
  asignacionId: string;
  observaciones: ObservacionSalonItem[];
  estudiantes: EstudianteSalonItem[];
  onAnularObservacion: (
    asignacionId: string,
    input: { id: string; motivo_anulacion: string },
  ) => Promise<
    AccionSalonResultado<{
      id: string;
      anulada: boolean;
      motivo_anulacion: string | null;
    }>
  >;
  onObservacionAnulada: (id: string, modoOffline?: boolean) => void;
};

export function ListaObservacionesDia({
  asignacionId,
  observaciones,
  estudiantes,
  onAnularObservacion,
  onObservacionAnulada,
}: ListaObservacionesDiaProps) {
  const [anulandoId, setAnulandoId] = useState<string | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [tocado, setTocado] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const observacionesActivas = observaciones.filter((obs) => !obs.anulada);
  const estudiantesPorId = new Map(
    estudiantes.map((estudiante) => [estudiante.estudiante_id, estudiante]),
  );

  function abrirConfirmacion(observacionId: string) {
    setAnulandoId(observacionId);
    setMotivoAnulacion('');
    setTocado(false);
    setErrorMsg(null);
  }

  function cancelarConfirmacion() {
    setAnulandoId(null);
    setMotivoAnulacion('');
    setTocado(false);
    setErrorMsg(null);
  }

  async function confirmarAnulacion(
    event: FormEvent<HTMLFormElement>,
    observacionId: string,
  ) {
    event.preventDefault();
    setTocado(true);
    setErrorMsg(null);

    const parsed = AnularObservacionSchema.safeParse({
      id: observacionId,
      motivo_anulacion: motivoAnulacion,
    });

    if (!parsed.success) {
      return;
    }

    setProcesando(true);
    try {
      const resultado = await onAnularObservacion(asignacionId, parsed.data);
      if (!resultado.ok) {
        setErrorMsg(resultado.error);
        return;
      }

      onObservacionAnulada(observacionId, resultado.modoOffline);
      cancelarConfirmacion();
    } finally {
      setProcesando(false);
    }
  }

  return (
    <section
      aria-labelledby="titulo-observaciones-dia"
      className="flex flex-col gap-gutter-md border-t border-light-outline-variant pt-section"
    >
      <div className="flex flex-col gap-gutter-xs">
        <h2
          id="titulo-observaciones-dia"
          className="font-headline text-title-lg text-light-on-surface"
        >
          Observaciones del día ({observacionesActivas.length})
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Notas rápidas registradas en clase. Si te equivocaste, puedes anularla dejando el motivo.
        </p>
      </div>

      {observacionesActivas.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg font-body text-body-md text-light-on-surface-variant">
          Sin observaciones registradas para esta fecha. Toca el botón{' '}
          <span className="font-semibold text-light-on-surface">+ Nota rápida</span>{' '}
          o el ícono de nota en cualquier estudiante para agregar una.
        </div>
      ) : (
        <div className="bg-light-surface-container-low rounded-lg border border-light-outline-variant divide-y divide-light-outline-variant">
          {observacionesActivas.map((obs) => {
            const estudiante = estudiantesPorId.get(obs.estudiante_id);
            const numeroLista = estudiante
              ? String(estudiante.numero_lista).padStart(2, '0')
              : '--';
            const nombreEstudiante = estudiante
              ? estudiante.nombre_completo
              : 'Estudiante del grupo';
            const meta = CATEGORIA_META[obs.categoria];
            const horaTexto = formatearHoraAula(obs.created_at);
            const enConfirmacion = anulandoId === obs.id;

            const validacionAnulacion = enConfirmacion
              ? AnularObservacionSchema.safeParse({
                  id: obs.id,
                  motivo_anulacion: motivoAnulacion,
                })
              : null;

            const errorValidacion =
              validacionAnulacion && !validacionAnulacion.success
                ? validacionAnulacion.error.issues[0]?.message ??
                  'Indica un motivo válido.'
                : null;

            return (
              <article key={obs.id} className="p-gutter-lg flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm min-w-0 flex-1 flex-wrap">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant bg-light-surface-container px-gutter-sm py-0.5 rounded-sm tabular-nums shrink-0">
                      #{numeroLista}
                    </span>
                    <h3 className="font-headline text-title-md text-light-on-surface truncate">
                      {nombreEstudiante}
                    </h3>
                    <span
                      className={`font-label text-label-sm px-gutter-sm py-0.5 rounded-full shrink-0 ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-gutter-sm shrink-0">
                    <time className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {horaTexto || obs.fecha}
                    </time>
                    {!enConfirmacion ? (
                      <button
                        type="button"
                        onClick={() => abrirConfirmacion(obs.id)}
                        className="min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-label text-label-sm text-on-absent-red-bg transition-colors duration-state-change hover:bg-absent-red-bg"
                      >
                        Anular
                      </button>
                    ) : null}
                  </div>
                </div>

                <p className="whitespace-pre-wrap font-body text-body-lg text-light-on-surface text-pretty">
                  {obs.nota_rapida}
                </p>

                {enConfirmacion ? (
                  <form
                    onSubmit={(event) => confirmarAnulacion(event, obs.id)}
                    className="mt-gutter-xs flex flex-col gap-gutter-sm rounded-md border border-absent-red/30 bg-absent-red-bg p-gutter-md"
                    noValidate
                  >
                    <label
                      htmlFor={`motivo-anulacion-${obs.id}`}
                      className="font-label text-label-lg text-on-absent-red-bg"
                    >
                      Motivo de anulación
                    </label>

                    <input
                      id={`motivo-anulacion-${obs.id}`}
                      type="text"
                      maxLength={300}
                      value={motivoAnulacion}
                      onChange={(event) => {
                        setMotivoAnulacion(event.target.value);
                        if (!tocado) {
                          setTocado(true);
                        }
                      }}
                      placeholder="Ej: Nota registrada en el estudiante equivocado"
                      className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-absent-red focus:ring-2 focus:ring-absent-red/20"
                    />

                    {tocado && errorValidacion ? (
                      <p
                        role="alert"
                        className="font-label text-label-sm text-on-absent-red-bg"
                      >
                        {errorValidacion}
                      </p>
                    ) : null}

                    {errorMsg ? (
                      <p
                        role="alert"
                        className="font-label text-label-sm text-on-absent-red-bg"
                      >
                        {errorMsg}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-gutter-sm">
                      <button
                        type="submit"
                        disabled={procesando}
                        className="min-h-12 rounded-md bg-absent-red px-gutter-lg font-label text-label-lg text-light-on-error transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
                      >
                        {procesando ? 'Anulando...' : 'Confirmar anulación'}
                      </button>

                      <button
                        type="button"
                        disabled={procesando}
                        onClick={cancelarConfirmacion}
                        className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
