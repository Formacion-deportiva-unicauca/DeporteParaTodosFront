import { filtrosVacios } from './reporte-mensual.util';
import { MesTendenciaDTO } from '../Models/DTOs/tendencia-dto';
import { COLOR_GENERO_PANTALLA } from './graficas-mes.util';
import {
  COLORES_TENDENCIA, claveTendencia, compararConMesAnterior, datosTendencia, estadoTendenciaInicial, fraseDeTendencia, nombreMes, tituloDeTendencia,
} from './graficas-tendencia.util';

/** Datos ficticios: un mes con inscritos y atenciones (h, m, sin dato). */
const mes = (anio: number, m: number, ins: [number, number, number], ate: [number, number, number]): MesTendenciaDTO => ({
  anio, mes: m,
  inscritos: { hombres: ins[0], mujeres: ins[1], sinDato: ins[2], total: ins[0] + ins[1] + ins[2] },
  atenciones: { hombres: ate[0], mujeres: ate[1], sinDato: ate[2], total: ate[0] + ate[1] + ate[2] },
  personasDistintasInscritas: 0, personasDistintasAtendidas: 0,
});

const SERIE: MesTendenciaDTO[] = [
  mes(2025, 11, [10, 10, 0], [50, 30, 0]), mes(2025, 12, [12, 8, 0], [40, 20, 0]), mes(2026, 1, [11, 9, 0], [0, 0, 0]),
  mes(2026, 2, [10, 12, 1], [60, 40, 0]), mes(2026, 3, [14, 12, 0], [70, 50, 5]), mes(2026, 4, [15, 15, 0], [66, 54, 0]),
];

describe('graficas-tendencia.util', () => {
  describe('compararConMesAnterior', () => {
    it('sube: +N (+X %) con el porcentaje redondeado a entero', () => {
      expect(compararConMesAnterior(120, 100)).toEqual({ texto: 'Frente al mes anterior: +20 (+20 %)', tipo: 'sube' });
      expect(compararConMesAnterior(10, 3)).toEqual({ texto: 'Frente al mes anterior: +7 (+233 %)', tipo: 'sube' });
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
      expect(compararConMesAnterior(0, 0).texto).toBe('Sin datos del mes anterior');
      expect(compararConMesAnterior(5, null).texto).toBe('Sin datos del mes anterior');
    });

    it('separa los miles del número', () => {
      expect(compararConMesAnterior(2500, 1000).texto).toContain('+1.500');
    });
  });

  describe('datosTendencia', () => {
    it('mapea cada mes: etiqueta corta, año solo en la primera barra y en enero, y marca el último como mes actual', () => {
      const d = datosTendencia(SERIE, 'atenciones');
      expect(d.barras.map(b => b.etiqueta)).toEqual(['nov', 'dic', 'ene', 'feb', 'mar', 'abr']);
      expect(d.barras.map(b => b.anioVisible)).toEqual(['2025', '', '2026', '', '', '']);
      expect(d.barras.map(b => b.actual)).toEqual([false, false, false, false, false, true]);
      expect(d.barras[5].nombreLargo).toBe('abril de 2026');
    });

    it('usa atenciones o inscritos según la medida', () => {
      expect(datosTendencia(SERIE, 'atenciones').barras.map(b => b.total)).toEqual([80, 60, 0, 100, 125, 120]);
      expect(datosTendencia(SERIE, 'inscritos').barras.map(b => b.total)).toEqual([20, 20, 20, 23, 26, 30]);
      expect(datosTendencia(SERIE, 'inscritos').barras[3]).toEqual(jasmine.objectContaining({ hombres: 10, mujeres: 12, sinDato: 1 }));
    });

    it('el alto de cada barra es relativo a la más alta (0 a 1)', () => {
      const f = datosTendencia(SERIE, 'atenciones').barras.map(b => b.fraccion);
      expect(f[4]).toBe(1);
      expect(f[2]).toBe(0);
      expect(f[0]).toBeCloseTo(80 / 125, 5);
    });

    it('compara el último mes con el anterior de la medida elegida', () => {
      expect(datosTendencia(SERIE, 'atenciones').comparacion.texto).toBe('Frente al mes anterior: -5 (-4 %)');
      expect(datosTendencia(SERIE, 'inscritos').comparacion.texto).toBe('Frente al mes anterior: +4 (+15 %)');
    });

    it('avisa si algún mes trae personas sin dato de género', () => {
      expect(datosTendencia(SERIE, 'inscritos').haySinDato).toBeTrue();
      expect(datosTendencia([mes(2026, 1, [1, 1, 0], [1, 1, 0]), mes(2026, 2, [1, 1, 0], [1, 1, 0])], 'inscritos').haySinDato).toBeFalse();
    });

    it('todos los meses en 0: sin datos, y sin dividir entre cero', () => {
      const d = datosTendencia([mes(2026, 3, [0, 0, 0], [0, 0, 0]), mes(2026, 4, [0, 0, 0], [0, 0, 0])], 'atenciones');
      expect(d.hayDatos).toBeFalse();
      expect(d.barras.map(b => b.fraccion)).toEqual([0, 0]);
      expect(d.comparacion.tipo).toBe('sinDatos');
    });

    it('la serie vacía no rompe nada', () => {
      const d = datosTendencia([], 'inscritos');
      expect(d.barras).toEqual([]);
      expect(d.hayDatos).toBeFalse();
      expect(d.comparacion.tipo).toBe('sinDatos');
    });

    it('el resumen para lectores de pantalla nombra cada mes con sus cifras y el mes actual', () => {
      const r = datosTendencia(SERIE, 'atenciones').resumen;
      expect(r).toContain('noviembre de 2025: 80 atenciones, 50 hombres y 30 mujeres');
      expect(r).toContain('abril de 2026 (mes actual): 120 atenciones, 66 hombres y 54 mujeres');
    });

    it('con 12 meses cruza el año con el año visible en enero', () => {
      const doce = Array.from({ length: 12 }, (_, i) => mes(i < 5 ? 2025 : 2026, ((i + 7) % 12) + 1, [1, 1, 0], [1, 1, 0]));
      const d = datosTendencia(doce, 'inscritos');
      expect(d.barras.length).toBe(12);
      expect(d.barras.filter(b => b.anioVisible).map(b => `${b.etiqueta} ${b.anioVisible}`)).toEqual(['ago 2025', 'ene 2026']);
    });
  });

  describe('textos y colores', () => {
    it('la explicación de Inscritos es la pedida y cambia con la medida', () => {
      expect(fraseDeTendencia('inscritos')).toBe('Inscritos: personas con inscripción vigente durante el mes.');
      expect(fraseDeTendencia('atenciones')).toContain('Atenciones');
      expect(tituloDeTendencia('inscritos', 12)).toBe('Inscritos de los últimos 12 meses');
      expect(tituloDeTendencia('atenciones', 6)).toBe('Atenciones de los últimos 6 meses');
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

  describe('claveTendencia', () => {
    it('es igual con los mismos filtros y meses, y distinta si cambia el mes, los meses o cualquier filtro', () => {
      const base = filtrosVacios('2026-04');
      expect(claveTendencia(base, 6)).toBe(claveTendencia({ ...base }, 6));
      expect(claveTendencia(base, 6)).not.toBe(claveTendencia(base, 12));
      expect(claveTendencia(base, 6)).not.toBe(claveTendencia(filtrosVacios('2026-03'), 6));
      expect(claveTendencia(base, 6)).not.toBe(claveTendencia({ ...base, genero: 'F' }, 6));
      expect(claveTendencia(base, 6)).not.toBe(claveTendencia({ ...base, curso: { categoria: 'A', curso: 'B' } }, 6));
    });

    it('no depende de vínculo ni de agrupar funcionarios (no se envían)', () => {
      const base = filtrosVacios('2026-04');
      expect(claveTendencia({ ...base, vinculos: ['Docente'], agruparFuncionarios: true }, 6)).toBe(claveTendencia(base, 6));
    });
  });

  it('el estado inicial no tiene pedido ni serie y empieza en 6 meses', () => {
    expect(estadoTendenciaInicial()).toEqual({ clave: '', meses: 6, estado: 'inactivo', serie: [], filtrosInvalidos: false });
  });
});
