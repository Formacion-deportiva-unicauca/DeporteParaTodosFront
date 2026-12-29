/**
 * Estilo común de los Excel del reporte (resumen por instructor y listado de inscritos): colores del lineamiento de la División TIC
 * (los mismos de src/styles/tokens.css; un archivo .xlsx no puede leer variables CSS), bloque de títulos combinado y celdas con borde.
 * Cada texto es una celda de tipo cadena: Excel nunca la interpreta como fórmula (protección contra la inyección de fórmulas).
 */
export const COLORES_EXCEL = {
  primario: '#000066',        // --color-primario
  primarioLight: '#5056AC',   // --color-primario-light
  neutroTexto: '#454444',     // --color-neutro-texto
  neutroHover: '#F6F6F6',     // --color-neutro-hover
  tonal95: '#ECF0FF',         // --color-tonal-95
  sobrePrimario: '#FFFFFF',   // --color-sobre-primario
  borde: '#D9D9D9',           // borde fino gris claro de las celdas de datos
};

export type Celda = {
  value: string | number; type: StringConstructor | NumberConstructor;
  fontWeight?: 'bold'; fontSize?: number; textColor?: string; backgroundColor?: string;
  align?: 'center' | 'left' | 'right'; alignVertical?: 'top' | 'center' | 'bottom'; wrap?: boolean; height?: number;
  columnSpan?: number; rowSpan?: number; borderColor?: string; borderStyle?: 'thin';
};

export type Estilo = Omit<Celda, 'value' | 'type'>;

export const texto = (value: string, estilo: Estilo = {}): Celda => ({ value, type: String, ...estilo });
export const numero = (value: number, estilo: Estilo = {}): Celda => ({ value, type: Number, ...estilo });

const BORDE: Estilo = { borderColor: COLORES_EXCEL.borde, borderStyle: 'thin' };

/** Encabezado de columnas: fondo primario, letra blanca, negrita, centrado en vertical y horizontal. */
export const ESTILO_COLUMNA: Estilo = {
  backgroundColor: COLORES_EXCEL.primario, textColor: COLORES_EXCEL.sobrePrimario, fontWeight: 'bold', align: 'center', alignVertical: 'center', wrap: true, ...BORDE,
};
/** Fila de grupos (INSCRITOS, ASISTENTES…): un tono más claro del primario. */
export const ESTILO_GRUPO: Estilo = { ...ESTILO_COLUMNA, backgroundColor: COLORES_EXCEL.primarioLight };
/** Fila TOTAL: igual que el encabezado de columnas. */
export const ESTILO_TOTAL: Estilo = { ...ESTILO_COLUMNA, wrap: false };

/** Celda de datos con borde fino; `alterna` pinta el fondo gris muy claro de las filas pares. */
export function estiloDato(align: 'left' | 'center' | 'right', alterna = false): Estilo {
  return { align, alignVertical: 'center', ...BORDE, ...(alterna ? { backgroundColor: COLORES_EXCEL.neutroHover } : {}) };
}

/**
 * Bloque de títulos combinado y centrado sobre todo el ancho de la tabla: la 1.ª línea en 14 pt negrita, la 2.ª y la 3.ª en 12 pt negrita
 * y el resto en 10 pt normal, gris oscuro. Devuelve una fila por línea (la 1.ª celda se combina con `columnas - 1` celdas vacías).
 */
export function bloqueTitulos(lineas: string[], columnas: number): (Celda | null)[][] {
  return lineas.map((linea, i) => {
    const estilo: Estilo = i === 0 ? { fontSize: 14, fontWeight: 'bold', textColor: COLORES_EXCEL.primario }
      : i < 3 ? { fontSize: 12, fontWeight: 'bold', textColor: COLORES_EXCEL.primario } : { fontSize: 10, textColor: COLORES_EXCEL.neutroTexto };
    return [texto(linea, { ...estilo, align: 'center', alignVertical: 'center', columnSpan: columnas }), ...Array<null>(columnas - 1).fill(null)];
  });
}

/** Ancho de columna (en caracteres) que alcanza para el encabezado más largo, que va en negrita y mayúsculas. */
export const anchoParaEncabezado = (rotulo: string, minimo = 10): number => Math.max(minimo, Math.ceil(rotulo.length * 1.25) + 2);
