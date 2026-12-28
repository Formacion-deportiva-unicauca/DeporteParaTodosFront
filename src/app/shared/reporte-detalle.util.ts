import { ConteoGeneroDTO, CursoOpcionDTO, CursoSeleccionado, DetalleDeporteDTO, TotalGeneralDTO } from '../Models/DTOs/reporte-mensual-dto';
import { formatoNumero } from './reporte-mensual.util';

/** Reglas de presentación de "Detalle por curso" y del selector de curso (funciones puras, sin Angular). */

export const TEXTO_VACIO_DETALLE = 'No hay cursos con actividad para los filtros elegidos.';

/** "1 curso" / "3 cursos". */
export function textoCursos(n: number): string {
  return `${formatoNumero(n)} ${n === 1 ? 'curso' : 'cursos'}`;
}

/** Quita tildes y mayúsculas: "Natación" y "natacion" son lo mismo al buscar. */
export function normalizarBusqueda(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Clave única del par categoría + curso (el nombre solo puede repetirse entre categorías). */
export function claveCurso(c: CursoSeleccionado | null | undefined): string {
  return c ? `${c.categoria}\u0000${c.curso}` : '';
}

export interface GrupoDeCursos {
  deporte: string;
  cursos: CursoOpcionDTO[];
}

/** Agrupa por deporte (en el orden en que llegan) los cursos cuyo nombre contiene el texto buscado (sin tildes ni mayúsculas). */
export function agruparCursosPorDeporte(cursos: CursoOpcionDTO[], busqueda: string): GrupoDeCursos[] {
  const buscado = normalizarBusqueda(busqueda);
  const grupos: GrupoDeCursos[] = [];
  for (const c of cursos) {
    if (buscado && !normalizarBusqueda(c.curso).includes(buscado)) continue;
    const grupo = grupos.find(g => g.deporte === c.deporte);
    if (grupo) grupo.cursos.push(c); else grupos.push({ deporte: c.deporte, cursos: [c] });
  }
  return grupos;
}

/** ¿El curso elegido sigue estando en la lista? Si no, el filtro vuelve a "Todos los cursos". */
export function cursoEnLista(curso: CursoSeleccionado | null, cursos: CursoOpcionDTO[]): boolean {
  return !curso || cursos.some(c => c.categoria === curso.categoria && c.curso === curso.curso);
}

/** Etiqueta del campo: con un deporte elegido pregunta por los cursos de ese deporte. */
export function etiquetaCampoCurso(deporte: string): string {
  return deporte ? `Cursos de ${deporte}` : 'Curso (opcional)';
}

export interface NotasDetalle {
  /** "Una persona inscrita en más de un curso…" (solo cuando las personas distintas difieren de los inscritos). */
  personasDistintas: string | null;
  /** "N personas sin dato de sexo…" (solo cuando hay alguna). */
  sinDato: string | null;
}

/** Mayor cantidad de personas sin dato de sexo entre las columnas inscritos y atenciones del total general (o de los deportes). */
export function personasSinDato(detalle: DetalleDeporteDTO[], total: TotalGeneralDTO | null): number {
  if (total) return Math.max(total.inscritos.sinDato, total.atenciones.sinDato);
  return detalle.length ? Math.max(...detalle.flatMap(d => [d.subtotal.inscritos.sinDato, d.subtotal.atenciones.sinDato])) : 0;
}

export function notasDelDetalle(detalle: DetalleDeporteDTO[], total: TotalGeneralDTO | null): NotasDetalle {
  const difiereTotal = !!total && total.personasDistintasInscritas !== total.inscritos.total;
  const deportesQueDifieren = detalle.filter(d => d.subtotal.personasDistintasInscritas !== d.subtotal.inscritos.total);
  let personasDistintas: string | null = null;
  if (difiereTotal || deportesQueDifieren.length) {
    const base = 'Una persona inscrita en más de un curso se cuenta en cada uno.';
    if (total && difiereTotal) {
      personasDistintas = `${base} Personas distintas inscritas: ${formatoNumero(total.personasDistintasInscritas)}.`;
    } else {
      personasDistintas = `${base} Personas distintas inscritas por deporte: `
        + `${deportesQueDifieren.map(d => `${d.deporte} ${formatoNumero(d.subtotal.personasDistintasInscritas)}`).join(', ')}.`;
    }
  }
  const n = personasSinDato(detalle, total);
  const sinDato = n > 0
    ? `${formatoNumero(n)} ${n === 1 ? 'persona sin dato de sexo no está' : 'personas sin dato de sexo no están'} en Hombres ni Mujeres.`
    : null;
  return { personasDistintas, sinDato };
}

/** Texto de lectores de pantalla de un conteo: "Total 3, hombres 2, mujeres 1". */
export function resumenConteo(c: ConteoGeneroDTO): string {
  return `total ${formatoNumero(c.total)}, hombres ${formatoNumero(c.hombres)}, mujeres ${formatoNumero(c.mujeres)}`;
}
