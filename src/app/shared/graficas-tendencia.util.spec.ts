import { filtrosVacios } from './reporte-mensual.util';
import { MesTendenciaDTO } from '../Models/DTOs/tendencia-dto';
import { COLOR_GENERO_PANTALLA } from './graficas-mes.util';
import {
  COLORES_TENDENCIA, NOTA_SEMESTRE, TEXTO_PRIMER_MES, claveTendencia, compararConMesAnterior, datosTendencia, estadoTendenciaInicial, filtrosDeTendencia,
  fraseDeTendencia, nombreMes, notaSinOferta, tituloDeTendencia,
} from './graficas-tendencia.util';
import { periodoDelReporte } from './periodos-academicos';

/** Datos ficticios: un mes con inscritos y atenciones (h, m, sin dato). */
const mes = (anio: number, m: number, ins: [number, number, number], ate: [number, number, number]): MesTendenciaDTO => ({
  anio, mes: m,
  inscritos: { hombres: ins[0], mujeres: ins[1], sinDato: ins[2], total: ins[0] + ins[1] + ins[2] },
  atenciones: { hombres: ate[0], mujeres: ate[1], sinDato: ate[2], total: ate[0] + ate[1] + ate[2] },
  personasDistintasInscritas: 0, personasDistintasAtendidas: 0,
});

/** Semestre 2026-2 (ago a dic): atenciones 80, 60, 0, 100, 120; inscritos 20, 20, 20, 23, 30. */
const SERIE_II: MesTendenciaDTO[] = [
  mes(2026, 8, [10, 10, 0], [50, 30, 0]), mes(2026, 9, [12, 8, 0], [40, 20, 0]), mes(2026, 10, [11, 9, 0], [0, 0, 0]),
  mes(2026, 11, [10, 12, 1], [60, 40, 0]), mes(2026, 12, [15, 15, 0], [66, 54, 0]),
];
const II = periodoDelReporte(2026, 10);
const datos = (medida: 'atenciones' | 'inscritos', real: string, reporte: { anio: number; mes: number }, serie = SERIE_II) =>
  datosTendencia(periodoDelReporte(reporte.anio, reporte.mes), serie, medida, real, reporte);

describe('graficas-tendencia.util', () => {
  describe('compararConMesAnterior', () => {
    it('sube: +N (+X %) con el porcentaje redondeado a entero', () => {
      expect(compararConMesAnterior(120, 100)).toEqual({ texto: 'Frente al mes anterior: +20 (+20 %)', tipo: 'sube' });
      expect(compararConMesAnterior(5, 3).texto).toBe('Frente al mes anterior: +2 (+67 %)');
    });

    it('baja: -N (-X %)', () => {
      expect(compararConMesAnterior(80, 100)).toEqual({ texto: 'Frente al mes anterior: -20 (-20 %)', tipo: 'baja' });
      expect(compararConMesAnterior(0, 4).texto).toBe('Frente al mes anterior: -4 (-100 %)');
    });

    it('igual', () => {
      expect(compararConMesAnterior(50, 50)).toEqual({ texto: 'Frente al mes anterior: igual', tipo: 'igual' });
    });

    it('con el mes anterior en 0 (o sin mes anterior) dice que no hay datos y no divide entre cero', () => {
      expect(compararConMesAnterior(30, 0)).toEqual({ texto: 'Sin datos del mes anterior', tipo: 'sinDatos' });
      expect(compararConMesAnterior(5, null).texto).toBe('Sin datos del mes anterior');
    });
  });

  describe('datosTendencia: semestre 2026-2, hoy en diciembre', () => {
    it('una barra por cada mes del semestre (5), en orden, con etiqueta corta y el año solo en la primera', () => {
      const d = datos('atenciones', '2026-12', { anio: 2026, mes: 10 });
      expect(d.barras.map(b => b.etiqueta)).toEqual(['ago', 'sep', 'oct', 'nov', 'dic']);
      expect(d.barras.map(b => b.anioVisible)).toEqual(['2026', '', '', '', '']);
      expect(d.barras.map(b => b.total)).toEqual([80, 60, 0, 100, 120]);
      expect(d.barras[2].nombreLargo).toBe('octubre de 2026');
    });

    it('usa atenciones o inscritos según la medida', () => {
      expect(datos('inscritos', '2026-12', { anio: 2026, mes: 10 }).barras.map(b => b.total)).toEqual([20, 20, 20, 23, 30]);
      expect(datos('inscritos', '2026-12', { anio: 2026, mes: 10 }).barras[3]).toEqual(jasmine.objectContaining({ hombres: 10, mujeres: 12, sinDato: 1 }));
    });

    it('resalta el mes del reporte; la marca dice "Mes del reporte" si no es el mes real y "Mes actual" si lo es', () => {
      const pasado = datos('atenciones', '2026-12', { anio: 2026, mes: 10 });
      expect(pasado.barras.map(b => b.delReporte)).toEqual([false, false, true, false, false]);
      expect(pasado.barras.map(b => b.marca)).toEqual(['', '', 'Mes del reporte', '', '']);
      const actual = datos('atenciones', '2026-12', { anio: 2026, mes: 12 });
      expect(actual.barras[4].marca).toBe('Mes actual');
    });

    it('el alto de cada barra es relativo a la más alta (0 a 1)', () => {
      const f = datos('atenciones', '2026-12', { anio: 2026, mes: 10 }).barras.map(b => b.fraccion);
      expect(f[4]).toBe(1);
      expect(f[2]).toBe(0);
      expect(f[0]).toBeCloseTo(80 / 120, 5);
    });

    it('avisa si algún mes trae personas sin dato de género', () => {
      expect(datos('inscritos', '2026-12', { anio: 2026, mes: 10 }).haySinDato).toBeTrue();
      expect(datos('atenciones', '2026-12', { anio: 2026, mes: 10 }).haySinDato).toBeFalse();
    });

    it('el resumen para lectores de pantalla nombra cada mes y marca el del reporte', () => {
      const r = datos('atenciones', '2026-12', { anio: 2026, mes: 10 }).resumen;
      expect(r).toContain('agosto de 2026: 80 atenciones, 50 hombres y 30 mujeres');
      expect(r).toContain('octubre de 2026 (mes del reporte): 0 atenciones');
    });
  });

  describe('comparación dentro del semestre', () => {
    it('sube y baja contra el mes anterior del mismo semestre', () => {
      expect(datos('atenciones', '2026-12', { anio: 2026, mes: 12 }).comparacion).toEqual({ texto: 'Frente al mes anterior: +20 (+20 %)', tipo: 'sube' });
      expect(datos('atenciones', '2026-12', { anio: 2026, mes: 9 }).comparacion).toEqual({ texto: 'Frente al mes anterior: -20 (-25 %)', tipo: 'baja' });
      expect(datos('inscritos', '2026-12', { anio: 2026, mes: 12 }).comparacion!.texto).toBe('Frente al mes anterior: +7 (+30 %)');
    });

    it('en el primer mes del semestre no se compara con el semestre anterior', () => {
      expect(datos('atenciones', '2026-12', { anio: 2026, mes: 8 }).comparacion).toEqual({ texto: TEXTO_PRIMER_MES, tipo: 'sinDatos' });
      expect(TEXTO_PRIMER_MES).toBe('Primer mes del semestre: no se compara con el semestre anterior');
    });

    it('con el mes anterior en 0 dice que no hay datos y no calcula porcentaje', () => {
      expect(datos('atenciones', '2026-12', { anio: 2026, mes: 11 }).comparacion!.texto).toBe('Sin datos del mes anterior'); // octubre = 0
      const cero = [...SERIE_II];
      cero[3] = mes(2026, 11, [0, 0, 0], [0, 0, 0]);
      cero[4] = mes(2026, 12, [3, 3, 0], [3, 3, 0]);
      expect(datos('atenciones', '2026-12', { anio: 2026, mes: 12 }, cero).comparacion).toEqual({ texto: 'Sin datos del mes anterior', tipo: 'sinDatos' });
    });

    it('en enero se muestra el semestre anterior sin resaltar ningún mes y sin comparación', () => {
      const d = datos('atenciones', '2027-01', { anio: 2027, mes: 1 });
      expect(d.barras.map(b => b.etiqueta)).toEqual(['ago', 'sep', 'oct', 'nov', 'dic']);
      expect(d.barras.some(b => b.delReporte)).toBeFalse();
      expect(d.barras.every(b => b.marca === '')).toBeTrue();
      expect(d.comparacion).toBeNull();
    });
  });

  describe('meses por venir', () => {
    it('los posteriores al mes real salen "por venir", sin cifra ni barra, y los pasados sin datos salen en 0', () => {
      const d = datos('atenciones', '2026-10', { anio: 2026, mes: 10 });
      expect(d.barras.map(b => b.porVenir)).toEqual([false, false, false, true, true]);
      expect(d.barras[2].total).toBe(0);                   // octubre ya llegó y no tuvo atenciones: 0 real
      expect(d.barras[2].porVenir).toBeFalse();
      expect(d.barras[3]).toEqual(jasmine.objectContaining({ total: 0, fraccion: 0, porVenir: true }));
      expect(d.resumen).toContain('noviembre de 2026: por venir');
      expect(d.resumen).not.toContain('noviembre de 2026: 0');
    });

    it('un mes pasado que falta en la respuesta sale en 0, no "por venir"', () => {
      const d = datos('atenciones', '2026-12', { anio: 2026, mes: 10 }, [SERIE_II[0]]);
      expect(d.barras.map(b => b.porVenir)).toEqual([false, false, false, false, false]);
      expect(d.barras.map(b => b.total)).toEqual([80, 0, 0, 0, 0]);
    });

    it('los por venir no cuentan para el máximo ni para "hay datos"', () => {
      const d = datos('atenciones', '2026-08', { anio: 2026, mes: 8 }, [mes(2026, 8, [1, 1, 0], [4, 0, 0]), mes(2026, 9, [9, 9, 0], [900, 0, 0])]);
      expect(d.barras[0].fraccion).toBe(1);
      expect(d.hayDatos).toBeTrue();
      const nada = datos('atenciones', '2026-08', { anio: 2026, mes: 8 }, []);
      expect(nada.hayDatos).toBeFalse();
    });

    it('un semestre pasado completo no tiene meses por venir, y uno futuro los tiene todos', () => {
      expect(datos('atenciones', '2027-03', { anio: 2026, mes: 10 }).barras.some(b => b.porVenir)).toBeFalse();
      expect(datos('atenciones', '2026-03', { anio: 2026, mes: 10 }).barras.every(b => b.porVenir)).toBeTrue();
    });

    it('el reporte de un mes que aún no llega no se compara', () => {
      expect(datos('atenciones', '2026-10', { anio: 2026, mes: 11 }).comparacion).toBeNull();
    });
  });

  describe('periodos de 6 meses', () => {
    it('el periodo I (feb a jul) dibuja seis barras y julio es el último', () => {
      const serieI = [2, 3, 4, 5, 6, 7].map(m => mes(2026, m, [1, 1, 0], [m, 0, 0]));
      const d = datos('atenciones', '2026-07', { anio: 2026, mes: 7 }, serieI);
      expect(d.barras.map(b => b.etiqueta)).toEqual(['feb', 'mar', 'abr', 'may', 'jun', 'jul']);
      expect(d.barras[5].marca).toBe('Mes actual');
      expect(d.comparacion!.texto).toBe('Frente al mes anterior: +1 (+17 %)');
    });
  });

  describe('pedido', () => {
    it('se pide el ÚLTIMO mes del periodo con tantos meses como tenga (6 o 5)', () => {
      const f = { ...filtrosVacios('2026-10'), genero: 'F' };
      expect(filtrosDeTendencia(f, periodoDelReporte(2026, 10)).mes).toBe('2026-12');
      expect(filtrosDeTendencia(f, periodoDelReporte(2026, 3)).mes).toBe('2026-07');
      expect(filtrosDeTendencia(f, periodoDelReporte(2027, 1)).mes).toBe('2026-12');
      expect(filtrosDeTendencia(f, periodoDelReporte(2026, 10)).genero).toBe('F');
    });

    it('la clave es igual para cualquier mes del mismo periodo y distinta si cambia el periodo o un filtro', () => {
      const base = filtrosVacios('2026-10');
      const clave = (f = base, a = 2026, m = 10): string => claveTendencia(f, periodoDelReporte(a, m));
      expect(clave()).toBe(clave({ ...base, mes: '2026-08' }, 2026, 8));
      expect(clave()).toBe(clave(base, 2026, 12));
      expect(clave()).not.toBe(clave(base, 2026, 7));
      expect(clave()).not.toBe(clave({ ...base, genero: 'F' }));
      expect(clave()).not.toBe(clave({ ...base, curso: { categoria: 'A', curso: 'B' } }));
      expect(clave()).toContain('meses=5');
      expect(clave(base, 2026, 3)).toContain('meses=6');
    });

    it('no depende de vínculo ni de agrupar funcionarios (no se envían)', () => {
      const base = filtrosVacios('2026-10');
      expect(claveTendencia({ ...base, vinculos: ['Docente'], agruparFuncionarios: true }, II)).toBe(claveTendencia(base, II));
    });
  });

  describe('textos y colores', () => {
    it('el título lleva la medida, el semestre y el rango', () => {
      expect(tituloDeTendencia('atenciones', II)).toBe('Atenciones del semestre 2026-2 (ago – dic 2026)');
      expect(tituloDeTendencia('inscritos', periodoDelReporte(2026, 3))).toBe('Inscritos del semestre 2026-1 (feb – jul 2026)');
    });

    it('la explicación de Inscritos es la pedida y cambia con la medida', () => {
      expect(fraseDeTendencia('inscritos')).toBe('Inscritos: personas con inscripción vigente durante el mes.');
      expect(fraseDeTendencia('atenciones')).toContain('Atenciones');
    });

    it('la nota de enero nombra el semestre que se muestra; en los demás meses no hay nota', () => {
      expect(notaSinOferta(periodoDelReporte(2027, 1), { anio: 2027, mes: 1 })).toBe('Enero no tiene oferta de cursos; se muestra el semestre 2026-2.');
      expect(notaSinOferta(II, { anio: 2026, mes: 10 })).toBe('');
    });

    it('la nota de comparación dentro del semestre', () => {
      expect(NOTA_SEMESTRE).toBe('Cada semestre tiene su propia oferta de cursos, por eso la comparación se hace dentro del semestre.');
    });

    it('nombreMes escribe el mes completo', () => {
      expect(nombreMes(7, 2026)).toBe('julio de 2026');
    });

    it('usa los mismos colores de género que las demás gráficas y ninguno naranja', () => {
      expect(COLORES_TENDENCIA.hombres).toBe(COLOR_GENERO_PANTALLA['Hombres']);
      expect(COLORES_TENDENCIA.mujeres).toBe(COLOR_GENERO_PANTALLA['Mujeres']);
      expect(JSON.stringify(COLORES_TENDENCIA)).not.toMatch(/error|ed7d31|pdi-1|ff6c08/i);
    });
  });

  it('el estado inicial no tiene pedido ni serie', () => {
    expect(estadoTendenciaInicial()).toEqual({ clave: '', estado: 'inactivo', serie: [], filtrosInvalidos: false });
  });
});
