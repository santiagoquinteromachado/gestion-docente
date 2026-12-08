'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from 'react';
import type {
  AccionSalonResultado,
  CategoriaObservacionUI,
  EstudianteSalonItem,
  ObservacionSalonItem,
} from '@/features/asistencia/components/types';
import { AulaIcon } from '@/shared/ui/AulaIcons';
import { ObservacionSchema } from '../schemas/observacion.schema';

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike {
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

type CategoriaConfig = {
  value: CategoriaObservacionUI;
  label: string;
};

const CATEGORIAS_OBSERVACION: ReadonlyArray<CategoriaConfig> = [
  { value: 'TAREA', label: 'Tarea' },
  { value: 'CONVIVENCIA', label: 'Convivencia' },
  { value: 'PARTICIPACION', label: 'Participación' },
  { value: 'ACADEMICO', label: 'Académico' },
  { value: 'OTRO', label: 'Otro' },
];

function obtenerConstructorVoz(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const win = window as unknown as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function traducirErrorVoz(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permite el acceso al micrófono en tu navegador para dictar por voz.';
    case 'no-speech':
      return 'No se detectó voz. Intenta hablar más cerca del micrófono.';
    case 'audio-capture':
      return 'No se encontró un micrófono disponible en este dispositivo.';
    case 'network':
      return 'El dictado por voz requiere conexión de red en este navegador. Puedes escribir la nota.';
    default:
      return 'No fue posible completar el dictado por voz. Puedes escribir la observación.';
  }
}

function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

type ObservacionRapidaSheetProps = {
  abierto: boolean;
  asignacionId: string;
  fecha: string;
  nombreGrupo: string;
  estudiante: EstudianteSalonItem | null;
  estudiantes?: EstudianteSalonItem[];
  onCerrar: () => void;
  onGuardar: (input: {
    asignacion_id: string;
    estudiante_id: string;
    fecha: string;
    categoria: CategoriaObservacionUI;
    nota_rapida: string;
  }) => Promise<AccionSalonResultado<ObservacionSalonItem>>;
  onObservacionCreada: (
    observacion: ObservacionSalonItem,
    modoOffline?: boolean,
  ) => void;
};

const suscripcionVacia = () => () => {};

function getSoportaVozCliente(): boolean {
  return obtenerConstructorVoz() !== null;
}

function getSoportaVozServidor(): boolean {
  return false;
}

export function ObservacionRapidaSheet({
  abierto,
  asignacionId,
  fecha,
  nombreGrupo,
  estudiante,
  estudiantes = [],
  onCerrar,
  onGuardar,
  onObservacionCreada,
}: ObservacionRapidaSheetProps) {
  const sessionKey = `${abierto ? 'open' : 'closed'}-${estudiante?.estudiante_id ?? 'none'}`;
  const [prevSessionKey, setPrevSessionKey] = useState(sessionKey);
  const [selectedEstudianteId, setSelectedEstudianteId] = useState<string>(
    estudiante?.estudiante_id ?? '',
  );
  const [pickingStudent, setPickingStudent] = useState(false);
  const [studentQuery, setStudentQuery] = useState('');
  const [categoria, setCategoria] =
    useState<CategoriaObservacionUI>('PARTICIPACION');
  const [notaRapida, setNotaRapida] = useState('');
  const [tocado, setTocado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [escuchando, setEscuchando] = useState<boolean>(false);
  const [mensajeVoz, setMensajeVoz] = useState<string | null>(null);

  const soportaVoz = useSyncExternalStore(
    suscripcionVacia,
    getSoportaVozCliente,
    getSoportaVozServidor,
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  if (sessionKey !== prevSessionKey) {
    setPrevSessionKey(sessionKey);
    setSelectedEstudianteId(estudiante?.estudiante_id ?? '');
    setPickingStudent(false);
    setStudentQuery('');
    setCategoria('PARTICIPACION');
    setNotaRapida('');
    setTocado(false);
    setErrorServidor(null);
    setMensajeVoz(null);
    setEscuchando(false);
  }

  const estudianteActivo = useMemo(() => {
    if (estudiantes.length > 0) {
      return (
        estudiantes.find((item) => item.estudiante_id === selectedEstudianteId) ??
        estudiante ??
        estudiantes[0] ??
        null
      );
    }
    return estudiante;
  }, [estudiantes, selectedEstudianteId, estudiante]);

  const estudiantesFiltrados = useMemo(() => {
    const q = normalizarTexto(studentQuery);
    if (!q) return estudiantes;
    return estudiantes.filter((st) => {
      const numeroPad = String(st.numero_lista).padStart(2, '0');
      const numeroSimple = String(st.numero_lista);
      return (
        normalizarTexto(st.nombre_completo).includes(q) ||
        numeroPad.includes(q) ||
        numeroSimple === q
      );
    });
  }, [estudiantes, studentQuery]);

  const cerrarConLimpieza = useCallback(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setEscuchando(false);
    onCerrar();
  }, [onCerrar]);

  useEffect(() => {
    if (!abierto) {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !guardando) {
        cerrarConLimpieza();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierto, guardando, cerrarConLimpieza]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  if (!abierto || !estudianteActivo) {
    return null;
  }

  const validacion = ObservacionSchema.safeParse({
    asignacion_id: asignacionId,
    estudiante_id: estudianteActivo.estudiante_id,
    fecha,
    categoria,
    nota_rapida: notaRapida,
  });

  const errorValidacion = !validacion.success
    ? validacion.error.issues[0]?.message ?? 'Revisa el texto de la observación.'
    : null;

  function alternarDictadoVoz() {
    if (escuchando) {
      recognitionRef.current?.stop();
      setEscuchando(false);
      return;
    }

    const RecognitionCtor = obtenerConstructorVoz();
    if (!RecognitionCtor) {
      setMensajeVoz(
        'Tu navegador no soporta dictado por voz. Puedes escribir la observación directamente.',
      );
      return;
    }

    setMensajeVoz(null);

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = 'es-CO';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const chunks: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result?.[0]?.transcript?.trim();
          if (transcript) {
            chunks.push(transcript);
          }
        }

        const textoReconocido = chunks.join(' ').trim();
        if (textoReconocido.length > 0) {
          setNotaRapida((prev) => {
            const limpio = prev.trim();
            return limpio.length > 0
              ? `${limpio} ${textoReconocido}`
              : textoReconocido;
          });
          setTocado(true);
        }
      };

      recognition.onerror = (event) => {
        setMensajeVoz(traducirErrorVoz(event.error));
        setEscuchando(false);
      };

      recognition.onend = () => {
        setEscuchando(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setEscuchando(true);
      recognition.start();
    } catch {
      setEscuchando(false);
      setMensajeVoz(
        'No fue posible iniciar el dictado por voz. Puedes escribir la observación.',
      );
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTocado(true);
    setErrorServidor(null);

    if (!validacion.success) {
      return;
    }

    if (escuchando) {
      recognitionRef.current?.stop();
      setEscuchando(false);
    }

    setGuardando(true);
    try {
      const resultado = await onGuardar({
        asignacion_id: validacion.data.asignacion_id,
        estudiante_id: validacion.data.estudiante_id,
        fecha: validacion.data.fecha,
        categoria: validacion.data.categoria,
        nota_rapida: validacion.data.nota_rapida,
      });

      if (!resultado.ok) {
        setErrorServidor(resultado.error);
        return;
      }

      onObservacionCreada(resultado.data, resultado.modoOffline);
      cerrarConLimpieza();
    } finally {
      setGuardando(false);
    }
  }

  const numeroActivo = String(estudianteActivo.numero_lista).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-[2px] flex items-stretch md:items-center justify-center md:p-gutter-lg"
      onClick={(event) => {
        if (event.target === event.currentTarget && !guardando) {
          cerrarConLimpieza();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="obs-modal-title"
        className="w-full max-w-[480px] md:max-w-lg min-h-screen md:min-h-0 md:max-h-[92vh] bg-light-surface-container-low md:rounded-xl md:border md:border-light-outline-variant md:shadow-xl flex flex-col justify-between overflow-hidden"
      >
        <header className="px-page-margin py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              disabled={guardando}
              onClick={cerrarConLimpieza}
              aria-label="Cerrar observación rápida"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full hover:bg-light-surface-container text-light-on-surface transition-colors duration-state-change disabled:opacity-60"
            >
              <AulaIcon name="close" className="w-5 h-5" />
            </button>
            <h2
              id="obs-modal-title"
              className="font-headline text-title-lg text-light-on-surface"
            >
              Observación rápida
            </h2>
          </div>

          <span className="font-mono text-mono-sm text-light-on-surface-variant bg-light-surface-container px-gutter-md py-gutter-xs rounded-full">
            {nombreGrupo}
          </span>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 flex flex-col justify-between overflow-hidden"
        >
          <div className="flex-1 px-page-margin py-gutter-xl flex flex-col gap-gutter-xl overflow-y-auto">
            {/* Selector de estudiante del grupo */}
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between p-gutter-md rounded-lg bg-light-surface border border-light-outline-variant">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-md bg-light-primary-container text-light-on-primary-container font-mono text-mono-sm font-semibold px-gutter-sm tabular-nums shrink-0">
                    #{numeroActivo}
                  </span>
                  <div className="min-w-0">
                    <p className="font-headline text-title-md text-light-on-surface truncate">
                      {estudianteActivo.nombre_completo}
                    </p>
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Lista #{numeroActivo} · {nombreGrupo}
                    </p>
                  </div>
                </div>

                {estudiantes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPickingStudent((v) => !v)}
                    className="min-h-[44px] text-light-primary font-label text-label-lg px-gutter-sm shrink-0 hover:underline"
                  >
                    {pickingStudent ? 'Listo' : 'Cambiar'}
                  </button>
                )}
              </div>

              {pickingStudent && estudiantes.length > 1 && (
                <div className="rounded-lg border border-light-outline-variant bg-light-surface p-gutter-sm flex flex-col gap-gutter-sm">
                  <input
                    type="search"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Buscar estudiante por nombre o #..."
                    className="min-h-11 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface"
                  />
                  <div className="max-h-40 overflow-y-auto divide-y divide-light-outline-variant">
                    {estudiantesFiltrados.map((st) => {
                      const num = String(st.numero_lista).padStart(2, '0');
                      const activo =
                        st.estudiante_id === estudianteActivo.estudiante_id;
                      return (
                        <button
                          key={st.estudiante_id}
                          type="button"
                          onClick={() => {
                            setSelectedEstudianteId(st.estudiante_id);
                            setPickingStudent(false);
                          }}
                          className={`min-h-11 w-full px-gutter-sm py-gutter-xs flex items-center justify-between text-left hover:bg-light-surface-container rounded-sm ${
                            activo
                              ? 'text-light-primary font-semibold'
                              : 'text-light-on-surface'
                          }`}
                        >
                          <span className="font-body text-body-md truncate">
                            <span className="font-mono text-mono-sm mr-2 tabular-nums">
                              #{num}
                            </span>
                            {st.nombre_completo}
                          </span>
                          {activo && (
                            <AulaIcon
                              name="check"
                              className="w-4 h-4 shrink-0"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 5 Categorías */}
            <section
              aria-labelledby="categoria-label"
              className="flex flex-col gap-gutter-sm"
            >
              <span
                id="categoria-label"
                className="font-label text-label-lg text-light-on-surface"
              >
                Categoría
              </span>
              <div
                className="flex flex-wrap gap-gutter-sm"
                role="radiogroup"
                aria-label="Categoría de observación"
              >
                {CATEGORIAS_OBSERVACION.map((opcion) => {
                  const activa = categoria === opcion.value;
                  return (
                    <button
                      key={opcion.value}
                      type="button"
                      role="radio"
                      aria-checked={activa}
                      onClick={() => setCategoria(opcion.value)}
                      className={`min-h-[44px] px-gutter-md py-gutter-sm rounded-full font-label text-label-lg transition-colors duration-state-change ${
                        activa
                          ? 'bg-light-primary-container text-light-on-primary-container ring-1 ring-brand-blue'
                          : 'bg-light-surface-container text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {opcion.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Nota + Dictado por voz Web Speech API */}
            <section className="flex flex-col gap-gutter-sm flex-1">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label
                  htmlFor="nota-rapida-input"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Observación del aula
                </label>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {notaRapida.trim().length}/1000
                </span>
              </div>

              <div className="relative flex-1 flex flex-col">
                <textarea
                  id="nota-rapida-input"
                  rows={5}
                  maxLength={1000}
                  value={notaRapida}
                  onChange={(event) => {
                    setNotaRapida(event.target.value);
                    if (!tocado) {
                      setTocado(true);
                    }
                  }}
                  placeholder="Escribe o dicta lo que observaste en clase..."
                  className="w-full flex-1 min-h-[160px] rounded-lg border border-light-outline-variant bg-light-surface p-gutter-lg pb-16 font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant/70 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 resize-none"
                />

                <div className="absolute bottom-gutter-md right-gutter-md flex items-center gap-gutter-sm">
                  {escuchando && (
                    <span className="font-label text-label-sm text-light-primary">
                      Escuchando...
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={alternarDictadoVoz}
                    aria-label="Dictado por voz"
                    aria-pressed={escuchando}
                    className={`inline-flex items-center gap-gutter-xs px-gutter-md h-11 rounded-full shadow-sm transition-colors duration-state-change disabled:opacity-60 ${
                      escuchando
                        ? 'bg-absent-red-bg text-on-absent-red-bg ring-1 ring-absent-red'
                        : 'bg-light-primary-container text-light-on-primary-container hover:opacity-90'
                    }`}
                  >
                    <AulaIcon
                      name={escuchando ? 'mic_off' : 'mic'}
                      className="w-5 h-5 shrink-0"
                    />
                    <span className="font-label text-label-lg">
                      {escuchando ? 'Detener' : 'Dictar'}
                    </span>
                  </button>
                </div>
              </div>

              {!soportaVoz ? (
                <p className="rounded-md border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface-variant">
                  Tu navegador no soporta dictado por voz. Puedes escribir la observación directamente.
                </p>
              ) : null}

              {mensajeVoz ? (
                <p
                  role="status"
                  className="rounded-md border border-pending-amber/30 bg-pending-amber-bg px-gutter-md py-gutter-sm font-body text-body-md text-on-pending-amber-bg"
                >
                  {mensajeVoz}
                </p>
              ) : null}

              {tocado && errorValidacion ? (
                <p
                  role="alert"
                  className="font-label text-label-sm text-on-absent-red-bg"
                >
                  {errorValidacion}
                </p>
              ) : (
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Mínimo 5 caracteres para guardar.
                </span>
              )}

              {errorServidor ? (
                <p
                  role="alert"
                  className="rounded-md border border-absent-red/30 bg-absent-red-bg px-gutter-md py-gutter-sm font-body text-body-md text-on-absent-red-bg"
                >
                  {errorServidor}
                </p>
              ) : null}
            </section>
          </div>

          <footer className="px-page-margin py-gutter-lg border-t border-light-outline-variant bg-light-surface-container-low shrink-0">
            <button
              type="submit"
              disabled={guardando}
              className="min-h-12 w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-light-primary text-light-on-primary shadow-sm hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
            >
              <AulaIcon name="check" className="w-5 h-5 shrink-0" />
              <span className="font-label text-label-lg">
                {guardando ? 'Guardando observación...' : 'Guardar observación'}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
