import { ContenidoResumenExcel } from './resumen-instructor.util';
import { descargarArchivo } from './listado-inscritos-excel';
import {
  Celda, ESTILO_COLUMNA, ESTILO_GRUPO, ESTILO_TOTAL, anchoParaEncabezado, bloqueTitulos, estiloDato, numero, texto,
} from './excel-estilos';

/**
 * Excel del resumen por deporte e instructor (hoja "Informe"). Cada texto se escribe como celda de tipo cadena: Excel nunca la
 * interpreta como fórmula, aunque empiece por =, +, - o @ (protección contra la inyección de fórmulas).
 */
export type { Celda } from './excel-estilos';

const SUBTITULOS = ['Total', 'Masculino', 'Femenino'];
export const ROTULO_VINCULOS = 'INSCRITOS POR VÍNCULO';
/** Alto de las filas de encabezado (en puntos): cabe el rótulo en dos líneas. */
const ALTO_ENCABEZADO = 32;

/** Cuántas columnas tiene la tabla: #, deporte, instructor, cursos, inscritos (3), vínculos, asistentes (3), atenciones (3). */
export const columnasDeLaTabla = (c: ContenidoResumenExcel): number => 13 + c.vinculos.length;

export function filasDeExcel(c: ContenidoResumenExcel): (Celda | null)[][] {
  const n = c.vinculos.length;
  const alto = { height: ALTO_ENCABEZADO };
  const fija = (rotulo: string): Celda => texto(rotulo, { ...ESTILO_COLUMNA, ...alto, rowSpan: 2 });
  const grupo = (rotulo: string, span: number): (Celda | null)[] => [texto(rotulo, { ...ESTILO_GRUPO, columnSpan: span }), ...Array<null>(span - 1).fill(null)];
  const sub = (): Celda[] => SUBTITULOS.map(s => texto(s, { ...ESTILO_COLUMNA, ...alto }));
  const filas: (Celda | null)[][] = bloqueTitulos(c.encabezado, columnasDeLaTabla(c));
  filas.push(
    [],
    [fija('#'), fija('DEPORTE(S)'), fija('INSTRUCTOR'), fija('CURSOS OFERTADOS'), ...grupo('INSCRITOS', 3), ...(n ? grupo(ROTULO_VINCULOS, n) : []),
      ...grupo('ASISTENTES', 3), ...grupo('ATENCIONES', 3)],
    [null, null, null, null, ...sub(), ...c.vinculos.map(v => texto(v, { ...ESTILO_COLUMNA, ...alto })), ...sub(), ...sub()],
  );
  const dato = (v: string | number, i: number, alterna: boolean): Celda => {
    const izquierda = i === 1 || i === 2;
    return typeof v === 'number' ? numero(v, estiloDato('center', alterna)) : texto(v, estiloDato(izquierda ? 'left' : 'center', alterna));
  };
  c.filas.forEach((f, k) => filas.push(f.map((v, i) => dato(v, i, k % 2 === 1))));
  filas.push(c.total.map((v, i) => (typeof v === 'number' ? numero(v, ESTILO_TOTAL) : texto(v, { ...ESTILO_TOTAL, align: i === 1 ? 'left' : 'center' }))));
  return filas;
}

/** Anchos de columna (en caracteres) con lo justo para que quepan los datos y cada encabezado sin cortarse. */
export function anchosDeColumna(c: ContenidoResumenExcel): number[] {
  return [5, 32, 36, 12, ...SUBTITULOS.map(s => anchoParaEncabezado(s, 12)), ...c.vinculos.map(v => anchoParaEncabezado(v, 14)),
    ...SUBTITULOS.map(s => anchoParaEncabezado(s, 12)), ...SUBTITULOS.map(s => anchoParaEncabezado(s, 12))];
}

/**
 * La librería se carga solo al descargar: no pesa en el bundle inicial. Hoja horizontal, sin cuadrícula y con las dos primeras columnas
 * (# y DEPORTE(S)) inmovilizadas. La librería no permite inmovilizar solo las filas de encabezado (inmoviliza desde la fila 1, títulos
 * incluidos), ni ajustar a una página de ancho, ni repetir el encabezado al imprimir: eso no se hace.
 */
export async function generarExcelResumen(c: ContenidoResumenExcel): Promise<Blob> {
  const { default: escribirExcel } = await import('write-excel-file/browser');
  const columns = anchosDeColumna(c).map(width => ({ width }));
  return escribirExcel(filasDeExcel(c) as never, { sheet: 'Informe', columns, showGridLines: false, orientation: 'landscape', stickyColumnsCount: 2 } as never).toBlob();
}

export async function descargarExcelResumen(c: ContenidoResumenExcel): Promise<void> {
  descargarArchivo(await generarExcelResumen(c), c.archivo);
}
