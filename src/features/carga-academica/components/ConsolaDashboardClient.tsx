'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EstadoVacioOnboarding } from './EstadoVacioOnboarding';
import { GestorGruposPanel } from './GestorGruposPanel';
import { GestorMateriasPanel } from './GestorMateriasPanel';
import { PegadoInteligenteEstudiantes } from './PegadoInteligenteEstudiantes';
import { TarjetaCargaAcademica } from './TarjetaCargaAcademica';
import type {
  CargaConGrupoItem,
  DashboardAcciones,
  GrupoItem,
  ResumenDashboardData,
} from './types';

type TabConfiguracion = 'grupos' | 'estudiantes' | 'materias';

type ConsolaDashboardClientProps = {
  initialResumen: ResumenDashboardData;
  acciones: DashboardAcciones;
};

export function ConsolaDashboardClient({
  initialResumen,
  acciones,
}: ConsolaDashboardClientProps) {
  const router = useRouter();
  const [grupos, setGrupos] = useState<GrupoItem[]>(initialResumen.grupos);
  const [cargas, setCargas] = useState<CargaConGrupoItem[]>(
    initialResumen.cargas,
  );
  const [conteoEstudiantesPorGrupo, setConteoEstudiantesPorGrupo] = useState<
    Record<string, number>
  >(initialResumen.conteoEstudiantesPorGrupo);

  const [tabActiva, setTabActiva] = useState<TabConfiguracion>(() => {
    if (initialResumen.grupos.length === 0) return 'grupos';
    const totalEstudiantes = Object.values(
      initialResumen.conteoEstudiantesPorGrupo,
    ).reduce((acc, n) => acc + n, 0);
    if (totalEstudiantes === 0) return 'estudiantes';
    return 'materias';
  });

  const cargasActivas = cargas.filter((c) => c.activa);
  const totalEstudiantes = Object.values(conteoEstudiantesPorGrupo).reduce(
    (acc, n) => acc + n,
    0,
  );

  function irAConfiguracion(paso: TabConfiguracion) {
    setTabActiva(paso);
    if (typeof window !== 'undefined') {
      const seccion = document.getElementById('configuracion');
      seccion?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function handleCrearGrupo(input: {
    nombre: string;
    anio_lectivo: number;
  }) {
    const res = await acciones.crearGrupo(input);
    if (res.ok) {
      setGrupos((prev) => [res.data, ...prev]);
      setConteoEstudiantesPorGrupo((prev) => ({
        ...prev,
        [res.data.id]: prev[res.data.id] ?? 0,
      }));
      router.refresh();
    }
    return res;
  }

  async function handleCrearCarga(input: {
    grupo_id: string;
    materia: string;
    color_hex: string;
  }) {
    const res = await acciones.crearCarga(input);
    if (res.ok) {
      const grupoRelacionado = grupos.find((g) => g.id === res.data.grupo_id);
      const nuevaCarga: CargaConGrupoItem = {
        ...res.data,
        grupo: grupoRelacionado
          ? {
              id: grupoRelacionado.id,
              nombre: grupoRelacionado.nombre,
              anio_lectivo: grupoRelacionado.anio_lectivo,
            }
          : null,
      };
      setCargas((prev) => [...prev, nuevaCarga]);
      router.refresh();
    }
    return res;
  }

  async function handleCambiarEstadoCarga(input: {
    id: string;
    activa: boolean;
  }) {
    const res = await acciones.cambiarEstadoCarga(input);
    if (res.ok) {
      setCargas((prev) =>
        prev.map((item) =>
          item.id === res.data.id ? { ...item, activa: res.data.activa } : item,
        ),
      );
      router.refresh();
    }
    return res;
  }

  async function handleImportarEstudiantes(input: {
    grupo_id: string;
    estudiantes: { numero_lista: number; nombre_completo: string }[];
  }) {
    const res = await acciones.importarEstudiantes(input);
    if (res.ok) {
      const listaActual = await acciones.obtenerEstudiantesGrupo(input.grupo_id);
      setConteoEstudiantesPorGrupo((prev) => ({
        ...prev,
        [input.grupo_id]: listaActual.ok
          ? listaActual.data.length
          : Math.max(prev[input.grupo_id] ?? 0, res.data.length),
      }));
      router.refresh();
    }
    return res;
  }

  return (
    <div className="space-y-10">
      <section id="materias" aria-labelledby="titulo-materias" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1
              id="titulo-materias"
              className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Mis materias activas
            </h1>
            <p className="mt-1 text-base text-slate-600">
              Identifica cada grupo por su color y etiqueta para trabajar en el aula sin distracciones.
            </p>
          </div>
        </div>

        {cargasActivas.length === 0 ? (
          <EstadoVacioOnboarding
            tieneGrupos={grupos.length > 0}
            tieneEstudiantes={totalEstudiantes > 0}
            onIrAConfiguracion={irAConfiguracion}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cargasActivas.map((carga) => (
              <TarjetaCargaAcademica
                key={carga.id}
                carga={carga}
                cantidadEstudiantes={
                  conteoEstudiantesPorGrupo[carga.grupo_id] ?? 0
                }
              />
            ))}
          </div>
        )}
      </section>

      <section
        id="configuracion"
        aria-labelledby="titulo-configuracion"
        className="space-y-5 border-t border-slate-200 pt-8"
      >
        <div className="space-y-1">
          <h2
            id="titulo-configuracion"
            className="text-2xl font-bold tracking-tight text-slate-900"
          >
            Organización del aula
          </h2>
          <p className="text-base text-slate-600">
            Administra tus grupos, pega las listas desde Excel o Word y organiza tus materias activas o archivadas.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de configuración"
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tabActiva === 'grupos'}
            onClick={() => setTabActiva('grupos')}
            className={`min-h-12 rounded-xl border px-4 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 ${
              tabActiva === 'grupos'
                ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            1. Grupos ({grupos.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tabActiva === 'estudiantes'}
            onClick={() => setTabActiva('estudiantes')}
            className={`min-h-12 rounded-xl border px-4 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 ${
              tabActiva === 'estudiantes'
                ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            2. Pegar estudiantes ({totalEstudiantes})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tabActiva === 'materias'}
            onClick={() => setTabActiva('materias')}
            className={`min-h-12 rounded-xl border px-4 text-base font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/40 ${
              tabActiva === 'materias'
                ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            3. Materias ({cargas.length})
          </button>
        </div>

        <div>
          {tabActiva === 'grupos' ? (
            <GestorGruposPanel
              grupos={grupos}
              conteoEstudiantesPorGrupo={conteoEstudiantesPorGrupo}
              onCrearGrupo={handleCrearGrupo}
            />
          ) : null}

          {tabActiva === 'estudiantes' ? (
            <PegadoInteligenteEstudiantes
              grupos={grupos}
              onImportarEstudiantes={handleImportarEstudiantes}
              onObtenerEstudiantesGrupo={acciones.obtenerEstudiantesGrupo}
            />
          ) : null}

          {tabActiva === 'materias' ? (
            <GestorMateriasPanel
              grupos={grupos}
              cargas={cargas}
              onCrearCarga={handleCrearCarga}
              onCambiarEstadoCarga={handleCambiarEstadoCarga}
            />
          ) : null}
        </div>
      </section>
    </div>
  );
}
