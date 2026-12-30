import { PorInstructorDTO, SubtotalResumenDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';
import { nombreDePersona } from './nombre-persona.util';
import { formatoNumero } from './reporte-mensual.util';

/**
 * Datos de las gráficas de la pestaña "Por deporte e instructor" (funciones puras, sin Angular). Solo presentación: todo sale de las
 * cifras que ya trae el resumen; los asistentes nunca se recalculan. Los colores son tokens; el naranja es del error y no se usa.
 */

/** Medidor de asistencia: la pista (inscritos) en tonal claro y el relleno (asistentes) en el primario. */
export const COLOR_PISTA = 'var(--color-tonal-95)';
export const COLOR_RELLENO = 'var(--color-primario)';
/** Barras de instructores y la de "Sin instructor" (gris). */
export const COLOR_INSTRUCTOR = 'var(--color-pdi-5)';
export const COLOR_SIN_INSTRUCTOR = 'var(--color-deshabilitado-texto)';

export const MAXIMO_BARRAS = 10;
export const NOMBRE_SIN_INSTRUCTOR = 'Sin instructor';

export const NOTA_ASISTENTES_GRAFICA = 'Los asistentes son personas distintas por cada fila instructor-deporte: una persona que asistió con dos instructores del mismo deporte se cuenta en cada uno.';

const plural = (n: number, uno: string, varios: string): string => `${formatoNumero(n)} ${n === 1 ? uno : varios}`;

// ───────────────────────── ¿Cuántos de los inscritos asisten? ─────────────────────────

export type OrdenAsistencia = 'inscritos' | 'asistencia';

export interface BarraAsistencia {
  deporte: string;
  inscritos: number;
  asistentes: number;
  /** Asistentes entre inscritos, entero ("80"); puede pasar de 100 con los datos reales. */
  porcentaje: number;
  /** Largo de la pista respecto a la del deporte con más inscritos (0 a 1). */
  fraccionPista: number;
  /** Relleno como fracción de la pista (asistentes / inscritos), limitado a 1. */
  fraccionRelleno: number;
  /** Texto bajo o a la derecha de la barra: el porcentaje va en negrita y el detalle en secundario. */
  textoDetalle: string;
  etiqueta: string;
}

export interface DatosAsistencia {
  barras: BarraAsistencia[];
  /** Nota si hay más de 10 deportes con inscritos; vacía si no. */
  nota: string;
  /** Nota con cuántos deportes se dejaron fuera por no tener inscritos; vacía si ninguno. */
  notaSinInscritos: string;
  resumen: string;
}

export const TEXTO_ORDEN: Record<OrdenAsistencia, string> = { inscritos: 'más inscritos', asistencia: 'menor asistencia' };

/**
 * Top 10 de deportes por inscritos (empates por nombre) con los asistentes del backend; los deportes sin inscritos quedan fuera.
 * Los 10 se eligen siempre por inscritos; "menor asistencia" solo reordena esos 10 (porcentaje de menor a mayor, empate por más inscritos).
 */
export function datosAsistencia(subtotales: SubtotalResumenDTO[] | null | undefined, orden: OrdenAsistencia = 'inscritos', maximo = MAXIMO_BARRAS): DatosAsistencia {
  const lista = subtotales ?? [];
  const con = lista.filter(s => s.inscritos.total > 0)
    .sort((a, b) => b.inscritos.total - a.inscritos.total || a.deporte.localeCompare(b.deporte, 'es'));
  const sin = lista.length - con.length;
  const visibles = con.slice(0, maximo);
  const tope = Math.max(0, ...visibles.map(s => s.inscritos.total));
  const barras: BarraAsistencia[] = visibles.map(s => {
    const { total: inscritos } = s.inscritos;
    const { total: asistentes } = s.asistentes;
    const porcentaje = Math.round((asistentes / inscritos) * 100);
    return {
      deporte: s.deporte, inscritos, asistentes, porcentaje,
      fraccionPista: tope > 0 ? inscritos / tope : 0, fraccionRelleno: Math.min(1, asistentes / inscritos),
      textoDetalle: `· ${formatoNumero(asistentes)} de ${formatoNumero(inscritos)}`,
      etiqueta: `${s.deporte}: ${formatoNumero(asistentes)} de ${plural(inscritos, 'inscrito', 'inscritos')} asistieron, ${porcentaje} por ciento`,
    };
  });
  if (orden === 'asistencia') barras.sort((a, b) => a.porcentaje - b.porcentaje || b.inscritos - a.inscritos || a.deporte.localeCompare(b.deporte, 'es'));
  return {
    barras,
    nota: con.length > maximo ? `Mostrando los ${maximo} deportes con más inscritos de ${formatoNumero(con.length)}.` : '',
    notaSinInscritos: sin > 0 ? `${plural(sin, 'deporte sin inscritos no se muestra', 'deportes sin inscritos no se muestran')}.` : '',
    resumen: barras.map(b => b.etiqueta).join('; '),
  };
}

// ───────────────────────── ¿Cuánto dicta cada instructor? ─────────────────────────

export interface BarraInstructor {
  /** Nombre ya en formato Nombre Propio (o "Sin instructor"). */
  nombre: string;
  cursos: number;
  atenciones: number;
  sinInstructor: boolean;
  fraccion: number;
  /** Texto al final de la barra. */
  texto: string;
  etiqueta: string;
}

export interface DatosInstructores {
  barras: BarraInstructor[];
  nota: string;
  resumen: string;
}

const esSinInstructor = (nombre: string | null | undefined): boolean => {
  const n = (nombre ?? '').trim().toLocaleLowerCase('es');
  return !n || n === NOMBRE_SIN_INSTRUCTOR.toLocaleLowerCase('es');
};

/**
 * Top 10 de instructores por cursos ofertados (empates por atenciones y nombre). "Sin instructor" (y los registros sin nombre) va al
 * final, aparte del top, en gris y con "N cursos sin instructor registrado".
 */
export function datosInstructores(instructores: PorInstructorDTO[] | null | undefined, maximo = MAXIMO_BARRAS): DatosInstructores {
  const lista = instructores ?? [];
  const con = lista.filter(i => !esSinInstructor(i.instructor))
    .map(i => ({ nombre: nombreDePersona(i.instructor), cursos: i.cursosOfertados, atenciones: i.atenciones.total }))
    .sort((a, b) => b.cursos - a.cursos || b.atenciones - a.atenciones || a.nombre.localeCompare(b.nombre, 'es'));
  const sinLista = lista.filter(i => esSinInstructor(i.instructor));
  const sin = { cursos: sinLista.reduce((a, i) => a + i.cursosOfertados, 0), atenciones: sinLista.reduce((a, i) => a + i.atenciones.total, 0) };
  const visibles = con.slice(0, maximo);
  const tope = Math.max(0, ...visibles.map(v => v.cursos), sinLista.length ? sin.cursos : 0);
  const barras: BarraInstructor[] = visibles.map(v => {
    const texto = `${plural(v.cursos, 'curso', 'cursos')} · ${plural(v.atenciones, 'atención', 'atenciones')}`;
    return { ...v, sinInstructor: false, fraccion: tope > 0 ? v.cursos / tope : 0, texto, etiqueta: `${v.nombre}: ${texto}` };
  });
  if (sinLista.length) {
    const texto = `${plural(sin.cursos, 'curso sin instructor registrado', 'cursos sin instructor registrado')} · ${plural(sin.atenciones, 'atención', 'atenciones')}`;
    barras.push({
      nombre: NOMBRE_SIN_INSTRUCTOR, ...sin, sinInstructor: true, fraccion: tope > 0 ? sin.cursos / tope : 0, texto, etiqueta: `${NOMBRE_SIN_INSTRUCTOR}: ${texto}`,
    });
  }
  return {
    barras,
    nota: con.length > maximo ? `Mostrando los ${maximo} instructores con más cursos ofertados de ${formatoNumero(con.length)}.` : '',
    resumen: barras.map(b => b.etiqueta).join('; '),
  };
}
