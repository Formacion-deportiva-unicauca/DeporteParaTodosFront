import { HttpParams } from '@angular/common/http';
import { FiltrosReporte } from '../Models/DTOs/reporte-mensual-dto';
import { MesTendenciaDTO } from '../Models/DTOs/tendencia-dto';
import { COLOR_GENERO_PANTALLA } from './graficas-mes.util';
import { MesDelPeriodo, PeriodoAcademico, ultimoMesDelPeriodo } from './periodos-academicos';
import { Medida, formatoNumero } from './reporte-mensual.util';

/**
 * Datos de la gráfica de tendencia por semestre (funciones puras, sin Angular). Solo presentación: las cifras vienen del backend tal cual.
 * Colores: los mismos de género de las demás gráficas; lo que no tiene género va en gris (nunca naranja, que es del error).
 */

export const COLOR_SIN_DATO_GENERO = 'var(--color-deshabilitado-texto)';

export const NOTA_SEMESTRE = 'Cada semestre tiene su propia oferta de cursos, por eso la comparación se hace dentro del semestre.';
export const TEXTO_PRIMER_MES = 'Primer mes del semestre: no se compara con el semestre anterior';

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export interface BarraTendencia {
  anio: number;
  mes: number;
  /** "jul" */
  etiqueta: string;
  /** Un semestre cabe en un año: el año va solo en la primera barra. */
  anioVisible: string;
  /** "julio de 2026" */
  nombreLargo: string;
  hombres: number;
  mujeres: number;
  sinDato: number;
  total: number;
  /** Alto de la barra respecto a la más alta (0 a 1). */
  fraccion: number;
  /** Es el mes del reporte (se resalta). */
  delReporte: boolean;
  /** "Mes actual" si es el mes real de hoy, "Mes del reporte" en otro caso; vacío si no es el del reporte. */
  marca: string;
  /** Mes que aún no llega: sin cifra ni barra (nunca un 0). */
  porVenir: boolean;
}

export interface Comparacion {
  /** Texto bajo el título, listo para mostrar. */
  texto: string;
  tipo: 'sube' | 'baja' | 'igual' | 'sinDatos';
}

export interface DatosTendencia {
  barras: BarraTendencia[];
  /** Hay al menos un mes ya llegado con valor en la medida elegida. */
  hayDatos: boolean;
  /** Algún mes tiene personas sin dato de género (se agrega la porción gris y su leyenda). */
  haySinDato: boolean;
  /** Null cuando no hay mes que comparar (enero, que muestra el semestre anterior sin resaltar ninguno). */
  comparacion: Comparacion | null;
  /** Resumen para lectores de pantalla (aria-label). */
  resumen: string;
}

/** Estado de la tendencia que guarda quien usa la gráfica: la sección se vuelve a crear con cada consulta y no debe volver a pedir lo mismo. */
export interface EstadoTendencia {
  /** Parámetros de la última petición (vacío = ninguna en curso ni resuelta). */
  clave: string;
  estado: 'inactivo' | 'cargando' | 'listo' | 'error';
  serie: MesTendenciaDTO[];
  /** Con 422 (filtros que el backend no acepta) el texto es distinto al de un fallo cualquiera. */
  filtrosInvalidos: boolean;
}

export function estadoTendenciaInicial(): EstadoTendencia {
  return { clave: '', estado: 'inactivo', serie: [], filtrosInvalidos: false };
}

const claveMes = (m: MesDelPeriodo): string => `${m.anio}-${String(m.mes).padStart(2, '0')}`;

/**
 * Los filtros con los que se pide un periodo: los aplicados, con el ÚLTIMO mes del periodo como mes final. (El backend acepta meses
 * futuros; los que aún no llegan se descartan al dibujar.) Vínculo y agrupar no se envían.
 */
export function filtrosDeTendencia(filtros: FiltrosReporte, periodo: PeriodoAcademico): FiltrosReporte {
  return { ...filtros, mes: claveMes(ultimoMesDelPeriodo(periodo)) };
}

/** Mismos filtros y mismo periodo = misma clave = un solo pedido, aunque cambie el mes del reporte dentro del periodo. */
export function claveTendencia(filtros: FiltrosReporte, periodo: PeriodoAcademico): string {
  return new HttpParams({ fromObject: {
    mes: claveMes(ultimoMesDelPeriodo(periodo)), meses: periodo.meses.length, disciplina: filtros.disciplina, modalidad: filtros.modalidad,
    publico: filtros.publico, genero: filtros.genero, facultad: filtros.facultad, programa: filtros.programa,
    categoria: filtros.curso?.categoria ?? '', curso: filtros.curso?.curso ?? '',
  } }).toString();
}

export function nombreMes(mes: number, anio: number): string {
  return `${MESES_LARGOS[mes - 1] ?? mes} de ${anio}`;
}

/** "Frente al mes anterior: +N (+X %)", "-N (-X %)" o "igual"; con el mes anterior en 0 no hay porcentaje (nunca se divide entre cero). */
export function compararConMesAnterior(actual: number, anterior: number | null): Comparacion {
  if (anterior === null || anterior === 0) return { texto: 'Sin datos del mes anterior', tipo: 'sinDatos' };
  const diferencia = actual - anterior;
  if (diferencia === 0) return { texto: 'Frente al mes anterior: igual', tipo: 'igual' };
  const signo = diferencia > 0 ? '+' : '-';
  const porcentaje = Math.round((Math.abs(diferencia) / anterior) * 100);
  return { texto: `Frente al mes anterior: ${signo}${formatoNumero(Math.abs(diferencia))} (${signo}${porcentaje} %)`, tipo: diferencia > 0 ? 'sube' : 'baja' };
}

function valoresDe(m: MesTendenciaDTO | undefined, medida: Medida): { hombres: number; mujeres: number; sinDato: number; total: number } {
  const c = m ? (medida === 'atenciones' ? m.atenciones : m.inscritos) : null;
  return { hombres: c?.hombres ?? 0, mujeres: c?.mujeres ?? 0, sinDato: c?.sinDato ?? 0, total: c?.total ?? 0 };
}

/**
 * Las barras de los meses del periodo. mesReal es "yyyy-MM" (hoy): los meses posteriores salen "por venir", sin cifra; los pasados sin
 * datos salen con 0. La comparación es del mes del reporte con el anterior DEL MISMO periodo.
 */
export function datosTendencia(periodo: PeriodoAcademico, serie: MesTendenciaDTO[], medida: Medida, mesReal: string, mesReporte: MesDelPeriodo): DatosTendencia {
  const porMes = new Map(serie.map(m => [`${m.anio}-${m.mes}`, m]));
  const [realAnio, realMes] = mesReal.split('-').map(Number);
  const llega = (m: MesDelPeriodo): boolean => m.anio * 12 + m.mes <= realAnio * 12 + realMes;
  const valores = periodo.meses.map(m => (llega(m) ? valoresDe(porMes.get(`${m.anio}-${m.mes}`), medida) : null));
  const tope = Math.max(0, ...valores.map(v => v?.total ?? 0));
  const barras: BarraTendencia[] = periodo.meses.map((m, i) => {
    const v = valores[i] ?? { hombres: 0, mujeres: 0, sinDato: 0, total: 0 };
    const delReporte = periodo.contieneMes && m.anio === mesReporte.anio && m.mes === mesReporte.mes;
    return {
      anio: m.anio, mes: m.mes, etiqueta: MESES_CORTOS[m.mes - 1] ?? String(m.mes), anioVisible: i === 0 ? String(m.anio) : '',
      nombreLargo: nombreMes(m.mes, m.anio), ...v, fraccion: tope > 0 ? v.total / tope : 0, delReporte,
      marca: delReporte ? (m.anio === realAnio && m.mes === realMes ? 'Mes actual' : 'Mes del reporte') : '', porVenir: valores[i] === null,
    };
  });
  const iReporte = barras.findIndex(b => b.delReporte);
  const actual = iReporte >= 0 ? barras[iReporte] : null;
  let comparacion: Comparacion | null = null;
  if (actual && !actual.porVenir) {
    comparacion = iReporte === 0 ? { texto: TEXTO_PRIMER_MES, tipo: 'sinDatos' } : compararConMesAnterior(actual.total, barras[iReporte - 1].total);
  }
  const palabra = medida === 'atenciones' ? 'atenciones' : 'inscritos';
  const resumen = barras
    .map(b => b.porVenir
      ? `${b.nombreLargo}: por venir`
      : `${b.nombreLargo}${b.delReporte ? ` (${b.marca.toLowerCase()})` : ''}: ${formatoNumero(b.total)} ${palabra}, ${formatoNumero(b.hombres)} hombres y ${formatoNumero(b.mujeres)} mujeres`)
    .join('; ');
  return { barras, hayDatos: tope > 0, haySinDato: valores.some(v => (v?.sinDato ?? 0) > 0), comparacion, resumen };
}

/** "Atenciones del semestre 2026-2 (ago – dic 2026)" */
export function tituloDeTendencia(medida: Medida, periodo: PeriodoAcademico): string {
  return `${medida === 'atenciones' ? 'Atenciones' : 'Inscritos'} del semestre ${periodo.etiqueta} (${periodo.rango})`;
}

export function fraseDeTendencia(medida: Medida): string {
  return medida === 'atenciones'
    ? 'Atenciones: cada vez que una persona asistió a una clase en el mes.'
    : 'Inscritos: personas con inscripción vigente durante el mes.';
}

/** Nota cuando el mes del reporte no tiene oferta (enero) y se muestra el semestre anterior; vacía en los demás casos. */
export function notaSinOferta(periodo: PeriodoAcademico, mesReporte: MesDelPeriodo): string {
  if (periodo.contieneMes) return '';
  const nombre = MESES_LARGOS[mesReporte.mes - 1] ?? String(mesReporte.mes);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} no tiene oferta de cursos; se muestra el semestre ${periodo.etiqueta}.`;
}

export const COLORES_TENDENCIA = { hombres: COLOR_GENERO_PANTALLA['Hombres'], mujeres: COLOR_GENERO_PANTALLA['Mujeres'], sinDato: COLOR_SIN_DATO_GENERO };
