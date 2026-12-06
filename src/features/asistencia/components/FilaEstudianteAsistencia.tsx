'use client';

import type { EstadoAsistenciaUI, EstudianteSalonItem } from './types';

type EstadoConfig = {
  value: EstadoAsistenciaUI;
  label: string;
  selectedClasses: string;
  badgeClasses: string;
};

const ESTADOS_ASISTENCIA: ReadonlyArray<EstadoConfig> = [
  {
    value: 'PRESENTE',
    label: 'Presente',
    selectedClasses:
      'border-[#166534] bg-[#DCFCE7] text-[#166534] shadow-xs',
    badgeClasses: 'bg-[#DCFCE7] text-[#166534]',
  },
  {
    value: 'AUSENTE',
    label: 'Ausente',
    selectedClasses: 'border-[#EF4444] bg-[#EF4444] text-white shadow-xs',
    badgeClasses: 'bg-[#EF4444] text-white',
  },
  {
    value: 'TARDANZA',
    label: 'Tardanza',
    selectedClasses:
      'border-[#92400E] bg-[#FEF3C7] text-[#92400E] shadow-xs',
    badgeClasses: 'bg-[#FEF3C7] text-[#92400E]',
  },
  {
    value: 'EXCUSA',
    label: 'Excusa',
    selectedClasses: 'border-blue-600 bg-blue-100 text-blue-900 shadow-xs',
    badgeClasses: 'bg-blue-100 text-blue-900',
  },
];

type FilaEstudianteAsistenciaProps = {
  estudiante: EstudianteSalonItem;
  pendienteGuardar: boolean;
  guardandoFila: boolean;
  onCambiarEstado: (
    estudianteId: string,
    nuevoEstado: EstadoAsistenciaUI,
  ) => void;
  onCambiarExcusa: (estudianteId: string, observacion: string) => void;
  onGuardarExcusa: (estudianteId: string) => void;
  onAbrirObservacion: (estudiante: EstudianteSalonItem) => void;
};

export function FilaEstudianteAsistencia({
  estudiante,
  pendienteGuardar,
  guardandoFila,
  onCambiarEstado,
  onCambiarExcusa,
  onGuardarExcusa,
  onAbrirObservacion,
}: FilaEstudianteAsistenciaProps) {
  const estadoActual =
    ESTADOS_ASISTENCIA.find((item) => item.value === estudiante.estado) ??
    ESTADOS_ASISTENCIA[0];
  const inputExcusaId = `excusa-${estudiante.estudiante_id}`;

  return (
    <article
      aria-label={`Asistencia de ${estudiante.nombre_completo}`}
      className={`rounded-2xl border bg-white p-4 shadow-xs transition-colors sm:p-5 ${
        estudiante.estado !== 'PRESENTE'
          ? 'border-slate-300'
          : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="inline-flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 px-2.5 text-base font-bold text-slate-900">
            #{estudiante.numero_lista}
          </span>

          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold leading-snug text-slate-900">
              {estudiante.nombre_completo}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-semibold ${estadoActual.badgeClasses}`}
              >
                {estadoActual.label}
              </span>
              {pendienteGuardar ? (
                <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]">
                  Cambio sin guardar
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onAbrirObservacion(estudiante)}
          className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40"
        >
          Observación
        </button>
      </div>

      <div
        role="group"
        aria-label={`Estado de asistencia para ${estudiante.nombre_completo}`}
        className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {ESTADOS_ASISTENCIA.map((opcion) => {
          const seleccionado = estudiante.estado === opcion.value;
          return (
            <button
              key={opcion.value}
              type="button"
              aria-pressed={seleccionado}
              disabled={guardandoFila}
              onClick={() =>
                onCambiarEstado(estudiante.estudiante_id, opcion.value)
              }
              className={`min-h-12 rounded-xl border px-3 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:opacity-60 ${
                seleccionado
                  ? opcion.selectedClasses
                  : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              {opcion.label}
            </button>
          );
        })}
      </div>

      {estudiante.estado === 'EXCUSA' ? (
        <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
          <label
            htmlFor={inputExcusaId}
            className="block text-base font-semibold text-slate-900"
          >
            Motivo de la excusa (opcional)
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id={inputExcusaId}
              type="text"
              maxLength={500}
              value={estudiante.observacion_excusa ?? ''}
              onChange={(event) =>
                onCambiarExcusa(estudiante.estudiante_id, event.target.value)
              }
              placeholder="Ej: Cita médica o calamidad familiar"
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
            />
            <button
              type="button"
              disabled={guardandoFila}
              onClick={() => onGuardarExcusa(estudiante.estudiante_id)}
              className="min-h-12 shrink-0 rounded-xl border border-blue-700 bg-blue-700 px-4 text-base font-semibold text-white transition-colors hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:opacity-60"
            >
              {guardandoFila ? 'Guardando...' : 'Confirmar excusa'}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
