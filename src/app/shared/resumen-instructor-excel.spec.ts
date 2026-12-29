import { leerZip } from '../testing/zip';
import { RESUMEN_FICTICIO } from '../testing/resumen-instructor.fixture';
import { filtrosVacios } from './reporte-mensual.util';
import { ContenidoResumenExcel, contenidoResumenExcel } from './resumen-instructor.util';
import { anchosDeColumna, columnasDeLaTabla, filasDeExcel, generarExcelResumen } from './resumen-instructor-excel';

const contenido = (extra: Partial<ContenidoResumenExcel> = {}): ContenidoResumenExcel => ({
  ...contenidoResumenExcel(RESUMEN_FICTICIO, filtrosVacios('2026-11'), { generado: '30/11/2026, 10:33 p. m.', agruparFuncionarios: false }), ...extra,
});

async function abrir(c: ContenidoResumenExcel): Promise<{ hoja: string; cadenas: string; libro: string }> {
  const zip = await leerZip(await (await generarExcelResumen(c)).arrayBuffer());
  const nombres = Object.keys(zip);
  const cadenas = nombres.find(n => /sharedStrings\.xml$/.test(n));
  return { hoja: zip[nombres.find(n => /worksheets\/sheet1\.xml$/.test(n)) as string], cadenas: cadenas ? zip[cadenas] : '', libro: zip[nombres.find(n => /workbook\.xml$/.test(n)) as string] };
}

describe('Excel del resumen por deporte e instructor', () => {
  const valores = (filas: ReturnType<typeof filasDeExcel>): string[][] => filas.map(f => f.map(c => String(c?.value ?? '')));
  const celdasVacias = (f: ReturnType<typeof filasDeExcel>[number]): number => f.filter(c => c === null).length;

  it('encabezado, dos filas de títulos (INSCRITOS / ASISTENTES / ATENCIONES con Total, Masculino, Femenino), filas y TOTAL', () => {
    const v = valores(filasDeExcel(contenido()));
    expect(v[0].filter(x => x)).toEqual(['Universidad del Cauca']);
    expect(v[3].filter(x => x)).toEqual(['Noviembre de 2026']);
    const cab1 = v[7];
    expect(cab1.filter(x => x).slice(0, 5)).toEqual(['#', 'DEPORTE(S)', 'INSTRUCTOR', 'CURSOS OFERTADOS', 'INSCRITOS']);
    expect(cab1.filter(x => x)).toEqual(['#', 'DEPORTE(S)', 'INSTRUCTOR', 'CURSOS OFERTADOS', 'INSCRITOS', 'INSCRITOS POR VÍNCULO', 'ASISTENTES', 'ATENCIONES']);
    expect(v[8].filter(x => x)).toEqual(['Total', 'Masculino', 'Femenino', 'ESTUDIANTES', 'DOCENTES', 'ADMINISTRATIVOS', 'CONTRATISTAS', 'Total', 'Masculino', 'Femenino', 'Total', 'Masculino', 'Femenino']);
    expect(v).toHaveSize(9 + 3 + 1);
    expect(v[9].slice(0, 3)).toEqual(['1', 'Ajedrez, Baloncesto', 'Instructor Ficticio Uno']);
    expect(v[v.length - 1].slice(0, 4)).toEqual(['', 'TOTAL', '', '6']);
  });

  describe('presentación', () => {
    const filas = filasDeExcel(contenido());
    const total = columnasDeLaTabla(contenido());

    it('la tabla tiene 17 columnas (13 + 4 vínculos) y todas las filas de datos las llenan', () => {
      expect(total).toBe(17);
      filas.slice(9).forEach(f => expect(f).toHaveSize(17));
    });

    it('el bloque de títulos va combinado y centrado sobre todo el ancho: 14 pt, 12 pt, 12 pt y el resto en 10 pt gris', () => {
      expect(filas.slice(0, 6).map(f => [f[0]?.columnSpan, f[0]?.align])).toEqual(Array(6).fill([17, 'center']));
      expect(filas.slice(0, 6).map(f => f[0]?.fontSize)).toEqual([14, 12, 12, 10, 10, 10]);
      expect(filas.slice(0, 3).every(f => f[0]?.fontWeight === 'bold')).toBeTrue();
      expect(filas[3][0]?.textColor).toBe('#454444');
      expect(filas.slice(0, 6).every(f => f.length === 17 && celdasVacias(f) === 16)).toBeTrue();
    });

    it('fila de grupos combinada y centrada: INSCRITOS (3), INSCRITOS POR VÍNCULO (4), ASISTENTES (3) y ATENCIONES (3), con fondo #5056AC', () => {
      const grupos = filas[7].filter(c => c && c.columnSpan);
      expect(grupos.map(g => [g!.value, g!.columnSpan])).toEqual([['INSCRITOS', 3], ['INSCRITOS POR VÍNCULO', 4], ['ASISTENTES', 3], ['ATENCIONES', 3]]);
      expect(grupos.every(g => g!.align === 'center' && g!.backgroundColor === '#5056AC' && g!.textColor === '#FFFFFF')).toBeTrue();
      expect(filas[7].slice(0, 4).every(c => c?.rowSpan === 2)).toBeTrue();      // #, DEPORTE, INSTRUCTOR y CURSOS ocupan las dos filas
    });

    it('con funcionarios agrupados el recuadro cubre las dos columnas de vínculo', () => {
      const c = contenido({ vinculos: ['ESTUDIANTES', 'FUNCIONARIOS'] });
      const f = filasDeExcel(c);
      expect(f[7].find(x => x?.value === 'INSCRITOS POR VÍNCULO')!.columnSpan).toBe(2);
      expect(columnasDeLaTabla(c)).toBe(15);
    });

    it('fila de columnas: fondo #000066, letra blanca, negrita, centrada en horizontal y vertical, con ajuste de texto', () => {
      const cab = [...filas[7], ...filas[8]].filter(c => c && !c.columnSpan);
      expect(cab.every(c => c!.backgroundColor === '#000066' && c!.textColor === '#FFFFFF' && c!.fontWeight === 'bold'
        && c!.align === 'center' && c!.alignVertical === 'center' && c!.wrap === true)).toBeTrue();
    });

    it('datos con borde fino: DEPORTE(S) e INSTRUCTOR a la izquierda; # y números centrados', () => {
      const fila = filas[9];
      expect(fila.map(c => c?.align).slice(0, 5)).toEqual(['center', 'left', 'left', 'center', 'center']);
      expect(fila.every(c => c?.borderStyle === 'thin' && c.borderColor === '#D9D9D9')).toBeTrue();
      expect(filas[10][0]?.backgroundColor).toBe('#F6F6F6');                      // filas alternas
    });

    it('fila TOTAL: fondo #000066, letra blanca, negrita y números centrados', () => {
      const t = filas[filas.length - 1];
      expect(t.every(c => c?.backgroundColor === '#000066' && c.textColor === '#FFFFFF' && c.fontWeight === 'bold')).toBeTrue();
      expect(t.slice(3).every(c => c?.align === undefined || c.align === 'center')).toBeTrue();
    });

    it('los anchos alcanzan para cada encabezado (incluidos ADMINISTRATIVOS y CONTRATISTAS) y para nombres de instructor', () => {
      const c = contenido();
      const anchos = anchosDeColumna(c);
      expect(anchos).toHaveSize(17);
      expect(anchos[0]).toBeGreaterThanOrEqual(5);
      expect(anchos[1]).toBeGreaterThanOrEqual(30);                          // "Ajedrez, Baloncesto"
      expect(anchos[2]).toBeGreaterThanOrEqual(34);
      c.vinculos.forEach((v, i) => expect(anchos[7 + i]).toBeGreaterThanOrEqual(v.length + 2));
      ['Total', 'Masculino', 'Femenino'].forEach(s => expect(Math.min(...anchos.slice(4, 7), ...anchos.slice(11))).toBeGreaterThanOrEqual(s.length + 2));
    });

    it('en el archivo: celdas combinadas, anchos de columna, cuadrícula oculta, hoja horizontal y las dos primeras columnas inmovilizadas', async () => {
      const { hoja } = await abrir(contenido());
      expect(hoja.match(/<mergeCell /g)!.length).toBeGreaterThanOrEqual(6 + 4 + 4);
      expect(hoja).toMatch(/<cols>/);
      expect(hoja).toMatch(/showGridLines="(0|false)"/);
      expect(hoja).toMatch(/<pane [^>]*xSplit="2"/);
    });

    it('los valores no cambian respecto del contenido: mismas filas y mismas cifras, en el mismo orden', () => {
      const c = contenido();
      const datos = filas.slice(9).map(f => f.map(x => x!.value));
      expect(datos).toEqual([...c.filas, c.total]);
    });
  });

  it('nunca usa H, M, MAS ni FEM como etiqueta', () => {
    const etiquetas = valores(filasDeExcel(contenido())).slice(7, 9).flat();
    for (const prohibida of ['H', 'M', 'MAS', 'FEM', 'Hombres', 'Mujeres']) expect(etiquetas).not.toContain(prohibida);
  });

  it('las cifras son números y los textos, cadenas', () => {
    const fila = filasDeExcel(contenido())[9];
    expect(fila.slice(1, 3).every(c => c?.type === String)).toBeTrue();             // deporte e instructor
    expect([fila[0], ...fila.slice(3)].every(c => c?.type === Number)).toBeTrue();   // # y todas las cifras
  });

  it('genera un .xlsx real, con la hoja "Informe" y celdas combinadas en los títulos', async () => {
    const { hoja, cadenas, libro } = await abrir(contenido());
    expect(libro).toContain('name="Informe"');
    expect(hoja).toContain('<mergeCell');
    const texto = hoja + cadenas;
    for (const esperado of ['Informe mensual de participación', 'INSTRUCTOR', 'CURSOS OFERTADOS', 'Instructor Ficticio Uno', 'Ajedrez, Baloncesto', 'TOTAL', 'Femenino']) {
      expect(texto).toContain(esperado);
    }
  });

  it('protege contra la inyección de fórmulas: nombres que empiezan por = + - @ se guardan como texto', async () => {
    const peligrosas = ['=SUMA(1+1)', '+cmd|calc', '-2+3', '@SUM(A1)'];
    const c = contenido();
    c.filas = peligrosas.map((n, i) => [i + 1, '=1+1', n, ...c.filas[0].slice(3)]);
    const { hoja, cadenas } = await abrir(c);
    expect(hoja).not.toMatch(/<f[ >]/);
    peligrosas.forEach(n => expect((hoja + cadenas).replace(/&quot;/g, '"')).toContain(n.replace(/&/g, '&amp;')));
    expect((hoja.match(/<c [^>]*t="(str|e|b)"/g) ?? [])).toHaveSize(0);
  });
});
