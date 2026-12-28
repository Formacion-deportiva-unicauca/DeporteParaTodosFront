import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { LISTADO_FICTICIO, PERSONAS_FICTICIAS } from '../testing/listado-inscritos.fixture';
import { ContenidoListado, contenidoListado } from './listado-inscritos.util';
import { construirPdfListado } from './listado-inscritos-pdf';
import { CONFIG_INSTITUCIONAL } from './reporte-institucional.config';

const contenido = (extra: Partial<ContenidoListado> = {}): ContenidoListado => ({
  ...contenidoListado(LISTADO_FICTICIO, PERSONAS_FICTICIAS, { mes: '2026-11', grupo: null, busqueda: '', generado: '30/11/2026, 10:33 p. m.' }), ...extra,
});
const crear = (c = contenido()): jsPDF => construirPdfListado(jsPDF, autoTable, c, CONFIG_INSTITUCIONAL);
const pagina = (doc: jsPDF, n: number): string => (doc.internal as unknown as { pages: string[][] }).pages[n].join('\n');
const todas = (doc: jsPDF): string => Array.from({ length: doc.getNumberOfPages() }, (_, i) => pagina(doc, i + 1)).join('\n');

describe('PDF del listado de inscritos', () => {
  it('carta horizontal con el cabezote institucional del informe mensual', () => {
    const doc = crear();
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(279.4, 0);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(215.9, 0);
    const p = pagina(doc, 1);
    for (const texto of ['Universidad del Cauca', 'Gestión de Cultura y Bienestar', '[PA-GU-7-FOR-__]', '[dd-mm-aaaa]', 'Listado de inscritos', '1 de 1', '[Escudo']) {
      expect(p).toContain(texto);
    }
  });

  it('título, curso, deporte, categoría, público, grupo, mes, fecha de generación y resumen', () => {
    const p = pagina(crear(), 1);
    for (const texto of ['Baloncesto masculino', 'Baloncesto', 'Recreativo', 'Toda la comunidad', 'Todos los grupos', 'Noviembre de 2026',
      '30/11/2026, 10:33 p. m.', '6 inscritos · 16 atenciones · Hombres 3 · Mujeres 3'.replace('·', '\u00b7').replace('·', '\u00b7')]) {
      expect(p).toContain(texto.replace(/·/g, '\u00b7'));
    }
    expect(p).not.toContain('Filtrado por');
  });

  it('tabla con las cinco columnas y todas las personas, con "Sin programa"', () => {
    const p = pagina(crear(), 1);
    for (const texto of ['Nombre completo', 'V\u00ednculo', 'Programa', 'Grupo', 'Atenciones', 'Estudiante Ficticio 01', 'Administrativo Ficticio 06', 'Sin programa']) {
      expect(p).toContain(texto);
    }
  });

  it('con búsqueda activa dice "Filtrado por: «texto»"', () => {
    const doc = crear(contenido({ busqueda: 'docente' }));
    expect(pagina(doc, 1)).toContain('Filtrado por');
    expect(pagina(doc, 1)).toContain('\u00abdocente\u00bb');
  });

  it('el pie de CADA página lleva el aviso de datos personales y "Página n de N"', () => {
    const muchas = Array.from({ length: 60 }, (_, i) => [`Persona Ficticia ${i}`, 'Estudiante', 'Programa Ficticio A', 'Grupo 1', '1']);
    const doc = crear(contenido({ filas: muchas }));
    const total = doc.getNumberOfPages();
    expect(total).toBeGreaterThan(1);
    for (let n = 1; n <= total; n++) {
      expect(pagina(doc, n)).toContain('Contiene datos personales. Úselo solo para la gestión del programa.'.replace('Ú', '\u00da'));
      expect(pagina(doc, n)).toContain(`P\u00e1gina ${n} de ${total}`);
      expect(pagina(doc, n)).toContain('Nombre completo');             // el encabezado de la tabla se repite
    }
  });

  it('no escribe correos ni identificaciones: solo lo que recibe', () => {
    expect(todas(crear())).not.toContain('@');
  });
});
