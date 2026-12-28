import type { jsPDF } from 'jspdf';
import type autoTableTipo from 'jspdf-autotable';
import { ALTO_LOGO_MM, ANCHO_MAX_LOGO_MM, ConfiguracionInstitucional, ImagenInstitucional } from './reporte-institucional.config';
import { AZUL_INSTITUCIONAL, ROJO_INSTITUCIONAL } from './reporte-mensual-colores';
import { PAGINA, textoSeguro } from './reporte-mensual-pdf';
import { ContenidoListado } from './listado-inscritos.util';

/**
 * PDF del listado de inscritos: carta horizontal con el mismo cabezote institucional, tipografía y colores del informe mensual.
 * En el pie de CADA página va el aviso de datos personales y la numeración. Es puro: recibe jsPDF y autoTable ya cargados.
 */
const ANCHO_UTIL = PAGINA.ancho - 2 * PAGINA.margen;
const AIRE_LOGO = { x: 1, y: 1.5 };
const CABEZOTE = { arriba: PAGINA.margen, alto: ALTO_LOGO_MM + 2 * AIRE_LOGO.y, logo: ANCHO_MAX_LOGO_MM + 2 * AIRE_LOGO.x, control: 66 };
const INICIO = CABEZOTE.arriba + CABEZOTE.alto + 10;
const LIMITE = 200;
const GRIS = '#5b5b6b';
const BORDE = '#d6d6e0';
const TEXTO = '#1a1a22';
const pendiente = (valor: string): boolean => valor.startsWith('[');

export function construirPdfListado(
  Pdf: typeof jsPDF, autoTable: typeof autoTableTipo, c: ContenidoListado, config: ConfiguracionInstitucional,
  logo: ImagenInstitucional | null = null,
): jsPDF {
  const doc = new Pdf({ orientation: 'landscape', unit: 'mm', format: 'letter' });
  doc.setProperties({ title: textoSeguro(`${c.titulo} – ${c.curso} – ${c.mes}`), author: textoSeguro(config.institucion) });

  const letra = (tam: number, negrita = false, color = TEXTO): void => {
    doc.setFont('helvetica', negrita ? 'bold' : 'normal');
    doc.setFontSize(tam);
    doc.setTextColor(color);
  };
  const escribir = (t: string | string[], x: number, y: number, opciones?: { align?: 'left' | 'center' | 'right' }): void => {
    doc.text(Array.isArray(t) ? t.map(textoSeguro) : textoSeguro(t), x, y, opciones);
  };
  /** "Rótulo: valor" con el rótulo en negrita; devuelve el ancho ocupado. */
  const par = (rotulo: string, valor: string, x: number, y: number, colorValor = TEXTO): number => {
    letra(10, true);
    escribir(rotulo, x, y);
    const anchoRotulo = doc.getTextWidth(textoSeguro(`${rotulo} `));
    letra(10, false, colorValor);
    escribir(valor, x + anchoRotulo, y);
    return anchoRotulo + doc.getTextWidth(textoSeguro(valor));
  };

  // ── Datos del listado ──
  letra(17, true, AZUL_INSTITUCIONAL);
  escribir(c.titulo, PAGINA.margen, INICIO + 5);
  let y = INICIO + 12;
  const mitad = PAGINA.margen + ANCHO_UTIL / 2;
  par('Curso:', c.curso, PAGINA.margen, y, GRIS);
  par('Grupo:', c.grupo, mitad, y, GRIS);
  y += 5;
  par('Deporte:', c.deporte, PAGINA.margen, y, GRIS);
  par('Mes:', c.mes, mitad, y, GRIS);
  y += 5;
  par('Categoría:', c.categoria, PAGINA.margen, y, GRIS);
  par('Generado:', c.generado, mitad, y, GRIS);
  y += 5;
  par('Público:', c.publico, PAGINA.margen, y, GRIS);
  y += 6;
  par('Resumen:', c.resumen, PAGINA.margen, y);
  if (c.busqueda) {
    y += 5;
    par('Filtrado por:', `«${c.busqueda}»`, PAGINA.margen, y);
  }

  autoTable(doc, {
    startY: y + 5,
    margin: { top: INICIO, bottom: PAGINA.alto - LIMITE, left: PAGINA.margen, right: PAGINA.margen },
    head: [c.cabecera.map(textoSeguro)],
    body: c.filas.map(f => f.map(textoSeguro)),
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 1.8, textColor: TEXTO, lineColor: BORDE, lineWidth: { bottom: 0.3 }, valign: 'middle' },
    headStyles: { fillColor: AZUL_INSTITUCIONAL, textColor: '#ffffff', fontStyle: 'bold' },
    alternateRowStyles: { fillColor: '#f4f4f9' },
    columnStyles: { 0: { cellWidth: 70, fontStyle: 'bold' }, 1: { cellWidth: 32 }, 2: { cellWidth: 'auto' }, 3: { cellWidth: 42 }, 4: { cellWidth: 24, halign: 'right' } },
    didParseCell: data => { if (data.column.index === 4) data.cell.styles.halign = 'right'; },
  });

  // Cabezote y pie en todas las páginas, al final, cuando se sabe cuántas son.
  const total = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= total; pagina++) {
    doc.setPage(pagina);
    cabezote(pagina, total);
    pie(pagina, total);
  }
  return doc;

  function cabezote(pagina: number, paginas: number): void {
    const { arriba, alto, control } = CABEZOTE;
    const x1 = PAGINA.margen + CABEZOTE.logo;
    const x2 = PAGINA.margen + ANCHO_UTIL - control;
    doc.setDrawColor(TEXTO);
    doc.setLineWidth(0.35);
    doc.rect(PAGINA.margen, arriba, ANCHO_UTIL, alto, 'S');
    doc.line(x1, arriba, x1, arriba + alto);
    doc.line(x2, arriba, x2, arriba + alto);
    const fila = alto / 3;
    doc.line(x2, arriba + fila, x2 + control, arriba + fila);
    doc.line(x2, arriba + 2 * fila, x2 + control, arriba + 2 * fila);

    if (!(logo && dibujarLogo(logo))) {
      letra(8, false, GRIS);
      escribir('[Escudo vectorial]', PAGINA.margen + CABEZOTE.logo / 2, arriba + alto / 2 + 1, { align: 'center' });
    }
    letra(10);
    escribir(config.institucion, x1 + 3, arriba + alto / 2 - 4.4 + 1.2);
    par('Proceso:', config.proceso, x1 + 3, arriba + alto / 2 + 1.2, AZUL_INSTITUCIONAL);
    par('Documento:', `${c.titulo} – Deporte para Todos`, x1 + 3, arriba + alto / 2 + 5.6, AZUL_INSTITUCIONAL);

    const color = (valor: string): string => (pendiente(valor) ? ROJO_INSTITUCIONAL : TEXTO);
    const base = (n: number): number => arriba + n * fila + fila / 2 + 1.3;
    par('Código:', config.codigo, x2 + 2, base(0), color(config.codigo));
    const usado = par('Versión:', config.version, x2 + 2, base(1), color(config.version));
    par('· Fecha:', config.fechaAprobacion, x2 + 2 + usado + 1.5, base(1), color(config.fechaAprobacion));
    par('Página:', `${pagina} de ${paginas}`, x2 + 2, base(2));
  }

  function dibujarLogo(img: ImagenInstitucional): boolean {
    if (!(img.proporcion > 0 && Number.isFinite(img.proporcion))) return false;
    const ancho = Math.min(ANCHO_MAX_LOGO_MM, ALTO_LOGO_MM * img.proporcion);
    const alto = ancho / img.proporcion;
    try {
      doc.addImage(img.dataUrl, 'PNG', PAGINA.margen + AIRE_LOGO.x + (ANCHO_MAX_LOGO_MM - ancho) / 2, CABEZOTE.arriba + AIRE_LOGO.y + (ALTO_LOGO_MM - alto) / 2,
        ancho, alto, 'logo', 'FAST');
      return true;
    } catch {
      return false;
    }
  }

  function pie(pagina: number, paginas: number): void {
    const base = PAGINA.alto - 8;
    doc.setDrawColor(AZUL_INSTITUCIONAL);
    doc.setLineWidth(0.4);
    doc.line(PAGINA.margen, base - 5, PAGINA.margen + ANCHO_UTIL, base - 5);
    letra(8, true, ROJO_INSTITUCIONAL);
    escribir(c.aviso, PAGINA.margen, base - 1);
    letra(8, false, GRIS);
    escribir(config.pie.acreditacion, PAGINA.margen, base + 2.5);
    escribir(`Página ${pagina} de ${paginas}`, PAGINA.margen + ANCHO_UTIL, base, { align: 'right' });
  }
}
