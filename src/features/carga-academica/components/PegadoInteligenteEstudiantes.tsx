'use client';

import { useEffect, useMemo, useState } from 'react';
import { ListaImportacionSchema } from '../schemas/importar-estudiantes.schema';
import { parseEstudiantesPegados } from '../services/parseEstudiantesPegados';
import type {
  AccionResultado,
  EstudianteItem,
  GrupoItem,
} from './types';

function formatearNumeroLista(numero: number): string {
  return String(numero).padStart(2, '0');
}

type PegadoInteligenteEstudiantesProps = {
  grupos: GrupoItem[];
  onImportarEstudiantes: (input: {
    grupo_id: string;
    estudiantes: { numero_lista: number; nombre_completo: string }[];
  }) => Promise<AccionResultado<EstudianteItem[]>>;
  onObtenerEstudiantesGrupo: (
    grupoId: string,
  ) => Promise<AccionResultado<EstudianteItem[]>>;
};

export function PegadoInteligenteEstudiantes({
  grupos,
  onImportarEstudiantes,
  onObtenerEstudiantesGrupo,
}: PegadoInteligenteEstudiantesProps) {
  const [grupoSeleccionado, setGrupoSeleccionado] = useState('');
  const [textoPegado, setTextoPegado] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [estudiantesGuardados, setEstudiantesGuardados] = useState<
    EstudianteItem[]
  >([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const effectiveGrupoId =
    grupos.some((g) => g.id === grupoSeleccionado)
      ? grupoSeleccionado
      : (grupos[0]?.id ?? '');

  useEffect(() => {
    if (!effectiveGrupoId) {
      return;
    }

    let cancelado = false;

    void Promise.resolve()
      .then(() => {
        if (!cancelado) {
          setIsLoadingSaved(true);
        }
        return onObtenerEstudiantesGrupo(effectiveGrupoId);
      })
      .then((res) => {
        if (cancelado) return;
        if (res.ok) {
          setEstudiantesGuardados(res.data);
        } else {
          setEstudiantesGuardados([]);
        }
      })
      .finally(() => {
        if (!cancelado) {
          setIsLoadingSaved(false);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [effectiveGrupoId, onObtenerEstudiantesGrupo]);

  const resultadoPreview = useMemo(() => {
    const parsed = parseEstudiantesPegados(textoPegado);
    const validacionLista = ListaImportacionSchema.safeParse(
      parsed.estudiantesValidos,
    );

    const listaCompletaValida =
      parsed.esValido &&
      validacionLista.success &&
      parsed.filas.length === parsed.estudiantesValidos.length;

    return {
      ...parsed,
      listaCompletaValida,
    };
  }, [textoPegado]);

  const totalFilas = resultadoPreview.filas.length;
  const filasInvalidas = resultadoPreview.filas.filter((f) => !f.valido).length;
  const puedeConfirmar =
    Boolean(effectiveGrupoId) &&
    resultadoPreview.listaCompletaValida &&
    !isImporting;

  async function handleConfirmarImportacion() {
    if (!puedeConfirmar) {
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsImporting(true);

    try {
      const resultado = await onImportarEstudiantes({
        grupo_id: effectiveGrupoId,
        estudiantes: resultadoPreview.estudiantesValidos,
      });

      if (!resultado.ok) {
        setErrorMsg(resultado.error);
        return;
      }

      const grupoActual = grupos.find((g) => g.id === effectiveGrupoId);
      const nombreGrupo = grupoActual?.nombre ?? 'el grupo seleccionado';

      setTextoPegado('');
      setSuccessMsg(
        `Lista guardada: ${resultado.data.length} estudiantes importados en ${nombreGrupo}.`,
      );

      const refresco = await onObtenerEstudiantesGrupo(effectiveGrupoId);
      if (refresco.ok) {
        setEstudiantesGuardados(refresco.data);
      } else {
        setEstudiantesGuardados(resultado.data);
      }
    } finally {
      setIsImporting(false);
    }
  }

  if (grupos.length === 0) {
    return (
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl shadow-sm">
        <h3 className="font-headline text-title-lg text-light-on-surface">
          Pegado inteligente de estudiantes
        </h3>
        <p className="mt-gutter-sm font-body text-body-lg text-light-on-surface-variant">
          Primero crea al menos un grupo (por ejemplo,{' '}
          <strong className="text-light-on-surface">4°</strong> o{' '}
          <strong className="text-light-on-surface">5°</strong>) en la pestaña{' '}
          <strong className="text-light-on-surface">Grupos</strong> para poder importar su lista de clase.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg sm:p-gutter-xl shadow-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-headline text-title-lg text-light-on-surface">
            Pegar lista desde Excel o Word
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Copia la columna de nombres de tu planilla y pégala abajo (un estudiante por línea). Se numerarán automáticamente desde el #01.
          </p>
        </div>

        <div className="mt-gutter-lg flex flex-col gap-gutter-md">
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
              htmlFor="import-grupo"
              className="font-label text-label-lg text-light-on-surface"
            >
              Grupo destino
            </label>
            <select
              id="import-grupo"
              value={effectiveGrupoId}
              onChange={(e) => {
                setGrupoSeleccionado(e.target.value);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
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
              htmlFor="import-textarea"
              className="font-label text-label-lg text-light-on-surface"
            >
              Lista de estudiantes (uno por línea)
            </label>
            <textarea
              id="import-textarea"
              rows={6}
              value={textoPegado}
              onChange={(e) => {
                setTextoPegado(e.target.value);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              placeholder={
                'Ejemplo:\n1. Sofía Ramírez Pérez\n2. Mateo González López\n3. Valentina Muñoz Díaz'
              }
              className="w-full rounded-md border border-light-outline-variant bg-light-surface p-gutter-lg font-body text-body-lg leading-relaxed text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>

          {totalFilas > 0 ? (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md bg-light-surface-container px-gutter-lg py-gutter-md">
                <span className="font-label text-label-lg text-light-on-surface tabular-nums">
                  Vista previa: {totalFilas}{' '}
                  {totalFilas === 1
                    ? 'estudiante detectado'
                    : 'estudiantes detectados'}
                </span>
                {filasInvalidas > 0 ? (
                  <span className="rounded-full bg-absent-red-bg px-gutter-md py-gutter-xs font-label text-label-sm text-on-absent-red-bg tabular-nums">
                    {filasInvalidas}{' '}
                    {filasInvalidas === 1 ? 'fila con error' : 'filas con error'}
                  </span>
                ) : (
                  <span className="rounded-full bg-sync-green-bg px-gutter-md py-gutter-xs font-label text-label-sm text-on-sync-green-bg">
                    Lista lista para importar
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-md border border-light-outline-variant">
                <table className="w-full border-collapse text-left">
                  <thead className="bg-light-surface-container font-label text-label-sm uppercase text-light-on-surface-variant">
                    <tr>
                      <th className="px-gutter-lg py-gutter-md">#</th>
                      <th className="px-gutter-lg py-gutter-md">Nombre completo</th>
                      <th className="px-gutter-lg py-gutter-md">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                    {resultadoPreview.filas.map((fila) => (
                      <tr
                        key={`${fila.numero_lista}-${fila.linea_original}`}
                        className={
                          fila.valido
                            ? 'bg-light-surface-container-low text-light-on-surface'
                            : 'bg-absent-red-bg text-on-absent-red-bg'
                        }
                      >
                        <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm tabular-nums">
                          #{formatearNumeroLista(fila.numero_lista)}
                        </td>
                        <td className="px-gutter-lg py-gutter-md">
                          <div className="font-medium">
                            {fila.nombre_completo || '(vacío)'}
                          </div>
                          {!fila.valido && fila.error ? (
                            <p className="mt-1 font-label text-label-sm text-on-absent-red-bg">
                              {fila.error}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-gutter-lg py-gutter-md">
                          {fila.valido ? (
                            <span className="inline-flex rounded-full bg-sync-green-bg px-gutter-md py-0.5 font-label text-label-sm text-on-sync-green-bg">
                              Válido
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-absent-red bg-light-surface-container-low px-gutter-md py-0.5 font-label text-label-sm text-on-absent-red-bg">
                              Revisar
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-gutter-md">
            <button
              type="button"
              disabled={!puedeConfirmar}
              onClick={handleConfirmarImportacion}
              className="min-h-12 flex-1 rounded-md bg-light-primary px-gutter-xl font-label text-label-lg text-light-on-primary shadow-sm transition-opacity duration-state-change hover:opacity-95 disabled:cursor-not-allowed disabled:bg-light-surface-container-high disabled:text-light-on-surface-variant"
            >
              {isImporting
                ? 'Importando estudiantes...'
                : 'Confirmar e importar lista'}
            </button>

            {textoPegado.length > 0 ? (
              <button
                type="button"
                onClick={() => setTextoPegado('')}
                className="min-h-12 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-lg font-label text-label-lg text-light-on-surface hover:bg-light-surface-container"
              >
                Limpiar texto
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-lg sm:p-gutter-xl shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface">
            Estudiantes guardados en{' '}
            {grupos.find((g) => g.id === effectiveGrupoId)?.nombre ?? 'el grupo'}
          </h3>
          <span className="rounded-full bg-light-surface-container px-gutter-md py-gutter-xs font-mono text-mono-sm text-light-on-surface tabular-nums">
            {isLoadingSaved ? 'Cargando...' : `${estudiantesGuardados.length}`}
          </span>
        </div>

        {isLoadingSaved ? (
          <p className="mt-gutter-lg font-body text-body-md text-light-on-surface-variant">
            Consultando lista guardada...
          </p>
        ) : estudiantesGuardados.length === 0 ? (
          <p className="mt-gutter-lg rounded-md border border-dashed border-light-outline-variant bg-light-surface p-gutter-lg font-body text-body-md text-light-on-surface-variant">
            Este grupo todavía no tiene estudiantes guardados. Pega tu lista arriba y presiona{' '}
            <strong className="text-light-on-surface">
              Confirmar e importar lista
            </strong>
            .
          </p>
        ) : (
          <ol className="mt-gutter-lg grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
            {estudiantesGuardados.map((estudiante) => (
              <li
                key={estudiante.id}
                className="flex items-center gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface"
              >
                <span className="inline-flex h-7 min-w-9 items-center justify-center rounded-sm bg-light-surface-container px-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  #{formatearNumeroLista(estudiante.numero_lista)}
                </span>
                <span className="font-medium truncate">
                  {estudiante.nombre_completo}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
