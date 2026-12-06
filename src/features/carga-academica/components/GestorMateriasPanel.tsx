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
    <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-2">
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg sm:p-gutter-xl shadow-sm">
        <h3 className="font-headline text-title-lg text-light-on-surface">
          Crear materia de clase
        </h3>
        <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
          Asigna un color claro a cada materia o grado para reconocerla de un vistazo.
        </p>

        {grupos.length === 0 ? (
          <div className="mt-gutter-lg rounded-md border border-dashed border-light-outline-variant bg-light-surface p-gutter-lg font-body text-body-md text-light-on-surface-variant">
            Primero crea un grupo (por ejemplo,{' '}
            <strong className="text-light-on-surface">4°</strong> o{' '}
            <strong className="text-light-on-surface">5°</strong>) en la pestaña{' '}
            <strong className="text-light-on-surface">Grupos</strong>.
          </div>
        ) : (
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
                htmlFor="materia-grupo"
                className="font-label text-label-lg text-light-on-surface"
              >
                Grupo
              </label>
              <select
                id="materia-grupo"
                value={effectiveGrupoId}
                onChange={(e) => setGrupoSeleccionado(e.target.value)}
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-body text-body-lg text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
              >
                {grupos.map((grupo) => (
                  <option key={grupo.id} value={grupo.id}>
                    {grupo.nombre} — Año {grupo.anio_lectivo}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="materia-nombre"
                className="font-label text-label-lg text-light-on-surface"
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
                className="min-h-12 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-light-on-surface">
                Color identificador
              </span>
              <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
                {PALETA_COLORES.map((color) => {
                  const seleccionado = colorHex.toUpperCase() === color.hex;
                  return (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => setColorHex(color.hex)}
                      aria-pressed={seleccionado}
                      className={`flex min-h-12 items-center gap-gutter-sm rounded-md border px-gutter-md font-label text-label-sm transition-colors duration-state-change ${
                        seleccionado
                          ? 'border-brand-blue bg-light-primary-container text-light-on-primary-container'
                          : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: color.hex }}
                        className="h-4 w-4 shrink-0 rounded-full border border-light-outline-variant"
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
              className="min-h-12 w-full rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm transition-opacity duration-state-change hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Guardando materia...' : 'Crear materia'}
            </button>
          </form>
        )}
      </section>

      <section className="flex flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg sm:p-gutter-xl shadow-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface">
            Materias activas y archivadas
          </h3>
          <span className="rounded-full bg-light-surface-container px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface tabular-nums">
            {cargas.length}
          </span>
        </div>

        {cargas.length === 0 ? (
          <p className="rounded-md border border-dashed border-light-outline-variant bg-light-surface p-gutter-lg font-body text-body-md text-light-on-surface-variant">
            Aún no hay materias registradas.
          </p>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm">
              <h4 className="font-label text-label-sm uppercase tracking-wide text-light-on-surface-variant">
                Activas ({cargasActivas.length})
              </h4>
              {cargasActivas.length === 0 ? (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No hay materias activas en este momento.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-sm">
                  {cargasActivas.map((carga) => (
                    <li
                      key={carga.id}
                      style={{ borderLeftColor: carga.color_hex }}
                      className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant border-l-4 bg-light-surface px-gutter-lg py-gutter-md"
                    >
                      <div>
                        <p className="font-headline text-title-md text-light-on-surface">
                          {carga.materia}
                        </p>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant">
                          {carga.grupo?.nombre ?? 'Sin grupo'}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={togglingId === carga.id}
                        onClick={() => handleToggleEstado(carga)}
                        className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container disabled:opacity-60"
                      >
                        {togglingId === carga.id ? 'Actualizando...' : 'Archivar'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cargasArchivadas.length > 0 ? (
              <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-lg">
                <h4 className="font-label text-label-sm uppercase tracking-wide text-light-on-surface-variant">
                  Archivadas ({cargasArchivadas.length})
                </h4>
                <ul className="flex flex-col gap-gutter-sm">
                  {cargasArchivadas.map((carga) => (
                    <li
                      key={carga.id}
                      style={{ borderLeftColor: carga.color_hex }}
                      className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant border-l-4 bg-light-surface px-gutter-lg py-gutter-md opacity-85"
                    >
                      <div>
                        <p className="font-headline text-title-md text-light-on-surface">
                          {carga.materia}
                        </p>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant">
                          {carga.grupo?.nombre ?? 'Sin grupo'} · Archivada
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={togglingId === carga.id}
                        onClick={() => handleToggleEstado(carga)}
                        className="min-h-12 rounded-md border border-brand-blue bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-primary transition-colors duration-state-change hover:bg-light-primary-container/40 disabled:opacity-60"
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
