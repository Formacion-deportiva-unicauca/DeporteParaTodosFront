import { HttpParams } from '@angular/common/http';
import { FiltrosReporte } from '../Models/DTOs/reporte-mensual-dto';
import { MesTendenciaDTO } from '../Models/DTOs/tendencia-dto';
import { COLOR_GENERO_PANTALLA } from './graficas-mes.util';
import { Medida, formatoNumero } from './reporte-mensual.util';

/**
 * Datos de la gráfica de tendencia mensual (funciones puras, sin Angular). Solo presentación: las cifras vienen del backend tal cual.
 * Colores: los mismos de género de las demás gráficas; lo que no tiene género va en gris (nunca naranja, que es del error).
 */

export type MesesTendencia = 6 | 12;
export const OPCIONES_MESES: MesesTendencia[] = [6, 12];
export const COLOR_SIN_DATO_GENERO = 'var(--color-deshabilitado-texto)';

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export interface BarraTendencia {
  anio: number;
  mes: number;
  /** "jul" y, solo en la primera barra o al cambiar de año, el año aparte. */
  etiqueta: string;
  anioVisible: string;
  /** "julio de 2026" */
  nombreLargo: string;
  hombres: number;
  mujeres: number;
  sinDato: number;
  total: number;
  /** Alto de la barra respecto a la más alta (0 a 1). */
  fraccion: number;
  actual: boolean;
}

export interface Comparacion {
  /** Texto bajo el título, listo para mostrar. */
  texto: string;
  tipo: 'sube' | 'baja' | 'igual' | 'sinDatos';
}

export interface DatosTendencia {
  barras: BarraTendencia[];
  /** Hay al menos un mes con valor en la medida elegida. */
  hayDatos: boolean;
  /** Algún mes tiene personas sin dato de género (se agrega la porción gris y su leyenda). */
  haySinDato: boolean;
  comparacion: Comparacion;
  /** Resumen para lectores de pantalla (aria-label). */
  resumen: string;
}

/** Estado de la tendencia que guarda quien usa la gráfica: la sección se vuelve a crear con cada consulta y no debe volver a pedir lo mismo. */
export interface EstadoTendencia {
  /** Parámetros de la última petición (vacío = ninguna en curso ni resuelta). */
  clave: string;
  meses: MesesTendencia;
  estado: 'inactivo' | 'cargando' | 'listo' | 'error';
  serie: MesTendenciaDTO[];
  /** Con 422 (filtros que el backend no acepta) el texto es distinto al de un fallo cualquiera. */
  filtrosInvalidos: boolean;
}

export function estadoTendenciaInicial(): EstadoTendencia {
  return { clave: '', meses: 6, estado: 'inactivo', serie: [], filtrosInvalidos: false };
}

/** Misma combinación de filtros, mes y cantidad de meses = misma clave = un solo pedido. Vínculo y agrupar no se envían, así que no entran. */
export function claveTendencia(filtros: FiltrosReporte, meses: number): string {
  return new HttpParams({ fromObject: {
    mes: filtros.mes, meses, disciplina: filtros.disciplina, modalidad: filtros.modalidad, publico: filtros.publico, genero: filtros.genero,
    facultad: filtros.facultad, programa: filtros.programa, categoria: filtros.curso?.categoria ?? '', curso: filtros.curso?.curso ?? '',
  } }).toString();
}

export function nombreMes(mes: number, anio: number): string {
  return `${MESES_LARGOS[mes - 1] ?? mes} de ${anio}`;
}

function valoresDe(m: MesTendenciaDTO, medida: Medida): { hombres: number; mujeres: number; sinDato: number; total: number } {
  const c = medida === 'atenciones' ? m.atenciones : m.inscritos;
  return { hombres: c?.hombres ?? 0, mujeres: c?.mujeres ?? 0, sinDato: c?.sinDato ?? 0, total: c?.total ?? 0 };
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

export function datosTendencia(serie: MesTendenciaDTO[], medida: Medida): DatosTendencia {
  const valores = serie.map(m => valoresDe(m, medida));
  const tope = Math.max(0, ...valores.map(v => v.total));
  const barras: BarraTendencia[] = serie.map((m, i) => {
    const v = valores[i];
    const cambiaAnio = i === 0 || m.mes === 1;
    return {
      anio: m.anio, mes: m.mes, etiqueta: MESES_CORTOS[m.mes - 1] ?? String(m.mes), anioVisible: cambiaAnio ? String(m.anio) : '',
      nombreLargo: nombreMes(m.mes, m.anio), ...v, fraccion: tope > 0 ? v.total / tope : 0, actual: i === serie.length - 1,
    };
  });
  const ultimo = valores[valores.length - 1]?.total ?? 0;
  const anterior = valores.length > 1 ? valores[valores.length - 2].total : null;
  const comparacion = compararConMesAnterior(ultimo, anterior);
  const palabra = medida === 'atenciones' ? 'atenciones' : 'inscritos';
  const resumen = barras
    .map(b => `${b.nombreLargo}${b.actual ? ' (mes actual)' : ''}: ${formatoNumero(b.total)} ${palabra}, ${formatoNumero(b.hombres)} hombres y ${formatoNumero(b.mujeres)} mujeres`)
    .join('; ');
  return { barras, hayDatos: tope > 0, haySinDato: valores.some(v => v.sinDato > 0), comparacion, resumen };
}

export function tituloDeTendencia(medida: Medida, meses: number): string {
  return `${medida === 'atenciones' ? 'Atenciones' : 'Inscritos'} de los últimos ${meses} meses`;
}

export function fraseDeTendencia(medida: Medida): string {
  return medida === 'atenciones'
    ? 'Atenciones: cada vez que una persona asistió a una clase en el mes.'
    : 'Inscritos: personas con inscripción vigente durante el mes.';
}

export const COLORES_TENDENCIA = { hombres: COLOR_GENERO_PANTALLA['Hombres'], mujeres: COLOR_GENERO_PANTALLA['Mujeres'], sinDato: COLOR_SIN_DATO_GENERO };
