import { ContenidoListado } from './listado-inscritos.util';
import {
  COLORES_EXCEL, Celda, ESTILO_COLUMNA, Estilo, bloqueTitulos, estiloDato, numero, texto,
} from './excel-estilos';

/**
 * Excel del listado (.xlsx). Cada texto se escribe como celda de tipo cadena: Excel nunca la interpreta como fórmula, aunque
 * empiece por =, +, - o @ (protección contra la inyección de fórmulas), y no se agrega ningún carácter visible al dato.
 */
export type { Celda } from './excel-estilos';

const COLUMNAS = 5;
export const ANCHOS_LISTADO = [38, 18, 46, 18, 14];
const ROTULO: Estilo = { fontWeight: 'bold', textColor: COLORES_EXCEL.primario, alignVertical: 'center' };

export function filasDeExcel(c: ContenidoListado): (Celda | null)[][] {
  const vacias = (n: number): null[] => Array<null>(n).fill(null);
  /** Rótulo en negrita y, a su derecha, el valor combinado sobre el resto del ancho. */
  const par = (rotulo: string, valor: string): (Celda | null)[] =>
    [texto(rotulo, ROTULO), texto(valor, { align: 'left', alignVertical: 'center', columnSpan: COLUMNAS - 1 }), ...vacias(COLUMNAS - 2)];
  const caja: Estilo = { ...estiloDato('center'), backgroundColor: COLORES_EXCEL.tonal95, textColor: COLORES_EXCEL.primario, fontWeight: 'bold' };
  const filas: (Celda | null)[][] = bloqueTitulos(['Universidad del Cauca', 'Coordinación Deporte para Todos', c.titulo], COLUMNAS);
  filas.push(
    [],
    par('Curso', c.curso),
    par('Deporte', c.deporte),
    par('Categoría', c.categoria),
    par('Público', c.publico),
    par('Grupo', c.grupo),
    par('Mes', c.mes),
    par('Generado', c.generado),
  );
  if (c.busqueda) filas.push(par('Filtrado por', `«${c.busqueda}»`));
  filas.push(par('Aviso', c.aviso), []);
  // Resumen: recuadro de rótulos (negrita) y, debajo, sus cifras
  filas.push(
    ['Inscritos', 'Atenciones', 'Masculino', 'Femenino'].map(r => texto(r, caja)),
    [c.cifras.inscritos, c.cifras.atenciones, c.cifras.hombres, c.cifras.mujeres].map(n => numero(n, { ...caja, fontWeight: undefined })),
    [],
  );
  filas.push(c.cabecera.map(h => texto(h, { ...ESTILO_COLUMNA, height: 24 })));
  c.filas.forEach((f, k) => filas.push(f.map((valor, i) => {
    const estilo = estiloDato(i === 4 ? 'center' : 'left', k % 2 === 1);
    return i === 4 ? numero(Number(valor), estilo) : texto(valor, estilo);
  })));
  return filas;
}

/** La librería se carga solo al descargar: no pesa en el bundle inicial. Hoja vertical y sin cuadrícula. */
export async function generarExcel(c: ContenidoListado): Promise<Blob> {
  const { default: escribirExcel } = await import('write-excel-file/browser');
  return escribirExcel(filasDeExcel(c) as never, { sheet: 'Listado', columns: ANCHOS_LISTADO.map(width => ({ width })), showGridLines: false } as never).toBlob();
}

/** Descarga un archivo generado en memoria (el navegador lo guarda con el nombre dado). */
export function descargarArchivo(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url));
}

export async function descargarExcel(c: ContenidoListado): Promise<void> {
  descargarArchivo(await generarExcel(c), c.archivoExcel);
}
