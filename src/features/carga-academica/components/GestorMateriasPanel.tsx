'use client';

import { useState, type FormEvent } from 'react';
import { CargaAcademicaSchema } from '../schemas/carga.schema';
import type {
  AccionResultado,
  CargaAcademicaItem,
  CargaConGrupoItem,
  GrupoItem,
} from './types';

const PALETA_COLORES = [
  { hex: '#3B82F6', nombre: 'Azul' },
  { hex: '#10B981', nombre: 'Verde' },
  { hex: '#F59E0B', nombre: 'Ámbar' },
  { hex: '#8B5CF6', nombre: 'Violeta' },
  { hex: '#EC4899', nombre: 'Rosa' },
  { hex: '#0EA5E9', nombre: 'Celeste' },
  { hex: '#EA580C', nombre: 'Naranja' },
  { hex: '#14B8A6', nombre: 'Turquesa' },
] as const;

type GestorMateriasPanelProps = {
  grupos: GrupoItem[];
  cargas: CargaConGrupoItem[];
  onCrearCarga: (input: {
    grupo_id: string;
    materia: string;
    color_hex: string;
  }) => Promise<AccionResultado<CargaAcademicaItem>>;
  onCambiarEstadoCarga: (input: {
    id: string;
    activa: boolean;
  }) => Promise<AccionResultado<CargaAcademicaItem>>;
};

export function GestorMateriasPanel({
  grupos,
  cargas,
  onCrearCarga,
  onCambiarEstadoCarga,
}: GestorMateriasPanelProps) {
  const [grupoSeleccionado, setGrupoSeleccionado] = useState('');
  const [materia, setMateria] = useState('');
  const [colorHex, setColorHex] = useState<string>('#3B82F6');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const effectiveGrupoId =
    grupos.some((g) => g.id === grupoSeleccionado)
      ? grupoSeleccionado
      : (grupos[0]?.id ?? '');

  const cargasActivas = cargas.filter((c) => c.activa);
  const cargasArchivadas = cargas.filter((c) => !c.activa);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = CargaAcademicaSchema.safeParse({
      grupo_id: effectiveGrupoId,
      materia,
      color_hex: colorHex,
    });

    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ?? 'Revisa los datos de la materia.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const resultado = await onCrearCarga(parsed.data);
      if (!resultado.ok) {
        setErrorMsg(resultado.error);
        return;
      }

      setMateria('');
      setSuccessMsg(
        `Materia "${resultado.data.materia}" agregada a tus clases activas.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleEstado(carga: CargaConGrupoItem) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setTogglingId(carga.id);

    try {
      const siguienteEstado = !carga.activa;
      const resultado = await onCambiarEstadoCarga({
        id: carga.id,
        activa: siguienteEstado,
      });

      if (!resultado.ok) {
        setErrorMsg(resultado.error);
        return;
      }

      setSuccessMsg(
        siguienteEstado
          ? `"${carga.materia}" fue reactivada en tu pantalla principal.`
          : `"${carga.materia}" fue archivada.`,
      );
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h3 className="text-lg font-bold text-slate-900">
          Crear materia de clase
        </h3>
        <p className="mt-1 text-base text-slate-600">
          Asigna un color claro a cada materia o grado para reconocerla de un vistazo.
        </p>

        {grupos.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-base text-slate-700">
            Primero crea un grupo (por ejemplo, <strong>4°</strong> o{' '}
            <strong>5°</strong>) en la pestaña <strong>Grupos</strong>.
          </div>
        ) : (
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
                htmlFor="materia-grupo"
                className="block text-base font-semibold text-slate-900"
              >
                Grupo
              </label>
              <select
                id="materia-grupo"
                value={effectiveGrupoId}
                onChange={(e) => setGrupoSeleccionado(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
              >
                {grupos.map((grupo) => (
                  <option key={grupo.id} value={grupo.id}>
                    {grupo.nombre} — Año {grupo.anio_lectivo}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="materia-nombre"
                className="block text-base font-semibold text-slate-900"
              >
                Nombre de la materia
              </label>
              <input
                id="materia-nombre"
                type="text"
                value={materia}
                onChange={(e) => setMateria(e.target.value)}
                placeholder="Ej. Ciencias Naturales"
                maxLength={100}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-base font-semibold text-slate-900">
                Color identificador
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PALETA_COLORES.map((color) => {
                  const seleccionado = colorHex.toUpperCase() === color.hex;
                  return (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => setColorHex(color.hex)}
                      aria-pressed={seleccionado}
                      className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 ${
                        seleccionado
                          ? 'border-slate-900 bg-slate-100 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: color.hex }}
                        className="h-5 w-5 shrink-0 rounded-full border border-slate-300"
                      />
                      <span>{color.nombre}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-12 w-full rounded-xl bg-[#3B82F6] px-5 text-base font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:cursor-not-allowed disabled:bg-blue-300"
            >
              {isSubmitting ? 'Guardando materia...' : 'Crear materia'}
            </button>
          </form>
        )}
      </section>

      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">
            Materias activas y archivadas
          </h3>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">
            {cargas.length}
          </span>
        </div>

        {cargas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-base text-slate-700">
            Aún no hay materias registradas.
          </p>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <h4 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                Activas ({cargasActivas.length})
              </h4>
              {cargasActivas.length === 0 ? (
                <p className="text-base text-slate-600">
                  No hay materias activas en este momento.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {cargasActivas.map((carga) => (
                    <li
                      key={carga.id}
                      style={{ borderLeftColor: carga.color_hex }}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-[6px] bg-slate-50 px-4 py-3"
                    >
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {carga.materia}
                        </p>
                        <p className="text-sm text-slate-600">
                          {carga.grupo?.nombre ?? 'Sin grupo'}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={togglingId === carga.id}
                        onClick={() => handleToggleEstado(carga)}
                        className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60"
                      >
                        {togglingId === carga.id ? 'Actualizando...' : 'Archivar'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cargasArchivadas.length > 0 ? (
              <div className="space-y-2.5 border-t border-slate-200 pt-4">
                <h4 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                  Archivadas ({cargasArchivadas.length})
                </h4>
                <ul className="space-y-2.5">
                  {cargasArchivadas.map((carga) => (
                    <li
                      key={carga.id}
                      style={{ borderLeftColor: carga.color_hex }}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-[6px] bg-slate-50 px-4 py-3 opacity-85"
                    >
                      <div>
                        <p className="text-base font-semibold text-slate-800">
                          {carga.materia}
                        </p>
                        <p className="text-sm text-slate-600">
                          {carga.grupo?.nombre ?? 'Sin grupo'} · Archivada
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={togglingId === carga.id}
                        onClick={() => handleToggleEstado(carga)}
                        className="min-h-12 rounded-xl border border-[#3B82F6] bg-white px-4 text-base font-semibold text-[#3B82F6] transition-colors hover:bg-blue-50 disabled:opacity-60"
                      >
                        {togglingId === carga.id ? 'Actualizando...' : 'Reactivar'}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
