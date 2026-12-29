import { CifrasResumenDTO, PorInstructorDTO, ResumenDeporteInstructorDTO, VinculoResumenDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';
import { FiltrosReporte } from '../Models/DTOs/reporte-mensual-dto';
import { nombreDePersona } from './nombre-persona.util';
import { etiquetaMes, etiquetaVinculoPlural, filtrosEnTexto } from './reporte-mensual.util';

/** Reglas puras de "Resumen por deporte e instructor" (una fila por instructor) y de su Excel: sin Angular, sin red. */

export const FUNCIONARIOS = 'Funcionarios';
const VINCULOS_FUNCIONARIO = new Set(['Docente', 'Administrativo', 'Contratista']);

/** El backend v0.6.0 trae porInstructor y su total; sin ellos la respuesta no sirve (no hay vuelta al formato anterior). */
export function respuestaValida(r: ResumenDeporteInstructorDTO | null | undefined): boolean {
  return !!r && Array.isArray(r.porInstructor) && !!r.totalGeneralPorInstructor;
}

/** Un instructor con dos o más deportes se puede desplegar; con uno solo, su fila ya es el deporte. */
export function esDesplegable(i: PorInstructorDTO): boolean {
  return i.deportes.length >= 2;
}

/** "Ajedrez, Baloncesto": los deportes del instructor en el orden recibido. */
export function deportesDe(i: PorInstructorDTO): string {
  return i.deportes.map(d => d.deporte).join(', ');
}

/** Con más deportes que estos, la primera columna muestra "N deportes" en lugar de la lista (que aparece al desplegar y en el nombre accesible). */
export const MAXIMO_DEPORTES_VISIBLES = 4;

/** Lo que va en gris bajo el nombre: la lista, o "N deportes" si es larga y la fila está contraída. */
export function textoDeportes(i: PorInstructorDTO, abierto = false): string {
  return i.deportes.length > MAXIMO_DEPORTES_VISIBLES && !abierto ? `${i.deportes.length} deportes` : deportesDe(i);
}

/** Nombre accesible del botón de un instructor con lista larga: nombre, cuántos deportes y cuáles. null si el texto visible ya lo dice todo. */
export function nombreAccesibleInstructor(nombre: string, i: PorInstructorDTO): string | null {
  return i.deportes.length > MAXIMO_DEPORTES_VISIBLES ? `${nombre}, ${i.deportes.length} deportes: ${deportesDe(i)}` : null;
}

/**
 * Inscritos por vínculo, en el orden recibido. Con "agrupar", Docente + Administrativo + Contratista pasan a una sola
 * categoría "Funcionarios" (el endpoint no agrupa: se hace aquí, con los mismos números).
 */
export function inscritosPorVinculo(lista: VinculoResumenDTO[], agrupar: boolean): { vinculo: string; inscritos: number }[] {
  if (!agrupar) return lista.map(v => ({ vinculo: v.vinculo, inscritos: v.inscritos }));
  const salida: { vinculo: string; inscritos: number }[] = [];
  let funcionarios = 0;
  let hayFuncionarios = false;
  let ubicado = -1;
  for (const v of lista) {
    if (VINCULOS_FUNCIONARIO.has(v.vinculo)) {
      funcionarios += v.inscritos;
      hayFuncionarios = true;
      if (ubicado < 0) { ubicado = salida.length; salida.push({ vinculo: FUNCIONARIOS, inscritos: 0 }); }
    } else {
      salida.push({ vinculo: v.vinculo, inscritos: v.inscritos });
    }
  }
  if (hayFuncionarios) salida[ubicado].inscritos = funcionarios;
  return salida;
}

/** Las columnas de la vista Vínculo (las del total general, que trae siempre los cuatro vínculos). */
export function columnasDeVinculo(r: ResumenDeporteInstructorDTO, agrupar: boolean): string[] {
  const nombres = [...new Set([...r.totalGeneralPorInstructor.porVinculo, ...r.porInstructor.flatMap(i => i.porVinculo)].map(v => v.vinculo))];
  return inscritosPorVinculo(nombres.map(vinculo => ({ vinculo, inscritos: 0, asistentes: 0 })), agrupar).map(v => v.vinculo);
}

export function cantidadDeVinculo(lista: VinculoResumenDTO[], vinculo: string, agrupar: boolean): number {
  return inscritosPorVinculo(lista, agrupar).find(v => v.vinculo === vinculo)?.inscritos ?? 0;
}

/** Nota bajo la tabla ("" si no hay nada que avisar). Son clases del mes que dictó alguien distinto al instructor del grupo. */
export function notaClasesDeOtroInstructor(n: number): string {
  if (!(n > 0)) return '';
  return n === 1 ? '1 clase la dictó un instructor distinto al del grupo.' : `${n} clases las dictó un instructor distinto al del grupo.`;
}

export const NOTA_ASISTENTES = 'Asistentes cuenta personas distintas. El total de la fila TOTAL suma las filas, por lo que una persona que asistió con dos instructores se cuenta en cada uno.';

export const NOTA_CURSOS_OFERTADOS = 'Cursos ofertados incluye los cursos del mes sin inscritos; «Detalle por curso» muestra solo los que tuvieron actividad.';

export const TEXTO_VACIO_RESUMEN = 'No hay actividad de instructores para los filtros elegidos.';

export function resumenVacio(r: ResumenDeporteInstructorDTO): boolean {
  return r.porInstructor.length === 0;
}

// ───────────────────────── Excel ─────────────────────────

export interface ContenidoResumenExcel {
  /** Encabezado: una línea por entrada. */
  encabezado: string[];
  /** Etiquetas de las columnas de vínculo, en mayúsculas ("ESTUDIANTES", …). */
  vinculos: string[];
  /** Una fila por instructor: #, deportes, instructor, cursos, inscritos (3), vínculos, asistentes (3), atenciones (3). */
  filas: (string | number)[][];
  total: (string | number)[];
  archivo: string;
}

const NOMBRE_COLUMNA_VINCULO = (v: string): string => etiquetaVinculoPlural(v).toLocaleUpperCase('es');

export function contenidoResumenExcel(r: ResumenDeporteInstructorDTO, filtros: FiltrosReporte,
  opciones: { generado: string; agruparFuncionarios: boolean }): ContenidoResumenExcel {
  const agrupar = opciones.agruparFuncionarios;
  const columnas = columnasDeVinculo(r, agrupar);
  const celdas = (o: CifrasResumenDTO): (string | number)[] => [
    o.cursosOfertados, o.inscritos.total, o.inscritos.hombres, o.inscritos.mujeres,
    ...columnas.map(v => cantidadDeVinculo(o.porVinculo, v, agrupar)),
    o.asistentes.total, o.asistentes.hombres, o.asistentes.mujeres,
    o.atenciones.total, o.atenciones.hombres, o.atenciones.mujeres,
  ];
  const aplicados = filtrosEnTexto({ ...filtros, vinculos: [], agruparFuncionarios: false }).filter(f => f.nombre !== 'Mes');
  return {
    encabezado: [
      'Universidad del Cauca',
      'Coordinación Deporte para Todos',
      'Informe mensual de participación',
      etiquetaMes(filtros.mes),
      aplicados.length ? `Filtros aplicados: ${aplicados.map(f => `${f.nombre}: ${f.valor}`).join(' · ')}` : 'Filtros aplicados: ninguno',
      `Generado: ${opciones.generado}`,
    ],
    vinculos: columnas.map(NOMBRE_COLUMNA_VINCULO),
    filas: r.porInstructor.map((i, k) => [k + 1, deportesDe(i), nombreDePersona(i.instructor), ...celdas(i)]),
    total: ['', 'TOTAL', '', ...celdas(r.totalGeneralPorInstructor)],
    archivo: `informe_deporte_instructor_${filtros.mes}.xlsx`,
  };
}
