import { COLOR_GENERO, COLOR_VINCULO, colorDeVinculo } from './reporte-mensual-colores';
import { FilaReporteDTO, ReporteMensualDTO } from '../Models/DTOs/reporte-mensual-dto';
import {
  COLOR_GENERO_PANTALLA, COLOR_VINCULO_PANTALLA, GRUPOS_FRECUENCIA, MAXIMO_CURSOS, colorDeVinculoPantalla, cursoUnico, frecuenciaAsistencia, donaGenero, donaVinculo, fraseDeMedida,
  porcentajesQueSuman100, tituloDeCursos, topCursos, vinculosEsperados,
} from './graficas-mes.util';

const contieneNaranja = (valor: string): boolean => /ed7d31|--color-error|ec6c1f|orange|naranja/i.test(valor);

/** Datos ficticios. */
const fila = (curso: string, ah: number, am: number, ih = ah, im = am): FilaReporteDTO => ({
  modalidad: 'Recreativo', curso, disciplina: 'Deporte ficticio', publico: 'MIXTO',
  inscritosHombres: ih, inscritosMujeres: im, inscritosTotal: ih + im, atencionesHombres: ah, atencionesMujeres: am, atencionesTotal: ah + am,
});

const reporte = (filas: FilaReporteDTO[], extra: Partial<ReporteMensualDTO> = {}): ReporteMensualDTO => ({
  anio: 2026, mes: 10, filtros: null, filas,
  totales: {
    inscritosHombres: 13, inscritosMujeres: 17, inscritosTotal: 30, atencionesHombres: 105, atencionesMujeres: 72, atencionesTotal: 177,
    personasDistintasInscritas: 25, personasDistintasAtendidas: 20,
  },
  porVinculo: [{ vinculo: 'Estudiante', inscritos: 20, atenciones: 120 }, { vinculo: 'Docente', inscritos: 10, atenciones: 57 }],
  calidad: null, detallePorDeporte: [], totalGeneral: null, ...extra,
} as ReporteMensualDTO);

describe('graficas-mes.util', () => {
  describe('porcentajesQueSuman100', () => {
    it('siempre suman 100 (aunque el redondeo simple no)', () => {
      for (const v of [[1, 1, 1], [105, 72], [1, 2, 3, 4], [33, 33, 34], [5, 0, 0, 1], [1, 1, 1, 1, 1, 1, 1]]) {
        expect(porcentajesQueSuman100(v).reduce((a, x) => a + x, 0)).toBe(100);
      }
      expect(porcentajesQueSuman100([105, 72])).toEqual([59, 41]);
    });

    it('con total 0 todo es 0', () => {
      expect(porcentajesQueSuman100([0, 0])).toEqual([0, 0]);
    });
  });

  describe('colores', () => {

    it('Hombres con el primario y Mujeres con el rojo claro del secundario, ambos tokens', () => {
      expect(COLOR_GENERO_PANTALLA).toEqual({ Hombres: 'var(--color-primario)', Mujeres: 'var(--color-secundario-light)' });
    });

    it('no queda ninguno de los colores antiguos (terciario para Mujeres, naranja, azul 0051C6)', () => {
      expect(COLOR_GENERO_PANTALLA['Mujeres']).not.toContain('terciario');
      expect(JSON.stringify([COLOR_GENERO, COLOR_VINCULO]).toLowerCase()).not.toMatch(/ec6c1f|0051c6|04b2b5|4c19af|249337|001282/);
    });

    /** Lee el valor real de un token: tokens.css está cargado en las pruebas. */
    const token = (variable: string): string => getComputedStyle(document.documentElement).getPropertyValue(variable.replace(/^var\(|\)$/g, '')).trim().toUpperCase();

    it('el PDF usa los mismos colores que la pantalla (los hex de la constante son los de los tokens)', () => {
      for (const g of ['Hombres', 'Mujeres']) expect(COLOR_GENERO[g]).toBe(token(COLOR_GENERO_PANTALLA[g]));
      for (const v of Object.keys(COLOR_VINCULO_PANTALLA)) expect(COLOR_VINCULO[v]).toBe(token(COLOR_VINCULO_PANTALLA[v]));
      expect(colorDeVinculo('Sin vínculo')).toBe(token(colorDeVinculoPantalla('Sin vínculo')));
    });

    it('los vínculos no repiten ni los colores de género ni el fallback, y superan 3:1 contra el blanco', () => {
      const luz = (hex: string): number => {
        const c = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const vinculos = ['Estudiante', 'Docente', 'Administrativo', 'Contratista'].map(v => colorDeVinculoPantalla(v));
      const genero = Object.values(COLOR_GENERO_PANTALLA);
      expect(vinculos.filter(c => genero.includes(c))).toHaveSize(0);
      expect(vinculos).not.toContain(colorDeVinculoPantalla('Sin vínculo'));
      const luces = vinculos.map(c => luz(token(c)));
      expect(new Set(luces.map(l => l.toFixed(2))).size).toBe(4);
      for (const c of [...vinculos, ...genero]) expect(1.05 / (luz(token(c)) + 0.05)).toBeGreaterThanOrEqual(3);
    });

    it('ningún color de las gráficas es naranja ni usa el token de error', () => {
      const todos = [...Object.values(COLOR_GENERO_PANTALLA), ...Object.values(COLOR_VINCULO_PANTALLA), colorDeVinculoPantalla('Sin vínculo')];
      expect(todos.filter(contieneNaranja)).toHaveSize(0);
      expect(todos.every(c => /^var\(--color-[a-z-]+\)$/.test(c))).toBeTrue();
    });

    it('los cuatro vínculos tienen colores distintos entre sí', () => {
      const cuatro = ['Estudiante', 'Docente', 'Administrativo', 'Contratista'].map(colorDeVinculoPantalla);
      expect(new Set(cuatro).size).toBe(4);
    });
  });

  it('frases y títulos cambian con la medida', () => {
    expect(fraseDeMedida('atenciones')).toBe('Atenciones: cada vez que una persona asistió a una clase en el mes.');
    expect(fraseDeMedida('inscritos')).toBe('Inscritos: personas matriculadas en algún curso este mes.');
    expect(tituloDeCursos('atenciones')).toBe('¿Qué cursos tienen más atenciones?');
    expect(tituloDeCursos('inscritos')).toBe('¿Qué cursos tienen más inscritos?');
  });

  describe('donaGenero', () => {
    it('Hombres y Mujeres con cifra y porcentaje, y el total del centro', () => {
      const d = donaGenero(reporte([]), 'atenciones');
      expect(d.total).toBe(177);
      expect(d.rebanadas.map(r => r.texto)).toEqual(['Hombres · 105 · 59 %', 'Mujeres · 72 · 41 %']);
      expect(d.rebanadas.reduce((a, r) => a + r.porcentaje, 0)).toBe(100);
      expect(d.rebanadas.map(r => r.color)).toEqual(['var(--color-primario)', 'var(--color-secundario-light)']);
      expect(d.resumen).toContain('Hombres: 105 (59 %)');
    });

    it('cambia con la medida', () => {
      const d = donaGenero(reporte([]), 'inscritos');
      expect(d.rebanadas.map(r => r.valor)).toEqual([13, 17]);
      expect(d.total).toBe(30);
    });
  });

  describe('donaVinculo', () => {
    it('las categorías que el reporte no trae aparecen con 0 y sin porción', () => {
      const d = donaVinculo(reporte([]).porVinculo, 'atenciones', false);
      expect(d.rebanadas.map(r => r.nombre)).toEqual(['Estudiante', 'Docente', 'Administrativo', 'Contratista']);
      expect(d.rebanadas.map(r => r.texto)).toEqual(['Estudiante · 120 · 68 %', 'Docente · 57 · 32 %', 'Administrativo · 0 · 0 %', 'Contratista · 0 · 0 %']);
      expect(d.rebanadas.filter(r => r.fraccion > 0)).toHaveSize(2);
      expect(d.rebanadas.reduce((a, r) => a + r.porcentaje, 0)).toBe(100);
      expect(d.total).toBe(177);
    });

    it('con "Agrupar como Funcionarios" muestra Estudiante y Funcionarios', () => {
      expect(vinculosEsperados(true)).toEqual(['Estudiante', 'Funcionarios']);
      const d = donaVinculo([{ vinculo: 'Estudiante', inscritos: 20, atenciones: 120 }, { vinculo: 'Funcionarios', inscritos: 10, atenciones: 57 }], 'inscritos', true);
      expect(d.rebanadas.map(r => r.texto)).toEqual(['Estudiante · 20 · 67 %', 'Funcionarios · 10 · 33 %']);
    });

    it('una categoría inesperada (p. ej. "Sin vínculo") se agrega al final', () => {
      const d = donaVinculo([{ vinculo: 'Sin vínculo', inscritos: 3, atenciones: 3 }], 'inscritos', false);
      expect(d.rebanadas[4].nombre).toBe('Sin vínculo');
      expect(d.total).toBe(3);
    });

    it('con todo en 0 no hay porciones', () => {
      const d = donaVinculo([], 'atenciones', false);
      expect(d.total).toBe(0);
      expect(d.rebanadas.every(r => r.fraccion === 0)).toBeTrue();
    });
  });

  describe('topCursos', () => {
    const doce = Array.from({ length: 12 }, (_, i) => fila(`Curso ${String(i + 1).padStart(2, '0')}`, i + 1, 2));

    it('ordena de mayor a menor según la métrica y no pasa de 10', () => {
      const d = topCursos(reporte(doce), 'atenciones');
      expect(d.barras).toHaveSize(MAXIMO_CURSOS);
      expect(d.barras[0].curso).toBe('Curso 12');
      expect(d.barras.map(b => b.total)).toEqual([...d.barras.map(b => b.total)].sort((a, b) => b - a));
      expect(d.cursosConDatos).toBe(12);
    });

    it('con más de 10 cursos, la nota dice cuántos se muestran y cómo ver los demás', () => {
      expect(topCursos(reporte(doce), 'atenciones').nota).toBe(
        'Mostrando los 10 con más atenciones de 12 cursos. Use los filtros de Deporte o Categoría, o la tabla Detalle por curso, para ver los demás.');
      expect(topCursos(reporte(doce), 'inscritos').nota).toContain('Mostrando los 10 con más inscritos de 12 cursos.');
    });

    it('con 10 o menos no hay nota, y no se agrupa ningún "Otros"', () => {
      const d = topCursos(reporte(doce.slice(0, 10)), 'atenciones');
      expect(d.nota).toBe('');
      expect(topCursos(reporte(doce), 'atenciones').barras.some(b => /otros/i.test(b.curso))).toBeFalse();
    });

    it('ordena por inscritos cuando esa es la medida', () => {
      const d = topCursos(reporte([fila('A', 50, 50, 1, 1), fila('B', 1, 1, 9, 9)]), 'inscritos');
      expect(d.barras.map(b => b.curso)).toEqual(['B', 'A']);
    });

    it('cada barra se divide en hombres y mujeres y la más larga mide 1', () => {
      const d = topCursos(reporte([fila('A', 30, 10), fila('B', 5, 5)]), 'atenciones');
      expect(d.barras[0]).toEqual(jasmine.objectContaining({ curso: 'A', hombres: 30, mujeres: 10, total: 40, fraccion: 1, fraccionHombres: 0.75, fraccionMujeres: 0.25 }));
      expect(d.barras[1].fraccion).toBe(0.25);
    });

    it('el número va dentro del segmento solo cuando cabe', () => {
      const d = topCursos(reporte([fila('A', 100, 1), fila('B', 1, 1)]), 'atenciones');
      expect(d.barras[0].numeroHombres).toBeTrue();
      expect(d.barras[0].numeroMujeres).toBeFalse();
      expect(d.barras[1].numeroHombres).toBeFalse();
    });

    it('los cursos sin datos en la medida no aparecen, y los empates se ordenan por nombre', () => {
      const d = topCursos(reporte([fila('Z', 0, 0, 4, 4), fila('B', 2, 2), fila('A', 2, 2)]), 'atenciones');
      expect(d.barras.map(b => b.curso)).toEqual(['A', 'B']);
    });

    it('el resumen accesible lleva el nombre completo de cada curso', () => {
      const largo = 'Curso con un nombre muy largo que se corta en pantalla';
      expect(topCursos(reporte([fila(largo, 3, 1)]), 'atenciones').resumen).toBe(`${largo}: 4 (hombres 3, mujeres 1)`);
    });
  });

  describe('frecuenciaAsistencia', () => {
    it('agrupa en No asistió, 1 vez, 2 a 3 veces y 4 o más veces, con los límites exactos', () => {
      const d = frecuenciaAsistencia([0, 1, 2, 3, 4, 10]);
      expect(d.rebanadas.map(r => [r.nombre, r.valor])).toEqual([['No asistió', 1], ['1 vez', 1], ['2 a 3 veces', 2], ['4 o más veces', 2]]);
      expect(d.total).toBe(6);
    });

    it('los porcentajes suman 100 y los grupos vacíos aparecen con 0', () => {
      const d = frecuenciaAsistencia([1, 1, 1]);
      expect(d.rebanadas.reduce((a, r) => a + r.porcentaje, 0)).toBe(100);
      expect(d.rebanadas.map(r => r.texto)).toEqual(['No asistió · 0 · 0 %', '1 vez · 3 · 100 %', '2 a 3 veces · 0 · 0 %', '4 o más veces · 0 · 0 %']);
    });

    it('sin inscritos el total es 0 y todo vale 0', () => {
      const d = frecuenciaAsistencia([]);
      expect(d.total).toBe(0);
      expect(d.rebanadas.every(r => r.valor === 0 && r.porcentaje === 0)).toBeTrue();
    });

    it('sus colores no son de género, de vínculo ni el naranja de error', () => {
      const propios = GRUPOS_FRECUENCIA.map(g => g.color);
      const otros = [...Object.values(COLOR_GENERO_PANTALLA), ...Object.values(COLOR_VINCULO_PANTALLA)];
      expect(propios.filter(c => otros.includes(c))).toHaveSize(0);
      expect(propios.filter(contieneNaranja)).toHaveSize(0);
      expect(new Set(propios).size).toBe(4);
    });
  });

  describe('cursoUnico', () => {
    it('devuelve el curso solo si el reporte tiene exactamente uno', () => {
      expect(cursoUnico(reporte([fila('Curso uno', 1, 1)]))).toEqual({ categoria: 'Recreativo', curso: 'Curso uno' });
      expect(cursoUnico(reporte([]))).toBeNull();
      expect(cursoUnico(reporte([fila('Curso uno', 1, 1), fila('Curso dos', 1, 1)]))).toBeNull();
      expect(cursoUnico(null)).toBeNull();
    });
  });
});
