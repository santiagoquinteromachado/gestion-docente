'use client';

import { useState, type FormEvent } from 'react';
import { GrupoSchema } from '../schemas/grupo.schema';
import type { AccionResultado, GrupoItem } from './types';

type GestorGruposPanelProps = {
  grupos: GrupoItem[];
  conteoEstudiantesPorGrupo: Record<string, number>;
  onCrearGrupo: (input: {
    nombre: string;
    anio_lectivo: number;
  }) => Promise<AccionResultado<GrupoItem>>;
};

export function GestorGruposPanel({
  grupos,
  conteoEstudiantesPorGrupo,
  onCrearGrupo,
}: GestorGruposPanelProps) {
  const [nombre, setNombre] = useState('');
  const [anioLectivo, setAnioLectivo] = useState('2026');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = GrupoSchema.safeParse({
      nombre,
      anio_lectivo: Number(anioLectivo),
    });

    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ?? 'Revisa los datos del grupo.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const resultado = await onCrearGrupo(parsed.data);
      if (!resultado.ok) {
        setErrorMsg(resultado.error);
        return;
      }

      setNombre('');
      setSuccessMsg(
        `Grupo "${resultado.data.nombre}" (${resultado.data.anio_lectivo}) creado correctamente.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-2">
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg sm:p-gutter-xl shadow-sm">
        <h3 className="font-headline text-title-lg text-light-on-surface">
          Crear nuevo grupo
        </h3>
        <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
          Ejemplo:{' '}
          <span className="font-semibold text-light-on-surface">4°</span>,{' '}
          <span className="font-semibold text-light-on-surface">4° A</span> o{' '}
          <span className="font-semibold text-light-on-surface">5° B</span>.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-gutter-lg flex flex-col gap-gutter-md">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-lg py-gutter-md font-body text-body-md font-medium text-on-absent-red-bg"
            >
              {errorMsg}
            </div>
          ) : null}

          {successMsg ? (
            <div
              role="status"
              className="rounded-md border border-sync-green/30 bg-sync-green-bg px-gutter-lg py-gutter-md font-body text-body-md font-medium text-on-sync-green-bg"
            >
              {successMsg}
            </div>
          ) : null}

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="grupo-nombre"
              className="font-label text-label-lg text-light-on-surface"
            >
              Nombre del grado o grupo
            </label>
            <input
              id="grupo-nombre"
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. 4°"
              maxLength={50}
              className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="grupo-anio"
              className="font-label text-label-lg text-light-on-surface"
            >
              Año lectivo
            </label>
            <input
              id="grupo-anio"
              type="number"
              inputMode="numeric"
              min={2020}
              max={2100}
              value={anioLectivo}
              onChange={(e) => setAnioLectivo(e.target.value)}
              className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-mono text-body-lg text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-12 w-full rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm transition-opacity duration-state-change hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Guardando grupo...' : 'Guardar grupo'}
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg sm:p-gutter-xl shadow-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface">
            Grupos registrados
          </h3>
          <span className="rounded-full bg-light-surface-container px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface tabular-nums">
            {grupos.length}
          </span>
        </div>

        {grupos.length === 0 ? (
          <p className="mt-gutter-lg rounded-md border border-dashed border-light-outline-variant bg-light-surface p-gutter-lg font-body text-body-md text-light-on-surface-variant">
            Todavía no has creado ningún grupo. Crea tu primer grupo para poder importar estudiantes y crear materias.
          </p>
        ) : (
          <ul className="mt-gutter-lg flex flex-col gap-gutter-sm">
            {grupos.map((grupo) => {
              const totalEstudiantes = conteoEstudiantesPorGrupo[grupo.id] ?? 0;
              return (
                <li
                  key={grupo.id}
                  className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface px-gutter-lg py-gutter-md"
                >
                  <div>
                    <p className="font-headline text-title-md text-light-on-surface">
                      {grupo.nombre}
                    </p>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant">
                      Año lectivo {grupo.anio_lectivo}
                    </p>
                  </div>

                  <span className="rounded-full bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface tabular-nums">
                    {totalEstudiantes}{' '}
                    {totalEstudiantes === 1 ? 'estudiante' : 'estudiantes'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
