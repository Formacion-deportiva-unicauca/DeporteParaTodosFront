import { PorVinculoDTO, ReporteMensualDTO } from '../Models/DTOs/reporte-mensual-dto';
import { Medida, formatoNumero, valorDeFila } from './reporte-mensual.util';

/**
 * Datos de las gráficas del mes (funciones puras, sin Angular). Solo presentación: todo sale de las cifras que ya trae el reporte.
 * Los colores son los tokens de src/styles/tokens.css; el naranja es del error y nunca se usa para datos.
 */

/**
 * Hombres: color primario (#000066). Mujeres: rojo claro del secundario (#DB141C). Se usan igual en todas las gráficas y leyendas con género
 * y en el PDF (que escribe los mismos valores en reporte-mensual-colores.ts, porque un PDF no entiende variables CSS).
 */
export const COLOR_GENERO_PANTALLA: Record<string, string> = {
  Hombres: 'var(--color-primario)',
  Mujeres: 'var(--color-secundario-light)',
};

/**
 * Cuatro vínculos de las familias tonal, verde de accesibilidad y neutra; ninguno es el color de Hombres (primario) ni el de Mujeres
 * (secundario claro). Contraste contra el blanco: terciario 4,8:1; accesibilidad 4,0:1; primario claro 6,4:1; neutro 9,7:1 (todos sobre 3:1).
 * "Funcionarios" (agrupado) toma el verde, que en esa dona no se repite.
 */
export const COLOR_VINCULO_PANTALLA: Record<string, string> = {
  Estudiante: 'var(--color-terciario)',
  Docente: 'var(--color-accesibilidad)',
  Administrativo: 'var(--color-primario-light)',
  Contratista: 'var(--color-neutro-texto)',
  Funcionarios: 'var(--color-accesibilidad)',
};
const COLOR_SIN_VINCULO = 'var(--color-deshabilitado-texto)';

export function colorDeVinculoPantalla(nombre: string): string {
  return COLOR_VINCULO_PANTALLA[nombre] ?? COLOR_SIN_VINCULO;
}

export const MAXIMO_CURSOS = 10;

export interface SeparadorDona { x1: number; y1: number; x2: number; y2: number }

/** Frecuencia de asistencia de un curso: el estado lo guarda quien usa la gráfica para no repetir el pedido si la sección se vuelve a crear. */
export interface EstadoFrecuencia {
  /** Curso, mes y año del último pedido (vacío = ninguno en curso ni resuelto). */
  clave: string;
  estado: 'inactivo' | 'cargando' | 'listo' | 'error' | 'vacio';
  dona: DatosDona | null;
  separadores: SeparadorDona[];
}

export function estadoFrecuenciaInicial(): EstadoFrecuencia {
  return { clave: '', estado: 'inactivo', dona: null, separadores: [] };
}

/** Frase bajo el selector: qué significa la opción elegida. */
export function fraseDeMedida(medida: Medida): string {
  return medida === 'atenciones'
    ? 'Atenciones: cada vez que una persona asistió a una clase en el mes.'
    : 'Inscritos: personas matriculadas en algún curso este mes.';
}

export function tituloDeCursos(medida: Medida): string {
  return medida === 'atenciones' ? '¿Qué cursos tienen más atenciones?' : '¿Qué cursos tienen más inscritos?';
}

/**
 * Porcentajes enteros que suman exactamente 100 (método del resto mayor). Con total 0 todos son 0.
 * Un valor con cantidad mayor que 0 puede quedar en 0 % si es muy pequeño; la cifra de la leyenda sigue diciendo cuántos son.
 */
export function porcentajesQueSuman100(valores: number[]): number[] {
  const total = valores.reduce((a, v) => a + v, 0);
  if (total <= 0) return valores.map(() => 0);
  const exactos = valores.map(v => (v / total) * 100);
  const base = exactos.map(Math.floor);
  let faltan = 100 - base.reduce((a, v) => a + v, 0);
  const orden = exactos.map((e, i) => ({ i, resto: e - base[i] })).sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const o of orden) {
    if (faltan-- <= 0) break;
    base[o.i]++;
  }
  return base;
}

export interface RebanadaDona {
  nombre: string;
  valor: number;
  porcentaje: number;
  color: string;
  /** Fracción del círculo (0 a 1) que ocupa y dónde empieza: la dona se dibuja con ellas. */
  fraccion: number;
  inicio: number;
  /** "Hombres · 105 · 59 %" */
  texto: string;
}

export interface DatosDona {
  total: number;
  rebanadas: RebanadaDona[];
  /** Resumen para lectores de pantalla (aria-label). */
  resumen: string;
}

function construirDona(items: { nombre: string; valor: number; color: string }[]): DatosDona {
  const total = items.reduce((a, i) => a + i.valor, 0);
  const pct = porcentajesQueSuman100(items.map(i => i.valor));
  let inicio = 0;
  const rebanadas = items.map((it, k) => {
    const fraccion = total > 0 ? it.valor / total : 0;
    const r: RebanadaDona = {
      nombre: it.nombre, valor: it.valor, porcentaje: pct[k], color: it.color, fraccion, inicio,
      texto: `${it.nombre} · ${formatoNumero(it.valor)} · ${pct[k]} %`,
    };
    inicio += fraccion;
    return r;
  });
  return { total, rebanadas, resumen: rebanadas.map(r => `${r.nombre}: ${formatoNumero(r.valor)} (${r.porcentaje} %)`).join('; ') };
}

/** Dona de género: Hombres y Mujeres de la medida elegida. */
export function donaGenero(reporte: ReporteMensualDTO, medida: Medida): DatosDona {
  const t = reporte.totales;
  const h = (medida === 'atenciones' ? t?.atencionesHombres : t?.inscritosHombres) ?? 0;
  const m = (medida === 'atenciones' ? t?.atencionesMujeres : t?.inscritosMujeres) ?? 0;
  return construirDona([
    { nombre: 'Hombres', valor: h, color: COLOR_GENERO_PANTALLA['Hombres'] },
    { nombre: 'Mujeres', valor: m, color: COLOR_GENERO_PANTALLA['Mujeres'] },
  ]);
}

/** Vínculos que se muestran siempre (aunque valgan 0): los cuatro, o Estudiante y Funcionarios si se agrupa. */
export function vinculosEsperados(agruparFuncionarios: boolean): string[] {
  return agruparFuncionarios ? ['Estudiante', 'Funcionarios'] : ['Estudiante', 'Docente', 'Administrativo', 'Contratista'];
}

/** Dona de vínculo: las categorías esperadas aparecen con 0 si el reporte no las trae; las demás (p. ej. "Sin vínculo") se agregan al final. */
export function donaVinculo(porVinculo: PorVinculoDTO[], medida: Medida, agruparFuncionarios: boolean): DatosDona {
  const valor = (v: PorVinculoDTO): number => (medida === 'atenciones' ? v.atenciones : v.inscritos);
  const esperados = vinculosEsperados(agruparFuncionarios);
  const items = esperados.map(nombre => ({ nombre, valor: porVinculo.filter(v => v.vinculo === nombre).reduce((a, v) => a + valor(v), 0) }));
  const extras = porVinculo.filter(v => !esperados.includes(v.vinculo)).map(v => ({ nombre: v.vinculo, valor: valor(v) }));
  return construirDona([...items, ...extras].map(i => ({ ...i, color: colorDeVinculoPantalla(i.nombre) })));
}

export interface BarraCurso {
  curso: string;
  categoria: string;
  hombres: number;
  mujeres: number;
  total: number;
  /** Largo de la barra respecto a la más larga (0 a 1) y de cada segmento respecto a la barra (0 a 1). */
  fraccion: number;
  fraccionHombres: number;
  fraccionMujeres: number;
  /** Número dentro del segmento solo si cabe. */
  numeroHombres: boolean;
  numeroMujeres: boolean;
  etiqueta: string;
}

export interface DatosCursos {
  barras: BarraCurso[];
  /** Cuántos cursos tienen datos en la medida elegida. */
  cursosConDatos: number;
  /** Nota bajo la gráfica cuando hay más de 10 cursos; vacía si no. */
  nota: string;
  resumen: string;
}

/** ¿Cabe el número dentro de un segmento? Aproximación por ancho relativo y cantidad de dígitos (la pista mide al menos ~200 px). */
function cabe(valor: number, fraccionDeLaPista: number): boolean {
  return valor > 0 && fraccionDeLaPista >= 0.05 + 0.04 * String(valor).length;
}

/** Top 10 de cursos por la medida elegida, de mayor a menor (empates por nombre); una barra por curso, sin agrupar "Otros". */
export function topCursos(reporte: ReporteMensualDTO, medida: Medida, maximo = MAXIMO_CURSOS): DatosCursos {
  const con = reporte.filas
    .map(f => ({ f, v: valorDeFila(f, medida) }))
    .filter(x => x.v.total > 0)
    .sort((a, b) => b.v.total - a.v.total || a.f.curso.localeCompare(b.f.curso, 'es'));
  const tope = con[0]?.v.total ?? 0;
  const barras: BarraCurso[] = con.slice(0, maximo).map(({ f, v }) => {
    const fraccion = tope > 0 ? v.total / tope : 0;
    const fh = v.total > 0 ? v.hombres / v.total : 0;
    const fm = v.total > 0 ? v.mujeres / v.total : 0;
    return {
      curso: f.curso, categoria: f.modalidad, hombres: v.hombres, mujeres: v.mujeres, total: v.total, fraccion, fraccionHombres: fh, fraccionMujeres: fm,
      numeroHombres: cabe(v.hombres, fraccion * fh), numeroMujeres: cabe(v.mujeres, fraccion * fm),
      etiqueta: `${f.curso}: ${formatoNumero(v.total)} (hombres ${formatoNumero(v.hombres)}, mujeres ${formatoNumero(v.mujeres)})`,
    };
  });
  const palabra = medida === 'atenciones' ? 'atenciones' : 'inscritos';
  const nota = con.length > maximo
    ? `Mostrando los ${maximo} con más ${palabra} de ${formatoNumero(con.length)} cursos. Use los filtros de Deporte o Categoría, o la tabla Detalle por curso, para ver los demás.`
    : '';
  return { barras, cursosConDatos: con.length, nota, resumen: barras.map(b => b.etiqueta).join('; ') };
}

// ───────────────────────── Frecuencia de asistencia (un solo curso) ─────────────────────────

/** Los cuatro grupos de la dona "¿Con qué frecuencia asisten?", en orden. Colores: ninguno es de género ni de vínculo. */
export const GRUPOS_FRECUENCIA: { nombre: string; color: string }[] = [
  { nombre: 'No asistió', color: 'var(--color-deshabilitado-texto)' },
  { nombre: '1 vez', color: 'var(--color-pdi-4)' },
  { nombre: '2 a 3 veces', color: 'var(--color-pdi-3)' },
  { nombre: '4 o más veces', color: 'var(--color-pdi-5)' },
];

function grupoDeFrecuencia(atenciones: number): number {
  return atenciones <= 0 ? 0 : atenciones === 1 ? 1 : atenciones <= 3 ? 2 : 3;
}

/** Agrupa a las personas por número de atenciones: solo recibe y devuelve cifras (ningún dato personal). El total es el de inscritos. */
export function frecuenciaAsistencia(atenciones: number[]): DatosDona {
  const cuentas = GRUPOS_FRECUENCIA.map(() => 0);
  atenciones.forEach(a => { cuentas[grupoDeFrecuencia(a)]++; });
  return construirDona(GRUPOS_FRECUENCIA.map((g, i) => ({ nombre: g.nombre, valor: cuentas[i], color: g.color })));
}

/** El curso del reporte cuando el reporte aplicado tiene exactamente uno; si no, null. La categoría sale del detalle (la que pide el endpoint). */
export function cursoUnico(reporte: ReporteMensualDTO | null): { categoria: string; curso: string } | null {
  if (!reporte || reporte.filas.length !== 1) return null;
  const f = reporte.filas[0];
  const deDetalle = (reporte.detallePorDeporte ?? []).flatMap(d => d.cursos).filter(c => c.curso === f.curso);
  return { categoria: deDetalle.length === 1 ? deDetalle[0].categoria : f.modalidad, curso: f.curso };
}
