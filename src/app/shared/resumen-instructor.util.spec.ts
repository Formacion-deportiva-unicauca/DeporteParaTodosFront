import { RESUMEN_FICTICIO } from '../testing/resumen-instructor.fixture';
import { filtrosVacios } from './reporte-mensual.util';
import {
  agruparPorDeporte, cantidadDeVinculo, columnasDeVinculo, contenidoResumenExcel, esUnico, inscritosPorVinculo, notaClasesDeOtroInstructor,
} from './resumen-instructor.util';

describe('resumen-instructor.util', () => {
  it('los datos ficticios cuadran: hombres + mujeres = total en cada bloque y los vínculos suman el total', () => {
    const todo = [...RESUMEN_FICTICIO.filas, ...RESUMEN_FICTICIO.subtotalesPorDeporte, RESUMEN_FICTICIO.totales];
    for (const o of todo) {
      for (const b of [o.inscritos, o.atenciones, o.asistentes]) expect(b.hombres + b.mujeres).toBe(b.total);
      expect(o.porVinculo.reduce((a, x) => a + x.inscritos, 0)).toBe(o.inscritos.total);
      expect(o.porVinculo.reduce((a, x) => a + x.asistentes, 0)).toBe(o.asistentes.total);
    }
    const suma = (f: (x: typeof RESUMEN_FICTICIO.filas[0]) => number): number => RESUMEN_FICTICIO.filas.reduce((a, x) => a + f(x), 0);
    expect(suma(f => f.inscritos.total)).toBe(RESUMEN_FICTICIO.totales.inscritos.total);
    expect(suma(f => f.cursosOfertados)).toBe(RESUMEN_FICTICIO.totales.cursosOfertados);
  });

  describe('agruparPorDeporte', () => {
    it('agrupa en el orden recibido y usa el subtotal del backend', () => {
      const g = agruparPorDeporte(RESUMEN_FICTICIO);
      expect(g.map(x => x.deporte)).toEqual(['Atletismo', 'Baloncesto']);
      expect(g[1].filas.map(f => f.instructor)).toEqual(['INSTRUCTOR FICTICIO 01', 'Instructor Ficticio 02']);
      expect(g[1].subtotal).toBe(RESUMEN_FICTICIO.subtotalesPorDeporte[1]);
    });

    it('un deporte con un solo instructor es único', () => {
      const g = agruparPorDeporte(RESUMEN_FICTICIO);
      expect(g.map(esUnico)).toEqual([true, false]);
    });

    it('si falta el subtotal de un deporte, lo suma de sus filas', () => {
      const g = agruparPorDeporte({ ...RESUMEN_FICTICIO, subtotalesPorDeporte: [] });
      expect(g[1].subtotal.inscritos).toEqual({ hombres: 4, mujeres: 4, total: 8 });
      expect(g[1].subtotal.cursosOfertados).toBe(3);
      expect(g[1].subtotal.porVinculo.find(x => x.vinculo === 'Docente')!.inscritos).toBe(1);
    });
  });

  describe('vínculos', () => {
    const lista = RESUMEN_FICTICIO.totales.porVinculo;

    it('sin agrupar, las cuatro columnas en el orden recibido', () => {
      expect(columnasDeVinculo(RESUMEN_FICTICIO, false)).toEqual(['Estudiante', 'Docente', 'Administrativo', 'Contratista']);
      expect(cantidadDeVinculo(lista, 'Estudiante', false)).toBe(10);
    });

    it('agrupando, Docente + Administrativo + Contratista pasan a Funcionarios', () => {
      expect(columnasDeVinculo(RESUMEN_FICTICIO, true)).toEqual(['Estudiante', 'Funcionarios']);
      expect(cantidadDeVinculo(lista, 'Funcionarios', true)).toBe(3);
      expect(inscritosPorVinculo(lista, true).reduce((a, x) => a + x.inscritos, 0)).toBe(13);
    });

    it('un vínculo desconocido se conserva al agrupar', () => {
      const con = [...lista, { vinculo: 'Sin vínculo', inscritos: 2, asistentes: 0 }];
      expect(inscritosPorVinculo(con, true).map(x => x.vinculo)).toEqual(['Estudiante', 'Funcionarios', 'Sin vínculo']);
    });
  });

  it('nota de clases de otro instructor: vacía si es 0; singular y plural', () => {
    expect(notaClasesDeOtroInstructor(0)).toBe('');
    expect(notaClasesDeOtroInstructor(1)).toBe('1 clase la dictó un instructor distinto al del grupo.');
    expect(notaClasesDeOtroInstructor(3)).toBe('3 clases las dictó un instructor distinto al del grupo.');
  });

  describe('contenidoResumenExcel', () => {
    const filtros = { ...filtrosVacios('2026-11'), disciplina: 'Baloncesto' };
    const contenido = (agrupar = false) => contenidoResumenExcel(RESUMEN_FICTICIO, filtros, { generado: '30/11/2026, 10:33 p. m.', agruparFuncionarios: agrupar });

    it('encabezado, filtros aplicados, fecha y nombre de archivo', () => {
      const c = contenido();
      expect(c.encabezado.slice(0, 4)).toEqual(['Universidad del Cauca', 'Coordinación Deporte para Todos', 'Informe mensual de participación', 'Noviembre de 2026']);
      expect(c.encabezado[4]).toBe('Filtros aplicados: Deporte: Baloncesto');
      expect(c.encabezado[5]).toBe('Generado: 30/11/2026, 10:33 p. m.');
      expect(c.archivo).toBe('informe_deporte_instructor_2026-11.xlsx');
    });

    it('sin filtros lo dice', () => {
      const c = contenidoResumenExcel(RESUMEN_FICTICIO, filtrosVacios('2026-11'), { generado: 'x', agruparFuncionarios: false });
      expect(c.encabezado[4]).toBe('Filtros aplicados: ninguno');
    });

    it('una fila por instructor con # consecutivo, deporte repetido y nombre normalizado; luego la fila TOTAL', () => {
      const c = contenido();
      expect(c.filas.map(f => f.slice(0, 3))).toEqual([
        [1, 'Atletismo', 'Instructor Ficticio 03'], [2, 'Baloncesto', 'Instructor Ficticio 01'], [3, 'Baloncesto', 'Instructor Ficticio 02']]);
      expect(c.total.slice(0, 4)).toEqual(['', 'TOTAL', '', 4]);
      expect(c.filas).toHaveSize(3);                       // sin filas de subtotal intercaladas
    });

    it('orden de columnas: cursos, inscritos (T/M/F), vínculos, asistentes (T/M/F), atenciones (T/M/F)', () => {
      const c = contenido();
      expect(c.vinculos).toEqual(['ESTUDIANTES', 'DOCENTES', 'ADMINISTRATIVOS', 'CONTRATISTAS']);
      // Baloncesto / Instructor 01
      expect(c.filas[1].slice(3)).toEqual([2, 5, 3, 2, 3, 1, 1, 0, 4, 2, 2, 11, 6, 5]);
      expect(c.total.slice(3)).toEqual([4, 13, 8, 5, 10, 1, 1, 1, 10, 6, 4, 26, 16, 10]);
    });

    it('con agrupar funcionarios, las columnas son ESTUDIANTES y FUNCIONARIOS', () => {
      const c = contenido(true);
      expect(c.vinculos).toEqual(['ESTUDIANTES', 'FUNCIONARIOS']);
      expect(c.filas[1].slice(3, 9)).toEqual([2, 5, 3, 2, 3, 2]);
    });
  });
});
