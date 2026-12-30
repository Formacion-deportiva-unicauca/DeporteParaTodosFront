/**
 * Periodos académicos (semestres) para la gráfica de tendencia del reporte mensual.
 *
 * ESTA ES LA ÚNICA CONSTANTE QUE HAY QUE EDITAR si el calendario cambia: cada periodo va de un mes de inicio a un mes de fin, ambos
 * dentro del mismo año y numerados desde 1. No tienen que sumar los 12 meses ni durar lo mismo (hoy el I tiene 6 meses y el II, 5).
 *   - Periodo I: febrero a julio (julio puede traer cursos vacacionales, que cuentan en el I). Se llama "<año>-1".
 *   - Periodo II: agosto a diciembre. Se llama "<año>-2".
 * Un mes que no está en ningún periodo (hoy enero, sin oferta de cursos) muestra el periodo anterior más cercano completo.
 */
export interface DefinicionPeriodo {
  numero: number;
  /** Mes de inicio y de fin (1 a 12), inclusive. */
  mesInicio: number;
  mesFin: number;
}

export const PERIODOS_ACADEMICOS: DefinicionPeriodo[] = [
  { numero: 1, mesInicio: 2, mesFin: 7 },
  { numero: 2, mesInicio: 8, mesFin: 12 },
];

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export interface MesDelPeriodo {
  anio: number;
  mes: number;
}

export interface PeriodoAcademico {
  /** "2026-2" */
  etiqueta: string;
  anio: number;
  numero: number;
  /** Los meses del periodo, del primero al último. */
  meses: MesDelPeriodo[];
  /** "ago – dic 2026" */
  rango: string;
  /** El mes del reporte pertenece al periodo. Falso cuando es un mes sin oferta (enero): se muestra el periodo anterior sin resaltar nada. */
  contieneMes: boolean;
}

const ordenados = (): DefinicionPeriodo[] => [...PERIODOS_ACADEMICOS].sort((a, b) => a.mesInicio - b.mesInicio);

function armar(anio: number, def: DefinicionPeriodo, contieneMes: boolean): PeriodoAcademico {
  const meses = Array.from({ length: def.mesFin - def.mesInicio + 1 }, (_, i) => ({ anio, mes: def.mesInicio + i }));
  return {
    etiqueta: `${anio}-${def.numero}`, anio, numero: def.numero, meses, contieneMes,
    rango: `${MESES_CORTOS[def.mesInicio - 1]} – ${MESES_CORTOS[def.mesFin - 1]} ${anio}`,
  };
}

/**
 * El periodo que se muestra para el mes de un reporte: el que lo contiene o, si el mes no tiene oferta (enero), el periodo
 * anterior más cercano completo (enero de 2027 → "2026-2").
 */
export function periodoDelReporte(anio: number, mes: number): PeriodoAcademico {
  const lista = ordenados();
  const propio = lista.find(p => mes >= p.mesInicio && mes <= p.mesFin);
  if (propio) return armar(anio, propio, true);
  const anterior = [...lista].reverse().find(p => p.mesFin < mes);
  return anterior ? armar(anio, anterior, false) : armar(anio - 1, lista[lista.length - 1], false);
}

export function ultimoMesDelPeriodo(p: PeriodoAcademico): MesDelPeriodo {
  return p.meses[p.meses.length - 1];
}
