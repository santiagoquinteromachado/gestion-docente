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
  TAREA: { label: 'Tarea', badgeClass: 'bg-blue-100 text-blue-900' },
  CONVIVENCIA: {
    label: 'Convivencia',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
  PARTICIPACION: {
    label: 'Participación',
    badgeClass: 'bg-[#DCFCE7] text-[#166534]',
  },
  ACADEMICO: {
    label: 'Académico',
    badgeClass: 'bg-slate-200 text-slate-900',
  },
  OTRO: { label: 'Otro', badgeClass: 'bg-slate-100 text-slate-800' },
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
      className="space-y-4 border-t border-slate-200 pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="titulo-observaciones-dia"
            className="text-2xl font-bold tracking-tight text-slate-900"
          >
            Observaciones del día ({observacionesActivas.length})
          </h2>
          <p className="mt-1 text-base text-slate-600">
            Notas rápidas registradas en clase. Si te equivocaste, puedes anularla dejando el motivo.
          </p>
        </div>
      </div>

      {observacionesActivas.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-base text-slate-700">
          Sin observaciones registradas para esta fecha. Toca el botón{' '}
          <span className="font-semibold text-slate-900">Observación</span> en
          cualquier estudiante para agregar una.
        </div>
      ) : (
        <div className="space-y-3">
          {observacionesActivas.map((obs) => {
            const estudiante = estudiantesPorId.get(obs.estudiante_id);
            const nombreEstudiante = estudiante
              ? `#${estudiante.numero_lista} · ${estudiante.nombre_completo}`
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
              <article
                key={obs.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-sm font-medium text-slate-500">
                        {obs.fecha}
                        {horaTexto ? ` · ${horaTexto}` : ''}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900">
                      {nombreEstudiante}
                    </h3>
                  </div>

                  {!enConfirmacion ? (
                    <button
                      type="button"
                      onClick={() => abrirConfirmacion(obs.id)}
                      className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
                    >
                      Anular
                    </button>
                  ) : null}
                </div>

                <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-slate-800">
                  {obs.nota_rapida}
                </p>

                {enConfirmacion ? (
                  <form
                    onSubmit={(event) => confirmarAnulacion(event, obs.id)}
                    className="mt-4 space-y-3 rounded-xl border border-red-200 bg-red-50/70 p-4"
                    noValidate
                  >
                    <label
                      htmlFor={`motivo-anulacion-${obs.id}`}
                      className="block text-base font-semibold text-slate-900"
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
                      className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#EF4444] focus:outline-none focus:ring-2 focus:ring-[#EF4444]/30"
                    />

                    {tocado && errorValidacion ? (
                      <p role="alert" className="text-sm font-semibold text-[#EF4444]">
                        {errorValidacion}
                      </p>
                    ) : null}

                    {errorMsg ? (
                      <p role="alert" className="text-sm font-semibold text-[#EF4444]">
                        {errorMsg}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={procesando}
                        className="min-h-12 rounded-xl bg-[#EF4444] px-4 text-base font-semibold text-white transition-colors hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-[#EF4444]/40 disabled:opacity-60"
                      >
                        {procesando ? 'Anulando...' : 'Confirmar anulación'}
                      </button>

                      <button
                        type="button"
                        disabled={procesando}
                        onClick={cancelarConfirmacion}
                        className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:opacity-60"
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
