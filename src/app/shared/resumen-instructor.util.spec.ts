import { INSTRUCTOR_MUCHOS, INSTRUCTOR_UNICO, INSTRUCTOR_VARIOS, RESUMEN_FICTICIO, RESUMEN_FORMATO_ANTERIOR, RESUMEN_VACIO } from '../testing/resumen-instructor.fixture';
import { filtrosVacios } from './reporte-mensual.util';
import {
  MAXIMO_DEPORTES_VISIBLES, NOTA_CURSOS_OFERTADOS, cantidadDeVinculo, columnasDeVinculo, contenidoResumenExcel, deportesDe, esDesplegable, inscritosPorVinculo, notaClasesDeOtroInstructor,
  nombreAccesibleInstructor, respuestaValida, resumenVacio, textoDeportes,
} from './resumen-instructor.util';

describe('resumen-instructor.util', () => {
  it('los datos ficticios cuadran: hombres + mujeres = total en cada bloque y los vínculos suman el total', () => {
    const todo = [...RESUMEN_FICTICIO.porInstructor, ...RESUMEN_FICTICIO.porInstructor.flatMap(i => i.deportes), RESUMEN_FICTICIO.totalGeneralPorInstructor];
    for (const o of todo) {
      for (const b of [o.inscritos, o.atenciones, o.asistentes]) expect(b.hombres + b.mujeres).toBe(b.total);
      expect(o.porVinculo.reduce((a, x) => a + x.inscritos, 0)).toBe(o.inscritos.total);
      expect(o.porVinculo.reduce((a, x) => a + x.asistentes, 0)).toBe(o.asistentes.total);
    }
  });

  it('cursos, inscritos y atenciones del instructor son la suma de sus deportes; los asistentes NO (son personas distintas)', () => {
    const i = INSTRUCTOR_VARIOS;
    const suma = (f: (d: typeof i.deportes[0]) => number): number => i.deportes.reduce((a, d) => a + f(d), 0);
    expect(i.cursosOfertados).toBe(suma(d => d.cursosOfertados));
    expect(i.inscritos.total).toBe(suma(d => d.inscritos.total));
    expect(i.atenciones.total).toBe(suma(d => d.atenciones.total));
    expect(i.asistentes.total).toBe(6);
    expect(suma(d => d.asistentes.total)).toBe(7);
  });

  it('el total general es la suma de las filas de instructor', () => {
    const t = RESUMEN_FICTICIO.totalGeneralPorInstructor;
    const suma = (f: (x: typeof INSTRUCTOR_UNICO) => number): number => RESUMEN_FICTICIO.porInstructor.reduce((a, x) => a + f(x), 0);
    expect(t.cursosOfertados).toBe(suma(x => x.cursosOfertados));
    expect(t.inscritos.total).toBe(suma(x => x.inscritos.total));
    expect(t.asistentes.total).toBe(suma(x => x.asistentes.total));
    expect(t.atenciones.total).toBe(suma(x => x.atenciones.total));
  });

  it('desplegable solo con 2 o más deportes; los deportes se listan separados por coma', () => {
    expect(esDesplegable(INSTRUCTOR_VARIOS)).toBeTrue();
    expect(esDesplegable(INSTRUCTOR_UNICO)).toBeFalse();
    expect(deportesDe(INSTRUCTOR_VARIOS)).toBe('Ajedrez, Baloncesto');
    expect(deportesDe(INSTRUCTOR_UNICO)).toBe('Atletismo');
  });

  it('respuesta válida solo si trae porInstructor y su total; vacía si no hay instructores', () => {
    expect(respuestaValida(RESUMEN_FICTICIO)).toBeTrue();
    expect(respuestaValida(RESUMEN_FORMATO_ANTERIOR)).toBeFalse();
    expect(respuestaValida(null)).toBeFalse();
    expect(resumenVacio(RESUMEN_VACIO)).toBeTrue();
    expect(resumenVacio(RESUMEN_FICTICIO)).toBeFalse();
  });

  describe('vínculos', () => {
    const lista = RESUMEN_FICTICIO.totalGeneralPorInstructor.porVinculo;

    it('sin agrupar, las cuatro columnas en el orden recibido', () => {
      expect(columnasDeVinculo(RESUMEN_FICTICIO, false)).toEqual(['Estudiante', 'Docente', 'Administrativo', 'Contratista']);
      expect(cantidadDeVinculo(lista, 'Estudiante', false)).toBe(14);
    });

    it('agrupando, Docente + Administrativo + Contratista pasan a Funcionarios', () => {
      expect(columnasDeVinculo(RESUMEN_FICTICIO, true)).toEqual(['Estudiante', 'Funcionarios']);
      expect(cantidadDeVinculo(lista, 'Funcionarios', true)).toBe(3);
      expect(inscritosPorVinculo(lista, true).reduce((a, x) => a + x.inscritos, 0)).toBe(17);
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

    it('una fila por instructor, con sus deportes juntos en una celda y el nombre normalizado; luego la fila TOTAL', () => {
      const c = contenido();
      expect(c.filas.map(f => f.slice(0, 3))).toEqual([
        [1, 'Ajedrez, Baloncesto', 'Instructor Ficticio Uno'], [2, 'Atletismo', 'Instructor Ficticio Dos'], [3, 'Natación, Tenis', 'Sin instructor']]);
      expect(c.total.slice(0, 4)).toEqual(['', 'TOTAL', '', 6]);
      expect(c.filas).toHaveSize(3);
    });

    it('cifras del instructor (asistentes sin sumar los deportes): cursos, inscritos (T/M/F), vínculos, asistentes, atenciones', () => {
      const c = contenido();
      expect(c.vinculos).toEqual(['ESTUDIANTES', 'DOCENTES', 'ADMINISTRATIVOS', 'CONTRATISTAS']);
      expect(c.filas[0].slice(3)).toEqual([3, 8, 5, 3, 5, 2, 1, 0, 6, 3, 3, 17, 10, 7]);
      expect(c.total.slice(3)).toEqual([6, 17, 10, 7, 14, 2, 1, 0, 13, 7, 6, 34, 20, 14]);
    });

    it('con agrupar funcionarios, las columnas son ESTUDIANTES y FUNCIONARIOS', () => {
      const c = contenido(true);
      expect(c.vinculos).toEqual(['ESTUDIANTES', 'FUNCIONARIOS']);
      expect(c.filas[0].slice(3, 9)).toEqual([3, 8, 5, 3, 5, 3]);
    });
  });

  describe('lista de deportes larga', () => {
    it('con más de 4 deportes muestra "N deportes" contraída y la lista completa al desplegar', () => {
      expect(MAXIMO_DEPORTES_VISIBLES).toBe(4);
      expect(textoDeportes(INSTRUCTOR_MUCHOS)).toBe('5 deportes');
      expect(textoDeportes(INSTRUCTOR_MUCHOS, true)).toBe('Ajedrez, Atletismo, Baloncesto, Natación, Tenis');
    });

    it('con 4 o menos muestra la lista como siempre', () => {
      expect(textoDeportes({ ...INSTRUCTOR_MUCHOS, deportes: INSTRUCTOR_MUCHOS.deportes.slice(0, 4) })).toBe('Ajedrez, Atletismo, Baloncesto, Natación');
      expect(textoDeportes(INSTRUCTOR_VARIOS)).toBe('Ajedrez, Baloncesto');
    });

    it('el nombre accesible lleva la lista completa solo cuando la visible está resumida', () => {
      expect(nombreAccesibleInstructor('Instructor Ficticio Tres', INSTRUCTOR_MUCHOS)).toBe('Instructor Ficticio Tres, 5 deportes: Ajedrez, Atletismo, Baloncesto, Natación, Tenis');
      expect(nombreAccesibleInstructor('Instructor Ficticio Uno', INSTRUCTOR_VARIOS)).toBeNull();
    });
  });

  it('la nota de cursos ofertados', () => {
    expect(NOTA_CURSOS_OFERTADOS).toBe('Cursos ofertados incluye los cursos del mes sin inscritos; «Detalle por curso» muestra solo los que tuvieron actividad.');
  });
});
