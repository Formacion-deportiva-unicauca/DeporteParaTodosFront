import { CifrasResumenDTO, FilaResumenDTO, ResumenDeporteInstructorDTO, SubtotalResumenDTO, VinculoResumenDTO } from '../Models/DTOs/resumen-deporte-instructor-dto';
import { FiltrosReporte } from '../Models/DTOs/reporte-mensual-dto';
import { nombreDePersona } from './nombre-persona.util';
import { etiquetaMes, etiquetaVinculoPlural, filtrosEnTexto } from './reporte-mensual.util';

/** Reglas puras de "Resumen por deporte e instructor" y de su Excel: sin Angular, sin red. */

export const FUNCIONARIOS = 'Funcionarios';
const VINCULOS_FUNCIONARIO = new Set(['Docente', 'Administrativo', 'Contratista']);

/** Un deporte con sus instructores y su subtotal (el que calculó el backend). */
export interface GrupoDeporteResumen {
  deporte: string;
  filas: FilaResumenDTO[];
  subtotal: SubtotalResumenDTO;
}

/**
 * Agrupa las filas por deporte conservando el orden recibido. Si el backend no trae el subtotal de un deporte, se suma de sus filas
 * (así la pantalla nunca queda sin esa fila).
 */
export function agruparPorDeporte(r: ResumenDeporteInstructorDTO): GrupoDeporteResumen[] {
  const grupos: GrupoDeporteResumen[] = [];
  for (const fila of r.filas) {
    let g = grupos.find(x => x.deporte === fila.deporte);
    if (!g) {
      g = { deporte: fila.deporte, filas: [], subtotal: r.subtotalesPorDeporte.find(s => s.deporte === fila.deporte) ?? sumar(fila.deporte, []) };
      grupos.push(g);
    }
    g.filas.push(fila);
  }
  for (const g of grupos) {
    if (!r.subtotalesPorDeporte.some(s => s.deporte === g.deporte)) g.subtotal = sumar(g.deporte, g.filas);
  }
  return grupos;
}

function sumar(deporte: string, filas: CifrasResumenDTO[]): SubtotalResumenDTO {
  const c = (f: (x: CifrasResumenDTO) => { hombres: number; mujeres: number }): { hombres: number; mujeres: number; total: number } => {
    const hombres = filas.reduce((a, x) => a + f(x).hombres, 0);
    const mujeres = filas.reduce((a, x) => a + f(x).mujeres, 0);
    return { hombres, mujeres, total: hombres + mujeres };
  };
  const porVinculo = new Map<string, VinculoResumenDTO>();
  filas.flatMap(f => f.porVinculo).forEach(v => {
    const actual = porVinculo.get(v.vinculo) ?? { vinculo: v.vinculo, inscritos: 0, asistentes: 0 };
    porVinculo.set(v.vinculo, { vinculo: v.vinculo, inscritos: actual.inscritos + v.inscritos, asistentes: actual.asistentes + v.asistentes });
  });
  return { deporte, cursosOfertados: filas.reduce((a, x) => a + x.cursosOfertados, 0), inscritos: c(x => x.inscritos), atenciones: c(x => x.atenciones),
    asistentes: c(x => x.asistentes), porVinculo: [...porVinculo.values()] };
}

/** Un deporte con un solo instructor se dibuja en una sola fila, sin flecha ni subtotal aparte. */
export function esUnico(g: GrupoDeporteResumen): boolean {
  return g.filas.length === 1;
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

/** Las columnas de la vista Vínculo (las de los totales, que traen siempre los cuatro vínculos). */
export function columnasDeVinculo(r: ResumenDeporteInstructorDTO, agrupar: boolean): string[] {
  const nombres = [...new Set([...r.totales.porVinculo, ...r.filas.flatMap(f => f.porVinculo)].map(v => v.vinculo))];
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

export const TEXTO_VACIO_RESUMEN = 'No hay actividad de instructores para los filtros elegidos.';

export function resumenVacio(r: ResumenDeporteInstructorDTO): boolean {
  return r.filas.length === 0;
}

// ───────────────────────── Excel ─────────────────────────

export interface ContenidoResumenExcel {
  /** Encabezado: una línea por entrada. */
  encabezado: string[];
  /** Etiquetas de las columnas de vínculo, en mayúsculas ("ESTUDIANTES", …). */
  vinculos: string[];
  /** Una fila por instructor: #, deporte, instructor, cursos, inscritos (3), vínculos, asistentes (3), atenciones (3). */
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
    filas: r.filas.map((f, i) => [i + 1, f.deporte, nombreDePersona(f.instructor), ...celdas(f)]),
    total: ['', 'TOTAL', '', ...celdas(r.totales)],
    archivo: `informe_deporte_instructor_${filtros.mes}.xlsx`,
  };
}
