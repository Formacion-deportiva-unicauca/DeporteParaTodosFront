import { leerZip } from '../testing/zip';
import { LISTADO_FICTICIO, PERSONAS_FICTICIAS } from '../testing/listado-inscritos.fixture';
import { ContenidoListado, contenidoListado } from './listado-inscritos.util';
import { filasDeExcel, generarExcel } from './listado-inscritos-excel';

const contenido = (extra: Partial<ContenidoListado> = {}): ContenidoListado => ({
  ...contenidoListado(LISTADO_FICTICIO, PERSONAS_FICTICIAS, { mes: '2026-11', grupo: null, busqueda: '', generado: '30/11/2026, 10:33 p. m.' }), ...extra,
});

/** Abre el .xlsx generado y devuelve el XML de la hoja y el de las cadenas compartidas (si las hay). */
async function abrir(c: ContenidoListado): Promise<{ hoja: string; cadenas: string; archivos: string[] }> {
  const zip = await leerZip(await (await generarExcel(c)).arrayBuffer());
  const archivos = Object.keys(zip);
  const hoja = zip[archivos.find(n => /worksheets\/sheet1\.xml$/.test(n)) as string];
  const nombreCadenas = archivos.find(n => /sharedStrings\.xml$/.test(n));
  return { hoja, cadenas: nombreCadenas ? zip[nombreCadenas] : '', archivos };
}

describe('Excel del listado de inscritos', () => {
  const valores = (filas: ReturnType<typeof filasDeExcel>): string[][] => filas.map(f => f.map(c => String(c?.value ?? '')));

  it('empieza con curso, grupo, mes, fecha de generación y el aviso de datos personales; luego la tabla de 5 columnas', () => {
    const v = valores(filasDeExcel(contenido()));
    expect(v[0]).toEqual(['Listado de inscritos']);
    expect(v).toContain(['Curso', 'Baloncesto masculino']);
    expect(v).toContain(['Grupo', 'Todos los grupos']);
    expect(v).toContain(['Mes', 'Noviembre de 2026']);
    expect(v).toContain(['Generado', '30/11/2026, 10:33 p. m.']);
    expect(v).toContain(['Aviso', 'Contiene datos personales. Úselo solo para la gestión del programa.']);
    const cabecera = v.findIndex(f => f[0] === 'Nombre completo');
    expect(v[cabecera]).toEqual(['Nombre completo', 'Vínculo', 'Programa', 'Grupo', 'Atenciones']);
    expect(v.slice(cabecera + 1)).toHaveSize(6);
    expect(v[cabecera + 1]).toEqual(['Administrativo Ficticio 06', 'Administrativo', 'Sin programa', 'Grupo 2', '2']);
  });

  it('con búsqueda activa agrega "Filtrado por"; sin ella, no', () => {
    expect(valores(filasDeExcel(contenido({ busqueda: 'docente' })))).toContain(['Filtrado por', '«docente»']);
    expect(valores(filasDeExcel(contenido())).some(f => f[0] === 'Filtrado por')).toBeFalse();
  });

  it('las atenciones son números y todo lo demás texto (tipo cadena)', () => {
    const filas = filasDeExcel(contenido());
    const ultima = filas[filas.length - 1];
    expect(ultima[4]).toEqual({ value: 2, type: Number });
    expect(ultima.slice(0, 4).every(c => c?.type === String)).toBeTrue();
  });

  it('genera un .xlsx real que se puede abrir y trae los textos del listado', async () => {
    const { hoja, cadenas, archivos } = await abrir(contenido());
    expect(archivos.some(n => n.endsWith('workbook.xml'))).toBeTrue();
    const texto = hoja + cadenas;
    for (const esperado of ['Listado de inscritos', 'Baloncesto masculino', 'Estudiante Ficticio 01', 'Contiene datos personales', 'Nombre completo']) {
      expect(texto).toContain(esperado);
    }
  });

  describe('inyección de fórmulas', () => {
    const peligrosas = ['=SUMA(1+1)', '+cmd|calc', '-2+3', '@SUM(A1)', '=HYPERLINK("http://x")'];

    it('un nombre que empieza por = + - @ se guarda como texto, nunca como fórmula', async () => {
      const filas = peligrosas.map(n => [n, 'Estudiante', '=1+1', '@x', '1']);
      const { hoja, cadenas } = await abrir(contenido({ filas }));
      expect(hoja).not.toMatch(/<f[ >]/);                              // ninguna celda de fórmula
      peligrosas.forEach(n => expect((hoja + cadenas).replace(/&quot;/g, '"')).toContain(n.replace(/&/g, '&amp;')));
      // las celdas con ese texto son de tipo cadena (compartida o en línea), no numéricas ni de fórmula
      const celdasPeligrosas = hoja.match(/<c [^>]*t="(?!s"|inlineStr")[^>]*>/g) ?? [];
      expect(celdasPeligrosas.filter(c => /t="(str|e|b)"/.test(c))).toHaveSize(0);
    });

    it('tampoco en los datos de cabecera (curso, grupo)', async () => {
      const { hoja } = await abrir(contenido({ curso: '=1+1', grupo: '@grupo' }));
      expect(hoja).not.toMatch(/<f[ >]/);
    });
  });
});
