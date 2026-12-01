import type { jsPDF } from 'jspdf';
import type autoTableTipo from 'jspdf-autotable';
import { ALTO_LOGO_MM, ANCHO_MAX_LOGO_MM, ConfiguracionInstitucional, ImagenInstitucional } from './reporte-institucional.config';
import { AZUL_INSTITUCIONAL, COLOR_GENERO, ROJO_INSTITUCIONAL, colorDeVinculo } from './reporte-mensual-colores';
import { ContenidoExportable } from './reporte-mensual-exportar.util';

/**
 * Dibuja el informe mensual en carta horizontal según la propuesta de formato institucional. Las gráficas son vectores de
 * jsPDF (sin capturas de pantalla). Tipografía: Helvetica, de las mismas medidas que Arial (jsPDF no trae Arial).
 */
export const PAGINA = { ancho: 279.4, alto: 215.9, margen: 10 };
const ANCHO_UTIL = PAGINA.ancho - 2 * PAGINA.margen;
/** Aire entre el logo y el borde de su celda. */
const AIRE_LOGO = { x: 1, y: 1.5 };
const CABEZOTE = { arriba: PAGINA.margen, alto: ALTO_LOGO_MM + 2 * AIRE_LOGO.y, logo: ANCHO_MAX_LOGO_MM + 2 * AIRE_LOGO.x, control: 66 };
const MARCA_Y = CABEZOTE.arriba + CABEZOTE.alto + 2;
/** Primer renglón libre bajo el cabezote y la marca, y último antes del pie. */
const INICIO = MARCA_Y + 9;
const LIMITE = 200;
const GRIS = '#5b5b6b';
const BORDE = '#d6d6e0';
const TEXTO = '#1a1a22';

/** Las fuentes base de jsPDF solo cubren WinAnsi: espacios especiales y símbolos ajenos se sustituyen para no imprimir basura. */
export function textoSeguro(texto: string): string {
  return texto
    .replace(/[\u00a0\u2007\u2009\u202f]/g, ' ')
    .replace(/\u2212/g, '-')
    .replace(/[^\x20-\x7e\u00a1-\u00ff\u2013\u2014\u2026\u2018\u2019\u201c\u201d\u2022]/g, '?');
}

const pendiente = (valor: string): boolean => valor.startsWith('[');

export function construirPdf(
  Pdf: typeof jsPDF, autoTable: typeof autoTableTipo, c: ContenidoExportable, config: ConfiguracionInstitucional,
  logo: ImagenInstitucional | null = null,
): jsPDF {
  const doc = new Pdf({ orientation: 'landscape', unit: 'mm', format: 'letter' });
  doc.setProperties({ title: textoSeguro(`${config.nombreDocumento} – ${c.periodo}`), author: textoSeguro(config.institucion) });

  const letra = (tam: number, negrita = false, color = TEXTO): void => {
    doc.setFont('helvetica', negrita ? 'bold' : 'normal');
    doc.setFontSize(tam);
    doc.setTextColor(color);
  };
  const escribir = (texto: string | string[], x: number, y: number, opciones?: { align?: 'left' | 'center' | 'right' }): void => {
    doc.text(Array.isArray(texto) ? texto.map(textoSeguro) : textoSeguro(texto), x, y, opciones);
  };
  const partir = (texto: string, ancho: number): string[] => doc.splitTextToSize(textoSeguro(texto), ancho) as string[];
  const caja = (x: number, y: number, ancho: number, alto: number): void => {
    doc.setDrawColor(BORDE);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, ancho, alto, 1, 1, 'S');
  };
  const relleno = (x: number, y: number, ancho: number, alto: number, color: string): void => {
    doc.setFillColor(color);
    doc.rect(x, y, ancho, alto, 'F');
  };
  /** Centra la imagen en el espacio dado respetando su proporción. Devuelve false (sin dibujar) si no se puede usar. */
  const imagen = (img: ImagenInstitucional, x: number, y: number, anchoMax: number, altoMax: number, alias: string): boolean => {
    if (!(img.proporcion > 0 && Number.isFinite(img.proporcion))) return false;
    const ancho = Math.min(anchoMax, altoMax * img.proporcion);
    const alto = ancho / img.proporcion;
    try {
      // El alias guarda la imagen una sola vez aunque se repita en cada página; 'FAST' la comprime.
      doc.addImage(img.dataUrl, 'PNG', x + (anchoMax - ancho) / 2, y + (altoMax - alto) / 2, ancho, alto, alias, 'FAST');
      return true;
    } catch {
      return false;
    }
  };
  /** "Rótulo: valor" con el rótulo en negrita; devuelve el ancho ocupado. */
  const par = (rotulo: string, valor: string, x: number, y: number, colorRotulo = TEXTO, colorValor = TEXTO): number => {
    letra(10, true, colorRotulo);
    escribir(rotulo, x, y);
    const anchoRotulo = doc.getTextWidth(textoSeguro(`${rotulo} `));
    letra(10, false, colorValor);
    escribir(valor, x + anchoRotulo, y);
    return anchoRotulo + doc.getTextWidth(textoSeguro(valor));
  };

  /** Párrafo cuyo primer renglón empieza con un rótulo en negrita (las líneas ya vienen partidas con el rótulo). */
  const parrafo = (rotulo: string, lineas: string[], px: number, py: number, color: string): void => {
    par(rotulo, lineas[0].slice(rotulo.length + 1), px, py, TEXTO, color);
    letra(10, false, color);
    if (lineas.length > 1) escribir(lineas.slice(1), px, py + 4.4);
  };

  // ── Página 1: título, datos de generación, indicadores y gráficas ──
  letra(17, true, AZUL_INSTITUCIONAL);
  escribir(config.titulo, PAGINA.margen, INICIO + 5);

  let x = PAGINA.margen;
  let y = INICIO + 11;
  const datos: [string, string][] = [
    ['Periodo:', c.periodo], ['Generado:', c.generado], ['Generado por:', c.generadoPor], ['Fuente:', config.fuente], ['Filtros aplicados:', c.filtros],
  ];
  datos.forEach(([rotulo, valor]) => {
    letra(10, true);
    const anchoRotulo = doc.getTextWidth(`${rotulo} `);
    letra(10);
    const ancho = anchoRotulo + doc.getTextWidth(textoSeguro(valor));
    if (x > PAGINA.margen && x + ancho > PAGINA.margen + ANCHO_UTIL) {
      x = PAGINA.margen;
      y += 5;
    }
    if (ancho <= ANCHO_UTIL) {
      par(rotulo, valor, x, y, TEXTO, GRIS);
      x += ancho + 8;
    } else {
      // Muchos filtros a la vez: el valor continúa en varias líneas.
      const lineas = partir(valor, ANCHO_UTIL - anchoRotulo);
      letra(10, true);
      escribir(rotulo, x, y);
      letra(10, false, GRIS);
      escribir(lineas, x + anchoRotulo, y);
      y += (lineas.length - 1) * 4.3;
      x = PAGINA.margen + ANCHO_UTIL;
    }
  });
  y += 4;

  // Indicadores
  const anchoCifra = (ANCHO_UTIL - 3 * 3) / 4;
  c.indicadores.forEach((ind, i) => {
    const cx = PAGINA.margen + i * (anchoCifra + 3);
    caja(cx, y, anchoCifra, 22);
    relleno(cx, y, 1.2, 22, COLOR_GENERO['Hombres']);
    letra(10, false, GRIS);
    escribir(ind.etiqueta, cx + 4, y + 5);
    letra(20, true, AZUL_INSTITUCIONAL);
    escribir(ind.valor, cx + 4, y + 13.5);
    letra(10, false, GRIS);
    escribir(partir(ind.detalle, anchoCifra - 6)[0], cx + 4, y + 19);
  });
  y += 26;

  const altoPaneles = LIMITE - y;
  const anchoCursos = 168;
  const anchoLado = ANCHO_UTIL - anchoCursos - 4;
  const ladoX = PAGINA.margen + anchoCursos + 4;

  // Barras por curso (hombres y mujeres), con tantas páginas de continuación como hagan falta
  const maximoCurso = Math.max(1, ...c.cursos.map(f => Math.max(f.hombres, f.mujeres)));
  const panelCursos = (desde: number, px: number, py: number, ancho: number, alto: number, continuacion: boolean): number => {
    caja(px, py, ancho, alto);
    letra(12, true, AZUL_INSTITUCIONAL);
    escribir(`${c.medida} por curso y género${continuacion ? ' (continuación)' : ''}`, px + 4, py + 6);
    let lx = px + 4;
    ['Hombres', 'Mujeres'].forEach(nombre => {
      relleno(lx, py + 9, 3, 3, COLOR_GENERO[nombre]);
      letra(10);
      escribir(nombre, lx + 4.5, py + 11.7);
      lx += 28;
    });
    const anchoEtiqueta = 58;
    const x0 = px + 4 + anchoEtiqueta + 2;
    const largo = ancho - anchoEtiqueta - 6 - 18;
    let fy = py + 15;
    let i = desde;
    for (; i < c.cursos.length; i++) {
      const fila = c.cursos[i];
      letra(10);
      const lineas = partir(fila.nombre, anchoEtiqueta);
      const altoFila = Math.max(8.6, lineas.length * 4.2) + 2.6;
      if (fy + altoFila > py + alto - 1 && i > desde) break;
      escribir(lineas, px + 4 + anchoEtiqueta, fy + 4.3 - (lineas.length - 1) * 2.1 + 1, { align: 'right' });
      ([['Hombres', fila.hombres], ['Mujeres', fila.mujeres]] as [string, number][]).forEach(([nombre, valor], j) => {
        const by = fy + j * 4.4;
        const w = valor > 0 ? Math.max(0.8, (valor / maximoCurso) * largo) : 0.3;
        relleno(x0, by, w, 3.8, COLOR_GENERO[nombre]);
        letra(10);
        escribir(valor.toLocaleString('es-CO'), x0 + w + 1.5, by + 3.3);
      });
      fy += altoFila;
    }
    return i;
  };
  let siguiente = panelCursos(0, PAGINA.margen, y, anchoCursos, altoPaneles, false);

  // Dona por género
  const altoDona = 56;
  caja(ladoX, y, anchoLado, altoDona);
  letra(12, true, AZUL_INSTITUCIONAL);
  escribir(`${c.medida} por género`, ladoX + 4, y + 6);
  const centroX = ladoX + 23;
  const centroY = y + 31;
  sector(doc, centroX, centroY, 19, 0, 1, BORDE, c.totalGenero > 0);
  let inicio = 0;
  c.genero.forEach(g => {
    const fraccion = c.totalGenero > 0 ? g.valor / c.totalGenero : 0;
    if (fraccion > 0) sector(doc, centroX, centroY, 19, inicio, inicio + fraccion, COLOR_GENERO[g.nombre] ?? AZUL_INSTITUCIONAL, false);
    inicio += fraccion;
  });
  doc.setFillColor('#ffffff');
  doc.circle(centroX, centroY, 12.5, 'F');
  letra(15, true, AZUL_INSTITUCIONAL);
  escribir(c.totalGenero.toLocaleString('es-CO'), centroX, centroY + 2, { align: 'center' });
  c.genero.forEach((g, i) => {
    const gy = centroY - 5 + i * 11;
    relleno(ladoX + 45, gy - 2.6, 3, 3, COLOR_GENERO[g.nombre] ?? AZUL_INSTITUCIONAL);
    letra(10);
    escribir(g.nombre, ladoX + 49.5, gy);
    letra(10, false, GRIS);
    escribir(`${g.valor.toLocaleString('es-CO')} (${g.porcentaje})`, ladoX + 49.5, gy + 4.5);
  });

  // Barras por vínculo
  const vy = y + altoDona + 4;
  const altoVinculo = altoPaneles - altoDona - 4;
  caja(ladoX, vy, anchoLado, altoVinculo);
  letra(12, true, AZUL_INSTITUCIONAL);
  escribir(`${c.medida} por vínculo`, ladoX + 4, vy + 6);
  const maximoVinculo = Math.max(1, ...c.vinculos.map(v => v.valor));
  const paso = Math.min(9, (altoVinculo - 10) / Math.max(1, c.vinculos.length));
  c.vinculos.forEach((v, i) => {
    const by = vy + 10 + i * paso;
    const w = v.valor > 0 ? Math.max(0.8, (v.valor / maximoVinculo) * (anchoLado - 50)) : 0.3;
    letra(10);
    escribir(v.nombre, ladoX + 31, by + 3.8, { align: 'right' });
    relleno(ladoX + 33, by, w, Math.min(5, paso - 1.5), colorDeVinculo(v.nombre));
    escribir(v.valor.toLocaleString('es-CO'), ladoX + 33 + w + 1.5, by + 3.8);
  });

  while (siguiente < c.cursos.length) {
    doc.addPage();
    siguiente = panelCursos(siguiente, PAGINA.margen, INICIO, ANCHO_UTIL, LIMITE - INICIO, true);
  }

  // ── Detalle por curso ──
  doc.addPage();
  letra(13, true, AZUL_INSTITUCIONAL);
  escribir('Detalle por curso', PAGINA.margen, INICIO + 4);
  const derecha = (indice: number): 'left' | 'right' => (indice >= 3 ? 'right' : 'left');
  autoTable(doc, {
    startY: INICIO + 7,
    margin: { top: INICIO, bottom: PAGINA.alto - LIMITE, left: PAGINA.margen, right: PAGINA.margen },
    head: [c.cabecera.map(textoSeguro)],
    body: c.filas.map(f => f.map(textoSeguro)),
    foot: [c.pie.map(textoSeguro)],
    showHead: 'everyPage',
    showFoot: 'lastPage',
    rowPageBreak: 'avoid',
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 1.8, textColor: TEXTO, lineColor: BORDE, lineWidth: { bottom: 0.3 }, valign: 'middle' },
    headStyles: { fillColor: AZUL_INSTITUCIONAL, textColor: '#ffffff', fontStyle: 'bold' },
    footStyles: { fillColor: '#e9ecfb', textColor: TEXTO, fontStyle: 'bold', lineWidth: { top: 0.7, bottom: 0.3 }, lineColor: AZUL_INSTITUCIONAL },
    alternateRowStyles: { fillColor: '#f4f4f9' },
    columnStyles: {
      0: { cellWidth: 28 }, 1: { cellWidth: 'auto', fontStyle: 'bold' }, 2: { cellWidth: 36 },
      3: { cellWidth: 21 }, 4: { cellWidth: 21 }, 5: { cellWidth: 21, fontStyle: 'bold' },
      6: { cellWidth: 23 }, 7: { cellWidth: 23 }, 8: { cellWidth: 23, fontStyle: 'bold' },
    },
    didParseCell: data => { data.cell.styles.halign = derecha(data.column.index); },
  });

  // ── Calidad, definiciones y firmas: un bloque que no se parte ──
  letra(10);
  // Se parte algo más angosto: el rótulo en negrita ocupa un poco más que en letra normal.
  const lineasCalidad = partir(`Calidad de los datos: ${c.calidad.texto}`, ANCHO_UTIL - 16);
  const lineasDefiniciones = partir(`Definiciones. ${c.definiciones}`, ANCHO_UTIL - 6);
  const altoCalidad = lineasCalidad.length * 4.4 + 4;
  const altoBloque = altoCalidad + 4 + lineasDefiniciones.length * 4.4 + 30;
  let fin = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  if (fin + altoBloque > LIMITE) {
    doc.addPage();
    letra(13, true, AZUL_INSTITUCIONAL);
    escribir('Calidad de los datos, definiciones y firmas', PAGINA.margen, INICIO + 4);
    fin = INICIO + 8;
  }
  relleno(PAGINA.margen, fin, ANCHO_UTIL, altoCalidad, c.calidad.conAlertas ? '#fdeee3' : '#eaf5ec');
  relleno(PAGINA.margen, fin, 1.4, altoCalidad, c.calidad.conAlertas ? ROJO_INSTITUCIONAL : '#249337');
  parrafo('Calidad de los datos:', lineasCalidad, PAGINA.margen + 5, fin + 5, TEXTO);
  fin += altoCalidad + 6;
  parrafo('Definiciones.', lineasDefiniciones, PAGINA.margen, fin, GRIS);
  fin += lineasDefiniciones.length * 4.4 + 14;

  const anchoFirma = (ANCHO_UTIL - 2 * 10) / 3;
  config.firmas.forEach((firma, i) => {
    const fx = PAGINA.margen + i * (anchoFirma + 10);
    doc.setDrawColor(TEXTO);
    doc.setLineWidth(0.4);
    doc.line(fx, fin, fx + anchoFirma, fin);
    letra(10, true);
    escribir(firma.rotulo, fx + anchoFirma / 2, fin + 4.5, { align: 'center' });
    letra(10, false, pendiente(firma.nombre) ? ROJO_INSTITUCIONAL : GRIS);
    escribir(firma.nombre, fx + anchoFirma / 2, fin + 9, { align: 'center' });
  });

  // ── Cabezote, marca y pie en todas las páginas (al final, cuando se sabe cuántas son) ──
  const total = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= total; pagina++) {
    doc.setPage(pagina);
    cabezote(pagina, total);
    pieDePagina(pagina, total);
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

    const hayLogo = !!logo && imagen(logo, PAGINA.margen + AIRE_LOGO.x, arriba + AIRE_LOGO.y, ANCHO_MAX_LOGO_MM, ALTO_LOGO_MM, 'logo');
    if (!hayLogo) {
      doc.setDrawColor(GRIS);
      doc.setLineDashPattern([1, 1], 0);
      doc.rect(PAGINA.margen + 2, arriba + AIRE_LOGO.y, CABEZOTE.logo - 4, ALTO_LOGO_MM, 'S');
      doc.setLineDashPattern([], 0);
      letra(8, false, GRIS);
      escribir('[Escudo vectorial]', PAGINA.margen + CABEZOTE.logo / 2, arriba + alto / 2 + 1, { align: 'center' });
    }

    // Institución, proceso y documento, uno debajo de otro; un texto largo continúa en el renglón siguiente.
    const ancho = x2 - x1 - 6;
    letra(10);
    const renglones: { rotulo: string; texto: string }[] = [{ rotulo: '', texto: config.institucion }];
    ([['Proceso:', config.proceso], ['Documento:', config.nombreDocumento]] as [string, string][]).forEach(([rotulo, valor]) => {
      letra(10, true);
      const sangria = doc.getTextWidth(`${rotulo} `);
      letra(10);
      // Si no cabe en un renglón, se parte primero en el guion ("… participación – / Deporte para Todos").
      const guion = doc.getTextWidth(textoSeguro(valor)) > ancho - sangria ? valor.indexOf(' – ') : -1;
      const trozos = guion < 0 ? [valor] : [valor.slice(0, guion + 2), valor.slice(guion + 3)];
      const [primera, ...resto] = partir(trozos[0], ancho - sangria);
      renglones.push({ rotulo, texto: primera });
      [resto.join(' '), ...trozos.slice(1)].filter(Boolean)
        .forEach(trozo => partir(trozo, ancho).forEach(texto => renglones.push({ rotulo: '', texto })));
    });
    let ry = arriba + alto / 2 - ((renglones.length - 1) * 4.4) / 2 + 1.2;
    renglones.forEach(({ rotulo, texto }) => {
      if (rotulo) {
        par(rotulo, texto, x1 + 3, ry, AZUL_INSTITUCIONAL);
      } else {
        letra(10);
        escribir(texto, x1 + 3, ry);
      }
      ry += 4.4;
    });

    const color = (valor: string): string => (pendiente(valor) ? ROJO_INSTITUCIONAL : TEXTO);
    const base = (n: number): number => arriba + n * fila + fila / 2 + 1.3;
    par('Código:', config.codigo, x2 + 2, base(0), TEXTO, color(config.codigo));
    const usado = par('Versión:', config.version, x2 + 2, base(1), TEXTO, color(config.version));
    par('· Fecha:', config.fechaAprobacion, x2 + 2 + usado + 1.5, base(1), TEXTO, color(config.fechaAprobacion));
    par('Página:', `${pagina} de ${paginas}`, x2 + 2, base(2));

    if (config.marcaPropuesta.visible) {
      letra(9, true, ROJO_INSTITUCIONAL);
      const marca = textoSeguro(config.marcaPropuesta.texto);
      const anchoMarca = doc.getTextWidth(marca) + 8;
      const mx = PAGINA.margen + ANCHO_UTIL - anchoMarca;
      doc.setDrawColor(ROJO_INSTITUCIONAL);
      doc.setLineWidth(0.4);
      doc.roundedRect(mx, MARCA_Y, anchoMarca, 5.6, 2.8, 2.8, 'S');
      escribir(marca, mx + anchoMarca / 2, MARCA_Y + 3.9, { align: 'center' });
    }
  }

  function pieDePagina(pagina: number, paginas: number): void {
    const base = PAGINA.alto - 8;
    const { acreditacion, direccion, telefono, correo, logosIcontec } = config.pie;
    const partes = [acreditacion, `${direccion} · ${telefono} · ${correo}`, ...(logosIcontec ? [] : ['[Logos Icontec]'])];
    doc.setDrawColor(AZUL_INSTITUCIONAL);
    doc.setLineWidth(0.4);
    doc.line(PAGINA.margen, base - 5, PAGINA.margen + ANCHO_UTIL, base - 5);
    letra(8, false, GRIS);
    const linea = partir(partes.join('  ·  '), ANCHO_UTIL - 62).slice(0, 2);
    escribir(linea, PAGINA.margen, base);
    if (logosIcontec) imagen(logosIcontec, PAGINA.margen + ANCHO_UTIL - 58, base - 4, 30, 8, 'icontec');
    letra(8, false, GRIS);
    escribir(`Página ${pagina} de ${paginas}`, PAGINA.margen + ANCHO_UTIL, base, { align: 'right' });
  }
}

/** Porción de círculo entre dos fracciones de vuelta (0 = las 12, en sentido horario), como polígono relleno. */
function sector(doc: jsPDF, cx: number, cy: number, radio: number, desde: number, hasta: number, color: string, omitir: boolean): void {
  if (omitir) return;
  const pasos = Math.max(2, Math.ceil((hasta - desde) * 120));
  const puntos: [number, number][] = [[cx, cy]];
  for (let i = 0; i <= pasos; i++) {
    const angulo = (desde + ((hasta - desde) * i) / pasos) * 2 * Math.PI - Math.PI / 2;
    puntos.push([cx + radio * Math.cos(angulo), cy + radio * Math.sin(angulo)]);
  }
  const deltas = puntos.slice(1).map((p, i) => [p[0] - puntos[i][0], p[1] - puntos[i][1]]);
  doc.setFillColor(color);
  doc.lines(deltas, cx, cy, [1, 1], 'F', true);
}
