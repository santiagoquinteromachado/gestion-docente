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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h3 className="text-lg font-bold text-slate-900">Crear nuevo grupo</h3>
        <p className="mt-1 text-base text-slate-600">
          Ejemplo: <span className="font-semibold text-slate-800">4°</span>,{' '}
          <span className="font-semibold text-slate-800">4° A</span> o{' '}
          <span className="font-semibold text-slate-800">5° B</span>.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-[#EF4444] bg-red-50 px-4 py-3 text-base font-medium text-red-900"
            >
              {errorMsg}
            </div>
          ) : null}

          {successMsg ? (
            <div
              role="status"
              className="rounded-xl border border-[#22C55E] bg-[#DCFCE7] px-4 py-3 text-base font-medium text-[#166534]"
            >
              {successMsg}
            </div>
          ) : null}

          <div className="space-y-2">
            <label
              htmlFor="grupo-nombre"
              className="block text-base font-semibold text-slate-900"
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
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="grupo-anio"
              className="block text-base font-semibold text-slate-900"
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
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-12 w-full rounded-xl bg-[#3B82F6] px-5 text-base font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:cursor-not-allowed disabled:bg-blue-300"
          >
            {isSubmitting ? 'Guardando grupo...' : 'Guardar grupo'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">Grupos registrados</h3>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">
            {grupos.length}
          </span>
        </div>

        {grupos.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-base text-slate-700">
            Todavía no has creado ningún grupo. Crea tu primer grupo para poder importar estudiantes y crear materias.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {grupos.map((grupo) => {
              const totalEstudiantes = conteoEstudiantesPorGrupo[grupo.id] ?? 0;
              return (
                <li
                  key={grupo.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {grupo.nombre}
                    </p>
                    <p className="text-sm text-slate-600">
                      Año lectivo {grupo.anio_lectivo}
                    </p>
                  </div>

                  <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-slate-800 border border-slate-200">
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
