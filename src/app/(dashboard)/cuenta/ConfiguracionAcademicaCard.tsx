'use client';

import { useState, type FormEvent } from 'react';
import {
  ConfiguracionAcademicaSchema,
  NOTA_MAXIMA,
  NOTA_MINIMA,
  type CantidadPeriodos,
} from '@/features/calificaciones/schemas/calificaciones.schema';
import { AulaIcon } from '@/shared/ui/AulaIcons';

export type ConfiguracionAcademicaData = {
  cantidad_periodos: CantidadPeriodos;
  nota_aprobatoria: number;
};

type ConfiguracionAcademicaCardProps = {
  initialConfiguracion: ConfiguracionAcademicaData;
  onGuardar: (input: {
    cantidad_periodos: CantidadPeriodos;
    nota_aprobatoria: number;
  }) => Promise<
    | { ok: true; data: ConfiguracionAcademicaData }
    | { ok: false; error: string }
  >;
};

const OPCIONES_PERIODOS: ReadonlyArray<{
  valor: CantidadPeriodos;
  etiqueta: string;
  descripcion: string;
}> = [
  {
    valor: 3,
    etiqueta: '3 periodos',
    descripcion: 'Trimestral',
  },
  {
    valor: 4,
    etiqueta: '4 periodos',
    descripcion: 'Bimestral',
  },
];

export function ConfiguracionAcademicaCard({
  initialConfiguracion,
  onGuardar,
}: ConfiguracionAcademicaCardProps) {
  const [cantidadPeriodos, setCantidadPeriodos] = useState<CantidadPeriodos>(
    initialConfiguracion.cantidad_periodos,
  );
  const [notaAprobatoriaInput, setNotaAprobatoriaInput] = useState<string>(
    initialConfiguracion.nota_aprobatoria.toFixed(1),
  );
  const [guardando, setGuardando] = useState(false);
  const [feedback, setFeedback] = useState<{
    tipo: 'exito' | 'error';
    texto: string;
  } | null>(null);

  const [prevConfig, setPrevConfig] = useState(initialConfiguracion);
  if (
    initialConfiguracion.cantidad_periodos !== prevConfig.cantidad_periodos ||
    initialConfiguracion.nota_aprobatoria !== prevConfig.nota_aprobatoria
  ) {
    setPrevConfig(initialConfiguracion);
    setCantidadPeriodos(initialConfiguracion.cantidad_periodos);
    setNotaAprobatoriaInput(initialConfiguracion.nota_aprobatoria.toFixed(1));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const textoNormalizado = notaAprobatoriaInput.trim().replace(',', '.');
    const notaNumero =
      textoNormalizado.length > 0 ? Number(textoNormalizado) : Number.NaN;

    const parsed = ConfiguracionAcademicaSchema.safeParse({
      cantidad_periodos: cantidadPeriodos,
      nota_aprobatoria: notaNumero,
    });

    if (!parsed.success) {
      setFeedback({
        tipo: 'error',
        texto:
          parsed.error.issues[0]?.message ??
          'Ingresa una nota aprobatoria válida entre 1.0 y 5.0.',
      });
      return;
    }

    setGuardando(true);
    try {
      const resultado = await onGuardar({
        cantidad_periodos: parsed.data.cantidad_periodos,
        nota_aprobatoria: parsed.data.nota_aprobatoria,
      });

      if (!resultado.ok) {
        setFeedback({ tipo: 'error', texto: resultado.error });
        return;
      }

      setCantidadPeriodos(resultado.data.cantidad_periodos);
      setNotaAprobatoriaInput(resultado.data.nota_aprobatoria.toFixed(1));
      setFeedback({
        tipo: 'exito',
        texto: 'Configuración académica guardada correctamente.',
      });
    } catch {
      setFeedback({
        tipo: 'error',
        texto: 'No fue posible guardar la configuración académica.',
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section
      aria-labelledby="config-academica-heading"
      className="bg-light-surface-container-low rounded-lg border border-light-outline-variant p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg"
    >
      <div className="flex items-start gap-gutter-md">
        <span className="w-11 h-11 md:w-12 md:h-12 rounded-md bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
          <AulaIcon name="clipboard_list" className="w-6 h-6" />
        </span>
        <div className="min-w-0 flex flex-col gap-gutter-xs">
          <h2
            id="config-academica-heading"
            className="font-headline text-title-md md:text-title-lg text-light-on-surface"
          >
            Configuración académica
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Define los periodos del año lectivo y la nota mínima aprobatoria para todas tus planillas.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-lg text-light-on-surface">
            Cantidad de periodos por año
          </span>
          <div
            role="radiogroup"
            aria-label="Cantidad de periodos por año"
            className="grid grid-cols-2 gap-gutter-sm"
          >
            {OPCIONES_PERIODOS.map((opcion) => {
              const seleccionada = cantidadPeriodos === opcion.valor;
              return (
                <button
                  key={opcion.valor}
                  type="button"
                  role="radio"
                  aria-checked={seleccionada}
                  disabled={guardando}
                  onClick={() => {
                    setCantidadPeriodos(opcion.valor);
                    setFeedback(null);
                  }}
                  className={`min-h-12 rounded-md border px-gutter-md py-gutter-sm flex flex-col items-start justify-center transition-colors duration-state-change ${
                    seleccionada
                      ? 'border-brand-blue bg-light-primary-container text-light-on-primary-container ring-1 ring-brand-blue'
                      : 'border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container'
                  }`}
                >
                  <span className="font-label text-label-lg">
                    {opcion.etiqueta}
                  </span>
                  <span className="font-body text-body-md opacity-80">
                    {opcion.descripcion}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="nota-aprobatoria-input"
            className="font-label text-label-lg text-light-on-surface"
          >
            Nota mínima aprobatoria
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
            <input
              id="nota-aprobatoria-input"
              type="number"
              inputMode="decimal"
              min={NOTA_MINIMA}
              max={NOTA_MAXIMA}
              step="0.1"
              required
              disabled={guardando}
              value={notaAprobatoriaInput}
              onChange={(event) => {
                setNotaAprobatoriaInput(event.target.value);
                setFeedback(null);
              }}
              className="min-h-12 w-full sm:w-36 rounded-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-mono text-title-md text-light-on-surface tabular-nums focus:border-brand-blue"
            />
            <p className="font-body text-body-md text-light-on-surface-variant">
              Escala de 1.0 a 5.0 (máximo 1 decimal). Predeterminada: 3.0.
            </p>
          </div>
        </div>

        {feedback ? (
          <div
            role={feedback.tipo === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`rounded-md border px-gutter-md py-gutter-sm font-label text-label-lg ${
              feedback.tipo === 'error'
                ? 'border-absent-red/30 bg-absent-red-bg text-on-absent-red-bg'
                : 'border-sync-green/30 bg-sync-green-bg text-on-sync-green-bg'
            }`}
          >
            {feedback.texto}
          </div>
        ) : null}

        <div className="flex sm:justify-end">
          <button
            type="submit"
            disabled={guardando}
            className="min-h-12 w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm rounded-md bg-light-primary px-gutter-xl py-gutter-sm font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
          >
            <AulaIcon name="check_circle" className="w-5 h-5 shrink-0" />
            <span>
              {guardando ? 'Guardando...' : 'Guardar configuración'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}
