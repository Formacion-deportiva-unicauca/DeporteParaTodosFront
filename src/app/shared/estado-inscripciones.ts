import { CursoDTO } from '../Models/DTOs/curso-dto';

/**
 * Estado de inscripciones de un CURSO: lo calcula el backend a partir de sus grupos (ventana de fechas + cierre manual).
 * ABIERTO si algún grupo acepta inscripciones hoy, CERRADO si ninguno, SIN_GRUPOS si el curso aún no tiene grupos.
 */
export type EstadoInscripcionesCurso = NonNullable<CursoDTO['estadoInscripciones']>;

/** Un valor ausente o desconocido se muestra como cerradas: nunca se anuncia como abierto algo que no se sabe. */
export function textoEstadoInscripciones(estado?: string | null): string {
  if (estado === 'ABIERTO') return 'Inscripciones abiertas';
  if (estado === 'SIN_GRUPOS') return 'Sin grupos';
  return 'Inscripciones cerradas';
}

/** Sección del catálogo del Alumno: en este orden se muestran los cursos de una categoría. */
export interface SeccionCatalogo {
  clave: EstadoInscripcionesCurso;
  titulo: string;
  cursos: CursoDTO[];
}

const TITULOS_SECCION: { clave: EstadoInscripcionesCurso; titulo: string }[] = [
  { clave: 'ABIERTO', titulo: 'Con inscripciones abiertas' },
  { clave: 'CERRADO', titulo: 'Inscripciones cerradas' },
  { clave: 'SIN_GRUPOS', titulo: 'Próximamente' },
];

/** Un estado ausente o desconocido cuenta como cerrado: nunca se ofrece inscribirse sin saber que se puede. */
export function claveSeccion(estado?: string | null): EstadoInscripcionesCurso {
  return estado === 'ABIERTO' || estado === 'SIN_GRUPOS' ? estado : 'CERRADO';
}

/**
 * Reparte los cursos (de una misma categoría) en ABIERTO → CERRADO → SIN_GRUPOS, sin perder ninguno y respetando el orden
 * recibido dentro de cada sección. Las secciones vacías no se devuelven. Un curso con grupos abiertos y cerrados llega del
 * backend como ABIERTO, así que queda en la primera sección.
 */
export function seccionesDeCatalogo(cursos: CursoDTO[]): SeccionCatalogo[] {
  return TITULOS_SECCION
    .map(({ clave, titulo }) => ({ clave, titulo, cursos: cursos.filter(c => claveSeccion(c.estadoInscripciones) === clave) }))
    .filter(seccion => seccion.cursos.length > 0);
}

export function claseEstadoInscripciones(estado?: string | null): string {
  if (estado === 'ABIERTO') return 'bg-primary';
  if (estado === 'SIN_GRUPOS') return 'bg-secondary';
  return 'bg-warning text-dark';
}
