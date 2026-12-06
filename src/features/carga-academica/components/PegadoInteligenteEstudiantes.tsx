'use client';

import { useEffect, useMemo, useState } from 'react';
import { ListaImportacionSchema } from '../schemas/importar-estudiantes.schema';
import { parseEstudiantesPegados } from '../services/parseEstudiantesPegados';
import type {
  AccionResultado,
  EstudianteItem,
  GrupoItem,
} from './types';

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
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-lg font-bold text-slate-900">
          Pegado inteligente de estudiantes
        </h3>
        <p className="mt-2 text-base text-slate-700">
          Primero crea al menos un grupo (por ejemplo, <strong>4°</strong> o{' '}
          <strong>5°</strong>) en la pestaña <strong>Grupos</strong> para poder importar su lista de clase.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-slate-900">
            Pegar lista desde Excel o Word
          </h3>
          <p className="text-base text-slate-600">
            Copia la columna de nombres de tu planilla y pégala abajo (un estudiante por línea). Se numerarán automáticamente desde el #1.
          </p>
        </div>

        <div className="mt-5 space-y-4">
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
              htmlFor="import-grupo"
              className="block text-base font-semibold text-slate-900"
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
              htmlFor="import-textarea"
              className="block text-base font-semibold text-slate-900"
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
              className="w-full rounded-xl border border-slate-300 bg-white p-4 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
            />
          </div>

          {totalFilas > 0 ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 px-4 py-3 text-base">
                <span className="font-semibold text-slate-900">
                  Vista previa: {totalFilas}{' '}
                  {totalFilas === 1 ? 'estudiante detectado' : 'estudiantes detectados'}
                </span>
                {filasInvalidas > 0 ? (
                  <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-bold text-[#EF4444]">
                    {filasInvalidas}{' '}
                    {filasInvalidas === 1 ? 'fila con error' : 'filas con error'}
                  </span>
                ) : (
                  <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-sm font-bold text-[#166534]">
                    Lista lista para importar
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-base">
                  <thead className="bg-slate-100 text-sm font-bold uppercase text-slate-700">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Nombre completo</th>
                      <th className="px-4 py-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {resultadoPreview.filas.map((fila) => (
                      <tr
                        key={`${fila.numero_lista}-${fila.linea_original}`}
                        className={
                          fila.valido
                            ? 'bg-white text-slate-900'
                            : 'bg-red-50 text-red-900'
                        }
                      >
                        <td className="px-4 py-3 font-bold">
                          #{fila.numero_lista}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">
                            {fila.nombre_completo || '(vacío)'}
                          </div>
                          {!fila.valido && fila.error ? (
                            <p className="mt-1 text-sm font-semibold text-[#EF4444]">
                              {fila.error}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          {fila.valido ? (
                            <span className="inline-flex rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                              Válido
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-[#EF4444] bg-white px-3 py-1 text-xs font-bold text-[#EF4444]">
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

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!puedeConfirmar}
              onClick={handleConfirmarImportacion}
              className="min-h-12 flex-1 rounded-xl bg-[#3B82F6] px-6 text-base font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
            >
              {isImporting
                ? 'Importando estudiantes...'
                : 'Confirmar e importar lista'}
            </button>

            {textoPegado.length > 0 ? (
              <button
                type="button"
                onClick={() => setTextoPegado('')}
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-100"
              >
                Limpiar texto
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">
            Estudiantes guardados en{' '}
            {grupos.find((g) => g.id === effectiveGrupoId)?.nombre ?? 'el grupo'}
          </h3>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">
            {isLoadingSaved ? 'Cargando...' : `${estudiantesGuardados.length}`}
          </span>
        </div>

        {isLoadingSaved ? (
          <p className="mt-4 text-base text-slate-600">
            Consultando lista guardada...
          </p>
        ) : estudiantesGuardados.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-base text-slate-700">
            Este grupo todavía no tiene estudiantes guardados. Pega tu lista arriba y presiona <strong>Confirmar e importar lista</strong>.
          </p>
        ) : (
          <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {estudiantesGuardados.map((estudiante) => (
              <li
                key={estudiante.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-base text-slate-900"
              >
                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-white px-2 text-sm font-bold text-slate-700 border border-slate-200">
                  #{estudiante.numero_lista}
                </span>
                <span className="font-medium">{estudiante.nombre_completo}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
