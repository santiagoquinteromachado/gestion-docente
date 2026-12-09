'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ActualizarActividadSchema,
  CrearActividadSchema,
} from '@/features/calificaciones/schemas/calificaciones.schema';
import { validarTopePorcentaje } from '@/features/calificaciones/services/calculoNotas';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import type {
  ActividadEvaluativaDTO,
  CalificacionesAcciones,
} from './types';

type ModalActividadEvaluativaProps = {
  abierto: boolean;
  asignacionId: string;
  periodo: number;
  fechaPorDefecto: string;
  actividadEditar: ActividadEvaluativaDTO | null;
  actividadesPeriodo: ReadonlyArray<ActividadEvaluativaDTO>;
  onCerrar: () => void;
  onGuardada: (
    actividad: ActividadEvaluativaDTO,
    esEdicion: boolean,
  ) => void;
  onCrear: CalificacionesAcciones['crearActividadEvaluativa'];
  onActualizar: CalificacionesAcciones['actualizarActividadEvaluativa'];
};

export function ModalActividadEvaluativa({
  abierto,
  asignacionId,
  periodo,
  fechaPorDefecto,
  actividadEditar,
  actividadesPeriodo,
  onCerrar,
  onGuardada,
  onCrear,
  onActualizar,
}: ModalActividadEvaluativaProps) {
  if (!abierto) {
    return null;
  }

  return (
    <ModalActividadContenido
      key={`${actividadEditar?.id ?? 'nueva'}-${periodo}`}
      asignacionId={asignacionId}
      periodo={periodo}
      fechaPorDefecto={fechaPorDefecto}
      actividadEditar={actividadEditar}
      actividadesPeriodo={actividadesPeriodo}
      onCerrar={onCerrar}
      onGuardada={onGuardada}
      onCrear={onCrear}
      onActualizar={onActualizar}
    />
  );
}

type ModalActividadContenidoProps = Omit<ModalActividadEvaluativaProps, 'abierto'>;

function ModalActividadContenido({
  asignacionId,
  periodo,
  fechaPorDefecto,
  actividadEditar,
  actividadesPeriodo,
  onCerrar,
  onGuardada,
  onCrear,
  onActualizar,
}: ModalActividadContenidoProps) {
  const esEdicion = actividadEditar !== null;

  const [nombre, setNombre] = useState(actividadEditar?.nombre ?? '');
  const [porcentajeInput, setPorcentajeInput] = useState(() => {
    if (actividadEditar) {
      return String(actividadEditar.porcentaje);
    }
    const baseTope = validarTopePorcentaje(actividadesPeriodo, 0);
    return baseTope.disponible > 0
      ? String(Math.min(20, baseTope.disponible))
      : '';
  });
  const [fecha, setFecha] = useState(actividadEditar?.fecha ?? fechaPorDefecto);
  const [guardando, setGuardando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !guardando) {
        onCerrar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [guardando, onCerrar]);

  const topePeriodo = useMemo(() => {
    const porcentajeTexto = porcentajeInput.trim().replace(',', '.');
    const valorNumerico =
      porcentajeTexto.length > 0 && Number.isFinite(Number(porcentajeTexto))
        ? Number(porcentajeTexto)
        : 0;
    return validarTopePorcentaje(
      actividadesPeriodo,
      valorNumerico > 0 ? valorNumerico : 0,
      actividadEditar?.id,
    );
  }, [actividadesPeriodo, actividadEditar?.id, porcentajeInput]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    const porcentajeTexto = porcentajeInput.trim().replace(',', '.');
    const porcentajeNumero =
      porcentajeTexto.length > 0 ? Number(porcentajeTexto) : Number.NaN;

    if (esEdicion && actividadEditar) {
      const parsed = ActualizarActividadSchema.safeParse({
        id: actividadEditar.id,
        periodo,
        nombre,
        porcentaje: porcentajeNumero,
        fecha,
      });

      if (!parsed.success) {
        setErrorMsg(
          parsed.error.issues[0]?.message ??
            'Revisa los datos de la actividad evaluativa.',
        );
        return;
      }

      const validacion = validarTopePorcentaje(
        actividadesPeriodo,
        parsed.data.porcentaje,
        actividadEditar.id,
      );
      if (validacion.excede) {
        setErrorMsg(
          `El porcentaje supera el 100% del periodo. Disponible: ${validacion.disponible}%.`,
        );
        return;
      }

      setGuardando(true);
      try {
        const resultado = await onActualizar({
          ...parsed.data,
          asignacion_id: asignacionId,
        });
        if (!resultado.ok) {
          setErrorMsg(resultado.error);
          return;
        }
        onGuardada(resultado.data, true);
        onCerrar();
      } catch {
        setErrorMsg('No fue posible actualizar la actividad evaluativa.');
      } finally {
        setGuardando(false);
      }
      return;
    }

    const parsed = CrearActividadSchema.safeParse({
      asignacion_id: asignacionId,
      periodo,
      nombre,
      porcentaje: porcentajeNumero,
      fecha,
    });

    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ??
          'Revisa los datos de la actividad evaluativa.',
      );
      return;
    }

    const validacion = validarTopePorcentaje(
      actividadesPeriodo,
      parsed.data.porcentaje,
    );
    if (validacion.excede) {
      setErrorMsg(
        `El porcentaje supera el 100% del periodo. Disponible: ${validacion.disponible}%.`,
      );
      return;
    }

    setGuardando(true);
    try {
      const resultado = await onCrear(parsed.data);
      if (!resultado.ok) {
        setErrorMsg(resultado.error);
        return;
      }
      onGuardada(resultado.data, false);
      onCerrar();
    } catch {
      setErrorMsg('No fue posible crear la actividad evaluativa.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-actividad-titulo"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-light-on-surface/40 backdrop-blur-[2px] p-0 sm:p-gutter-lg"
    >
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={() => {
          if (!guardando) onCerrar();
        }}
      />

      <div className="relative z-10 w-full sm:max-w-lg rounded-t-xl sm:rounded-xl border border-light-outline-variant bg-light-surface-container-low p-gutter-lg md:p-gutter-xl shadow-lg flex flex-col gap-gutter-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2
              id="modal-actividad-titulo"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {esEdicion ? 'Editar actividad' : 'Nueva actividad evaluativa'}
            </h2>
            <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              Periodo {periodo} · Disponible en el periodo:{' '}
              <span className="font-mono font-semibold text-light-on-surface">
                {topePeriodo.disponible}%
              </span>
            </p>
          </div>

          <button
            type="button"
            disabled={guardando}
            onClick={onCerrar}
            aria-label="Cerrar modal de actividad"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors duration-state-change"
          >
            <AulaIcon name="close" className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="actividad-nombre-input"
              className="font-label text-label-lg text-light-on-surface"
            >
              Nombre de la actividad
            </label>
            <input
              id="actividad-nombre-input"
              type="text"
              required
              minLength={2}
              maxLength={120}
              disabled={guardando}
              value={nombre}
              onChange={(event) => {
                setNombre(event.target.value);
                setErrorMsg(null);
              }}
              placeholder="Ej. Taller de fracciones, Quiz lectura..."
              className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="actividad-porcentaje-input"
                className="font-label text-label-lg text-light-on-surface"
              >
                Porcentaje (%)
              </label>
              <input
                id="actividad-porcentaje-input"
                type="number"
                inputMode="decimal"
                required
                min={0.01}
                max={100}
                step="0.01"
                disabled={guardando}
                value={porcentajeInput}
                onChange={(event) => {
                  setPorcentajeInput(event.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Ej. 25"
                className={`min-h-12 w-full rounded-md border bg-light-surface px-gutter-md py-gutter-sm font-mono text-body-lg text-light-on-surface tabular-nums focus:border-brand-blue ${
                  topePeriodo.excede
                    ? 'border-absent-red text-on-absent-red-bg'
                    : 'border-light-outline-variant'
                }`}
              />
              <p
                className={`font-label text-label-sm tabular-nums ${
                  topePeriodo.excede
                    ? 'text-on-absent-red-bg'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {topePeriodo.excede
                  ? `Supera el 100% (total: ${topePeriodo.totalResultante}%).`
                  : `Total del periodo quedará en ${topePeriodo.totalResultante}%`}
              </p>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="actividad-fecha-input"
                className="font-label text-label-lg text-light-on-surface"
              >
                Fecha de evaluación
              </label>
              <input
                id="actividad-fecha-input"
                type="date"
                required
                disabled={guardando}
                value={fecha}
                onChange={(event) => {
                  setFecha(event.target.value);
                  setErrorMsg(null);
                }}
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-body-md text-light-on-surface focus:border-brand-blue"
              />
            </div>
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-sm font-label text-label-lg text-on-absent-red-bg"
            >
              {errorMsg}
            </div>
          ) : null}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-gutter-sm pt-gutter-xs">
            <button
              type="button"
              disabled={guardando}
              onClick={onCerrar}
              className="min-h-12 w-full sm:w-auto inline-flex items-center justify-center rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando || topePeriodo.excede}
              className="min-h-12 w-full sm:w-auto inline-flex items-center justify-center gap-gutter-xs rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
            >
              <AulaIcon name="check_circle" className="w-5 h-5 shrink-0" />
              <span>
                {guardando
                  ? 'Guardando...'
                  : esEdicion
                    ? 'Guardar cambios'
                    : 'Crear actividad'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
