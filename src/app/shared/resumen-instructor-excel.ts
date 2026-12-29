import { ContenidoResumenExcel } from './resumen-instructor.util';
import { descargarArchivo } from './listado-inscritos-excel';

/**
 * Excel del resumen por deporte e instructor (hoja "Informe"). Cada texto se escribe como celda de tipo cadena: Excel nunca la
 * interpreta como fórmula, aunque empiece por =, +, - o @ (protección contra la inyección de fórmulas).
 */
export type Celda = {
  value: string | number; type: StringConstructor | NumberConstructor; fontWeight?: 'bold'; align?: 'center' | 'left' | 'right';
  columnSpan?: number; rowSpan?: number;
};

const texto = (value: string, extra: Partial<Celda> = {}): Celda => ({ value, type: String, ...extra });
const numero = (value: number, extra: Partial<Celda> = {}): Celda => ({ value, type: Number, ...extra });
const dato = (v: string | number, extra: Partial<Celda> = {}): Celda => (typeof v === 'number' ? numero(v, { align: 'right', ...extra }) : texto(v, extra));

export function filasDeExcel(c: ContenidoResumenExcel): (Celda | null)[][] {
  const n = c.vinculos.length;
  const cab = { fontWeight: 'bold' as const, align: 'center' as const };
  const fijas = (etiqueta: string): Celda => texto(etiqueta, { ...cab, rowSpan: 2 });
  const sub = ['Total', 'Masculino', 'Femenino'];
  const filas: (Celda | null)[][] = c.encabezado.map((linea, i) => [texto(linea, i < 3 ? { fontWeight: 'bold' } : {})]);
  filas.push(
    [],
    [fijas('#'), fijas('DEPORTE'), fijas('INSTRUCTOR'), fijas('CURSOS OFERTADOS'), texto('INSCRITOS', { ...cab, columnSpan: 3 }), null, null,
      ...c.vinculos.map(v => fijas(v)), texto('ASISTENTES', { ...cab, columnSpan: 3 }), null, null, texto('ATENCIONES', { ...cab, columnSpan: 3 }), null, null],
    [null, null, null, null, ...sub.map(s => texto(s, cab)), ...Array<null>(n).fill(null), ...sub.map(s => texto(s, cab)), ...sub.map(s => texto(s, cab))],
  );
  c.filas.forEach(f => filas.push(f.map(v => dato(v))));
  filas.push(c.total.map(v => dato(v, { fontWeight: 'bold' })));
  return filas;
}

/** La librería se carga solo al descargar: no pesa en el bundle inicial. */
export async function generarExcelResumen(c: ContenidoResumenExcel): Promise<Blob> {
  const { default: escribirExcel } = await import('write-excel-file/browser');
  const columnas = [{ width: 5 }, { width: 22 }, { width: 34 }, { width: 12 }, { width: 10 }, { width: 12 }, { width: 10 },
    ...c.vinculos.map(() => ({ width: 15 })), { width: 10 }, { width: 12 }, { width: 10 }, { width: 10 }, { width: 12 }, { width: 10 }];
  return escribirExcel(filasDeExcel(c) as never, { sheet: 'Informe', columns: columnas }).toBlob();
}

export async function descargarExcelResumen(c: ContenidoResumenExcel): Promise<void> {
  descargarArchivo(await generarExcelResumen(c), c.archivo);
}
