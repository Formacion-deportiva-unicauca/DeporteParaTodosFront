import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FiltrosReporte, FilaReporteDTO, ReporteMensualDTO } from '../Models/DTOs/reporte-mensual-dto';
import {
  ALTO_LOGO_MM, ANCHO_MAX_LOGO_MM, CONFIG_INSTITUCIONAL, ConfiguracionInstitucional, ImagenInstitucional,
} from './reporte-institucional.config';
import { COLOR_GENERO, COLOR_VINCULO } from './reporte-mensual-colores';
import { contenidoExportable } from './reporte-mensual-exportar.util';
import { construirPdf, textoSeguro } from './reporte-mensual-pdf';
import { filtrosVacios } from './reporte-mensual.util';

const fila = (curso: string): FilaReporteDTO => ({
  modalidad: 'Recreativo', curso, disciplina: null, publico: 'MIXTO', inscritosHombres: 3, inscritosMujeres: 2, inscritosTotal: 5,
  atencionesHombres: 4, atencionesMujeres: 1, atencionesTotal: 5,
});

const reporte = (cursos: string[], extra: Partial<ReporteMensualDTO> = {}): ReporteMensualDTO => ({
  anio: 2026, mes: 11, filtros: null, filas: cursos.map(fila),
  totales: { inscritosHombres: 23, inscritosMujeres: 11, inscritosTotal: 34, atencionesHombres: 33, atencionesMujeres: 14, atencionesTotal: 47,
    personasDistintasInscritas: 16, personasDistintasAtendidas: 15 },
  porVinculo: ['Estudiante', 'Docente', 'Administrativo', 'Contratista'].map((vinculo, i) => ({ vinculo, inscritos: i + 1, atenciones: 24 - i * 7 })),
  calidad: { clasesSinConfirmar: 0, atencionesSinInscripcion: 0 },
  detallePorDeporte: [], totalGeneral: null,
  ...extra,
});

const NOMBRES = ['Acondicionamiento físico nivel básico', 'Ajedrez funcionarios', 'Natación', 'Fútbol recreativo estudiantes masculino'];

const crear = (r = reporte(NOMBRES), filtros: Partial<FiltrosReporte> = {}, config: ConfiguracionInstitucional = CONFIG_INSTITUCIONAL): jsPDF =>
  construirPdf(jsPDF, autoTable, contenidoExportable(r, { ...filtrosVacios('2026-11'), ...filtros },
    { generado: '30/11/2026, 10:33 p. m.', usuario: 'Íñigo Muñoz', medida: 'atenciones' }), config);

/** Operadores de texto de una página (las fuentes base guardan tildes y ñ en WinAnsi, un byte por carácter). */
const pagina = (doc: jsPDF, n: number): string => (doc.internal as unknown as { pages: string[][] }).pages[n].join('\n');
const todas = (doc: jsPDF): string => Array.from({ length: doc.getNumberOfPages() }, (_, i) => pagina(doc, i + 1)).join('\n');

describe('PDF institucional del reporte mensual', () => {
  it('es carta horizontal y, con pocos cursos, ocupa dos páginas: resumen y detalle', () => {
    const doc = crear();
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(279.4, 0);
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(215.9, 0);
    expect(doc.getNumberOfPages()).toBe(2);
    expect(pagina(doc, 1)).toContain('Informe mensual de participación');
    expect(pagina(doc, 1)).toContain('Atenciones por curso y género');
    expect(pagina(doc, 1)).toContain('Atenciones por vínculo');
    expect(pagina(doc, 2)).toContain('Detalle por curso');
  });

  it('cada página lleva cabezote (proceso, código, versión, número) y pie institucional', () => {
    const doc = crear();
    for (const n of [1, 2]) {
      const p = pagina(doc, n);
      expect(p).toContain('Universidad del Cauca');
      expect(p).toContain('Gestión de Cultura y Bienestar');
      expect(p).toContain('[PA-GU-7-FOR-__]');
      expect(p).toContain('[dd-mm-aaaa]');
      expect(p).toContain(`${n} de 2`);
      expect(p).toContain('Acreditada en ALTA CALIDAD');
      expect(p).toContain('[Logos Icontec]');
      expect(p).toContain('[Escudo');
    }
  });

  it('dice periodo, fecha de generación, usuario y filtros en lenguaje claro, con tildes y ñ', () => {
    const sin = pagina(crear(), 1);
    expect(sin).toContain('noviembre de 2026');
    expect(sin).toContain('30/11/2026, 10:33 p. m.');
    expect(sin).toContain('Íñigo Muñoz');
    expect(sin).toContain('ninguno \\(todos los cursos\\)');
    const con = pagina(crear(reporte(NOMBRES), { genero: 'F', facultad: 'Ingeniería' }), 1);
    expect(con).toContain('Género: Mujeres; Facultad: Ingeniería');
  });

  it('la última página trae totales, calidad, definiciones (qué se excluye) y las tres firmas', () => {
    const p = pagina(crear(), 2);
    for (const texto of ['Total', 'Calidad de los datos', 'Definiciones', 'Se excluyen', 'Representativa', 'Elaboración', 'Revisión', 'Aprobación',
      '[Nombre y cargo]']) {
      expect(p).withContext(texto).toContain(texto);
    }
  });

  it('la marca "PROPUESTA DE FORMATO" se apaga con la configuración', () => {
    expect(todas(crear())).toContain('PROPUESTA DE FORMATO');
    const sin = crear(reporte(NOMBRES), {}, { ...CONFIG_INSTITUCIONAL, marcaPropuesta: { visible: false, texto: 'PROPUESTA DE FORMATO' } });
    expect(todas(sin)).not.toContain('PROPUESTA DE FORMATO');
  });

  it('el código, la versión y las firmas salen de la configuración', () => {
    const doc = crear(reporte(NOMBRES), {}, { ...CONFIG_INSTITUCIONAL, codigo: 'COD-OFICIAL', version: '2',
      firmas: [{ rotulo: 'Elaboración', nombre: 'Ana Ruiz, Coordinadora' }] });
    expect(todas(doc)).toContain('COD-OFICIAL');
    expect(todas(doc)).toContain('Ana Ruiz, Coordinadora');
    expect(todas(doc)).not.toContain('[PA-GU-7-FOR-__]');
  });

  it('con muchos cursos agrega páginas sin perder ninguno, repite el encabezado de la tabla y deja el bloque de firmas junto', () => {
    const cursos = Array.from({ length: 45 }, (_, i) => `Curso número ${String(i + 1).padStart(2, '0')}`);
    const doc = crear(reporte(cursos));
    const total = doc.getNumberOfPages();
    expect(total).toBeGreaterThan(3);
    const texto = todas(doc);
    for (const curso of cursos) {
      expect(texto.split(`(${curso})`).length - 1).withContext(`${curso}: en la gráfica y en la tabla`).toBe(2);
    }
    expect(texto).toContain('\\(continuación\\)');
    const conTabla = Array.from({ length: total }, (_, i) => pagina(doc, i + 1)).filter(p => p.includes('(Atenciones total)') || p.includes('(Atenciones)'));
    expect(conTabla.length).toBeGreaterThan(1);
    const conFirmas = Array.from({ length: total }, (_, i) => i + 1).filter(n => pagina(doc, n).includes('(Elaboración)'));
    expect(conFirmas).toEqual([total]);
    expect(pagina(doc, total)).toContain('Definiciones');
    expect(pagina(doc, total)).toContain(`${total} de ${total}`);
  });

  it('sin atenciones en la medida elegida no falla (dona vacía)', () => {
    const r = reporte(NOMBRES, { totales: { ...reporte(NOMBRES).totales!, atencionesHombres: 0, atencionesMujeres: 0, atencionesTotal: 0 } });
    expect(() => crear(r)).not.toThrow();
  });

  it('cada vínculo tiene su color y Docente (verde) no comparte el de Hombres ni el de Mujeres', () => {
    expect(COLOR_GENERO).toEqual({ Hombres: '#000066', Mujeres: '#DB141C' });
    expect(COLOR_VINCULO['Docente']).toBe('#249300');
    expect(Object.values(COLOR_GENERO)).not.toContain(COLOR_VINCULO['Docente']);
    // El operador de relleno tal como jsPDF lo escribe para ese color debe estar en la página de las gráficas.
    const muestra = new jsPDF();
    muestra.setFillColor('#249300');
    const operador = pagina(muestra, 1).split('\n').pop()!;
    expect(operador).toMatch(/rg$/);
    expect(pagina(crear(), 1)).toContain(operador);
    const sinDocente = reporte(NOMBRES, { porVinculo: [{ vinculo: 'Estudiante', inscritos: 1, atenciones: 1 }] });
    expect(pagina(crear(sinDocente), 1)).not.toContain(operador);
  });

  describe('logo del cabezote', () => {
    /** Rectángulo gris de prueba (no es el logo de la Universidad). */
    const gris = (ancho: number, alto: number): ImagenInstitucional => {
      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      const trazo = lienzo.getContext('2d')!;
      trazo.fillStyle = '#9a9a9a';
      trazo.fillRect(0, 0, ancho, alto);
      return { dataUrl: lienzo.toDataURL('image/png'), proporcion: ancho / alto };
    };
    const conLogo = (logo: ImagenInstitucional | null, r = reporte(NOMBRES)): jsPDF => construirPdf(jsPDF, autoTable,
      contenidoExportable(r, filtrosVacios('2026-11'), { generado: '30/11/2026, 10:33 p. m.', usuario: 'Íñigo Muñoz', medida: 'atenciones' }),
      CONFIG_INSTITUCIONAL, logo);
    const PT = 72 / 25.4;
    /** Medidas en mm de las imágenes dibujadas en una página (matriz "ancho 0 0 alto x y cm"). */
    const imagenes = (doc: jsPDF, n: number): { ancho: number; alto: number; arriba: number }[] =>
      [...pagina(doc, n).matchAll(/([\d.]+) 0 0 ([\d.]+) [\d.]+ ([\d.]+) cm/g)].map(m => ({
        ancho: Number(m[1]) / PT, alto: Number(m[2]) / PT, arriba: 215.9 - (Number(m[3]) + Number(m[2])) / PT,
      }));

    it('con imagen: va en cada página, a 20 mm de alto, sin deformarse, y siguen siendo 2 páginas', () => {
      const doc = conLogo(gris(400, 100));
      expect(doc.getNumberOfPages()).toBe(2);
      expect(todas(doc)).not.toContain('[Escudo vectorial]');
      for (const n of [1, 2]) {
        const [img, ...otras] = imagenes(doc, n);
        expect(otras.length).toBe(0);
        expect(img.alto).toBeCloseTo(ALTO_LOGO_MM, 1);
        expect(img.ancho).toBeCloseTo(ANCHO_MAX_LOGO_MM, 1);
        expect(img.arriba).toBeGreaterThan(10);
        expect(img.arriba + img.alto).toBeLessThan(10 + ALTO_LOGO_MM + 3);
      }
      // La imagen se guarda una sola vez en el archivo, no una por página.
      expect(doc.output().split('/Subtype /Image').length - 1).toBeLessThanOrEqual(2);
    });

    it('respeta la proporción de un logo cuadrado y de uno más apaisado que el máximo', () => {
      const [cuadrado] = imagenes(conLogo(gris(100, 100)), 1);
      expect(cuadrado.alto).toBeCloseTo(ALTO_LOGO_MM, 1);
      expect(cuadrado.ancho).toBeCloseTo(ALTO_LOGO_MM, 1);
      const [apaisado] = imagenes(conLogo(gris(800, 100)), 1);
      expect(apaisado.ancho).toBeCloseTo(ANCHO_MAX_LOGO_MM, 1);
      expect(apaisado.alto).toBeCloseTo(ANCHO_MAX_LOGO_MM / 8, 1);
    });

    it('el nombre del documento se parte en el guion, sin dejar una palabra suelta', () => {
      expect(pagina(conLogo(null), 1)).toContain('(Deporte para Todos)');
    });

    it('sin imagen: espacio reservado en cada página y 2 páginas', () => {
      const doc = conLogo(null);
      expect(doc.getNumberOfPages()).toBe(2);
      for (const n of [1, 2]) {
        expect(pagina(doc, n)).toContain('[Escudo vectorial]');
        expect(imagenes(doc, n).length).toBe(0);
      }
    });

    it('con imagen inválida: no falla, deja el espacio reservado y 2 páginas', () => {
      const invalidas: ImagenInstitucional[] = [
        { dataUrl: 'data:image/png;base64,bm8gc295IHVuIHBuZw==', proporcion: 4 },
        { ...gris(400, 100), proporcion: 0 },
        { ...gris(400, 100), proporcion: Number.NaN },
      ];
      for (const invalida of invalidas) {
        const doc = conLogo(invalida);
        expect(doc.getNumberOfPages()).toBe(2);
        expect(pagina(doc, 1)).toContain('[Escudo vectorial]');
        expect(pagina(doc, 2)).toContain('[Escudo vectorial]');
        expect(imagenes(doc, 1).length).toBe(0);
      }
    });

    it('con páginas de continuación el contenido empieza siempre debajo del cabezote', () => {
      const doc = conLogo(gris(400, 100), reporte(Array.from({ length: 45 }, (_, i) => `Curso número ${i + 1}`)));
      const total = doc.getNumberOfPages();
      const finCabezote = 10 + ALTO_LOGO_MM + 3;
      for (let n = 1; n <= total; n++) {
        expect(imagenes(doc, n).length).withContext(`página ${n}`).toBe(1);
        // Rectángulos del cuerpo ("x y ancho alto re", con y desde abajo): salvo el marco del cabezote (y = 10), todos empiezan
        // debajo de la marca (cabezote + 2 mm + 5,6 mm).
        const bordes = [...pagina(doc, n).matchAll(/[\d.]+ ([\d.]+) [\d.]+ -?[\d.]+ re/g)].map(m => 215.9 - Number(m[1]) / PT);
        const cuerpo = bordes.filter(y => Math.abs(y - 10) > 0.1);
        expect(cuerpo.length).withContext(`página ${n}`).toBeGreaterThan(0);
        expect(Math.min(...cuerpo)).withContext(`página ${n}`).toBeGreaterThan(finCabezote + 7.6);
      }
    });
  });

  it('textoSeguro conserva tildes, ñ y comillas, normaliza espacios especiales y sustituye lo que la fuente no tiene', () => {
    expect(textoSeguro('Año «Fútbol» – 10:33 p. m.')).toBe('Año «Fútbol» – 10:33 p. m.');
    expect(textoSeguro('Equipo ⚽ A')).toBe('Equipo ? A');
  });
});
