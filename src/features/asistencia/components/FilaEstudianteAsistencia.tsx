'use client';

import { AulaIcon } from '@/shared/ui/AulaIcons';
import type { EstadoAsistenciaUI, EstudianteSalonItem } from './types';

type EstadoConfig = {
  value: EstadoAsistenciaUI;
  label: string;
  activeClass: string;
};

const ESTADOS_ASISTENCIA: ReadonlyArray<EstadoConfig> = [
  {
    value: 'PRESENTE',
    label: 'Presente',
    activeClass: 'bg-sync-green-bg text-on-sync-green-bg ring-1 ring-sync-green',
  },
  {
    value: 'AUSENTE',
    label: 'Ausente',
    activeClass: 'bg-absent-red-bg text-on-absent-red-bg ring-1 ring-absent-red',
  },
  {
    value: 'TARDANZA',
    label: 'Tardanza',
    activeClass:
      'bg-pending-amber-bg text-on-pending-amber-bg ring-1 ring-pending-amber',
  },
  {
    value: 'EXCUSA',
    label: 'Excusa',
    activeClass:
      'bg-light-primary-container text-light-on-primary-container ring-1 ring-brand-blue',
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
  const numeroFormateado = String(estudiante.numero_lista).padStart(2, '0');
  const inputExcusaId = `excusa-${estudiante.estudiante_id}`;

  return (
    <article
      aria-label={`Asistencia de ${estudiante.nombre_completo}`}
      className="bg-light-surface-container-low rounded-lg border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm min-w-0 flex-1">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="font-mono text-mono-sm text-light-on-surface-variant bg-light-surface-container px-gutter-sm py-gutter-xs rounded-sm tabular-nums shrink-0">
              {numeroFormateado}
            </span>
            <h3 className="font-body text-body-lg font-medium text-light-on-surface truncate">
              {estudiante.nombre_completo}
            </h3>
            {pendienteGuardar ? (
              <span
                title="Cambio pendiente de confirmar"
                className="w-2 h-2 rounded-full bg-pending-amber shrink-0"
                aria-label="Cambio pendiente"
              />
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onAbrirObservacion(estudiante)}
            aria-label={`Nota rápida para ${estudiante.nombre_completo}`}
            title={`Nota rápida para ${estudiante.nombre_completo}`}
            className="min-h-[44px] min-w-[44px] rounded-md text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-primary flex items-center justify-center shrink-0 transition-colors duration-state-change"
          >
            <AulaIcon name="edit_note" className="w-5 h-5" />
          </button>
        </div>

        <div
          role="group"
          aria-label={`Estado de asistencia para ${estudiante.nombre_completo}`}
          className="grid grid-cols-4 gap-gutter-xs md:w-[348px] shrink-0"
        >
          {ESTADOS_ASISTENCIA.map((opcion) => {
            const seleccionado = estudiante.estado === opcion.value;
            return (
              <button
                key={opcion.value}
                type="button"
                aria-pressed={seleccionado}
                onClick={() =>
                  onCambiarEstado(estudiante.estudiante_id, opcion.value)
                }
                className={`min-h-12 py-gutter-sm px-1 rounded-md font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
                  seleccionado
                    ? opcion.activeClass
                    : 'bg-light-surface-container text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {opcion.label}
              </button>
            );
          })}
        </div>
      </div>

      {estudiante.estado === 'EXCUSA' ? (
        <div className="rounded-md border border-brand-blue/30 bg-light-primary-container/35 p-gutter-md flex flex-col gap-gutter-xs">
          <label
            htmlFor={inputExcusaId}
            className="font-label text-label-sm text-light-on-surface"
          >
            Motivo de la excusa (opcional)
          </label>
          <div className="flex flex-col gap-gutter-sm sm:flex-row">
            <input
              id={inputExcusaId}
              type="text"
              maxLength={500}
              value={estudiante.observacion_excusa ?? ''}
              onChange={(event) =>
                onCambiarExcusa(estudiante.estudiante_id, event.target.value)
              }
              placeholder="Ej: Cita médica o calamidad familiar"
              className="min-h-12 flex-1 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
            />
            <button
              type="button"
              disabled={guardandoFila}
              onClick={() => onGuardarExcusa(estudiante.estudiante_id)}
              className="min-h-12 shrink-0 rounded-md bg-light-primary px-gutter-lg font-label text-label-lg text-light-on-primary transition-opacity duration-state-change hover:opacity-95 disabled:opacity-60"
            >
              {guardandoFila ? 'Guardando...' : 'Confirmar excusa'}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
