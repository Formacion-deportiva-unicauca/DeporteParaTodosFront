import { ContenidoListado } from './listado-inscritos.util';

/**
 * Excel del listado (.xlsx). Cada texto se escribe como celda de tipo cadena: Excel nunca la interpreta como fórmula, aunque
 * empiece por =, +, - o @ (protección contra la inyección de fórmulas), y no se agrega ningún carácter visible al dato.
 */
type Celda = { value: string | number; type: StringConstructor | NumberConstructor; fontWeight?: 'bold' };

const texto = (value: string, negrita = false): Celda => ({ value, type: String, ...(negrita ? { fontWeight: 'bold' as const } : {}) });

export function filasDeExcel(c: ContenidoListado): (Celda | null)[][] {
  const filas: (Celda | null)[][] = [
    [texto(c.titulo, true)],
    [texto('Curso', true), texto(c.curso)],
    [texto('Deporte', true), texto(c.deporte)],
    [texto('Categoría', true), texto(c.categoria)],
    [texto('Público', true), texto(c.publico)],
    [texto('Grupo', true), texto(c.grupo)],
    [texto('Mes', true), texto(c.mes)],
    [texto('Generado', true), texto(c.generado)],
    [texto('Resumen', true), texto(c.resumen)],
  ];
  if (c.busqueda) filas.push([texto('Filtrado por', true), texto(`«${c.busqueda}»`)]);
  filas.push([texto('Aviso', true), texto(c.aviso)], [], c.cabecera.map(h => texto(h, true)));
  c.filas.forEach(f => filas.push(f.map((valor, i) => (i === 4 ? { value: Number(valor), type: Number } : texto(valor)))));
  return filas;
}

/** La librería se carga solo al descargar: no pesa en el bundle inicial. */
export async function generarExcel(c: ContenidoListado): Promise<Blob> {
  const { default: escribirExcel } = await import('write-excel-file/browser');
  return escribirExcel(filasDeExcel(c) as never, { columns: [{ width: 34 }, { width: 22 }, { width: 38 }, { width: 22 }, { width: 12 }] }).toBlob();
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
