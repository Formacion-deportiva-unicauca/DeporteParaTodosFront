import { leerZip } from '../testing/zip';
import { RESUMEN_FICTICIO } from '../testing/resumen-instructor.fixture';
import { filtrosVacios } from './reporte-mensual.util';
import { ContenidoResumenExcel, contenidoResumenExcel } from './resumen-instructor.util';
import { filasDeExcel, generarExcelResumen } from './resumen-instructor-excel';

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

  it('encabezado, dos filas de títulos (INSCRITOS / ASISTENTES / ATENCIONES con Total, Masculino, Femenino), filas y TOTAL', () => {
    const v = valores(filasDeExcel(contenido()));
    expect(v[0]).toEqual(['Universidad del Cauca']);
    expect(v[3]).toEqual(['Noviembre de 2026']);
    const cab1 = v[7];
    expect(cab1.filter(x => x).slice(0, 5)).toEqual(['#', 'DEPORTE', 'INSTRUCTOR', 'CURSOS OFERTADOS', 'INSCRITOS']);
    expect(cab1.filter(x => x)).toEqual(['#', 'DEPORTE', 'INSTRUCTOR', 'CURSOS OFERTADOS', 'INSCRITOS', 'ESTUDIANTES', 'DOCENTES', 'ADMINISTRATIVOS', 'CONTRATISTAS', 'ASISTENTES', 'ATENCIONES']);
    expect(v[8].filter(x => x)).toEqual(['Total', 'Masculino', 'Femenino', 'Total', 'Masculino', 'Femenino', 'Total', 'Masculino', 'Femenino']);
    expect(v).toHaveSize(9 + 3 + 1);
    expect(v[9].slice(0, 3)).toEqual(['1', 'Atletismo', 'Instructor Ficticio 03']);
    expect(v[v.length - 1].slice(0, 4)).toEqual(['', 'TOTAL', '', '4']);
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
    for (const esperado of ['Informe mensual de participación', 'INSTRUCTOR', 'CURSOS OFERTADOS', 'Instructor Ficticio 01', 'TOTAL', 'Femenino']) {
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
