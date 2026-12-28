import { ConteoGeneroDTO, CursoOpcionDTO, DetalleDeporteDTO, TotalGeneralDTO } from '../Models/DTOs/reporte-mensual-dto';
import {
  agruparCursosPorDeporte, claveCurso, cursoEnLista, etiquetaCampoCurso, normalizarBusqueda, notasDelDetalle, textoCursos,
} from './reporte-detalle.util';
import { etiquetaMesCorta } from './reporte-mensual.util';

const conteo = (hombres: number, mujeres: number, sinDato = 0): ConteoGeneroDTO => ({ hombres, mujeres, sinDato, total: hombres + mujeres + sinDato });
const subtotal = (inscritos: ConteoGeneroDTO, distintas: number, atenciones = conteo(0, 0)): TotalGeneralDTO => ({
  inscritos, atenciones, personasDistintasInscritas: distintas, personasDistintasAtendidas: 0,
});
const deporte = (nombre: string, sub: TotalGeneralDTO): DetalleDeporteDTO => ({ deporte: nombre, cursos: [], subtotal: sub });

const CURSOS: CursoOpcionDTO[] = [
  { categoria: 'Recreativo', curso: 'Ajedrez funcionarios', deporte: 'Ajedrez', publico: 'FUNCIONARIO' },
  { categoria: 'Semillero', curso: 'Natación', deporte: 'Natación', publico: 'ESTUDIANTE' },
  { categoria: 'Recreativo', curso: 'Natación', deporte: 'Natación', publico: 'MIXTO' },
];

describe('reporte-detalle.util', () => {
  it('"1 curso" / "N cursos"', () => {
    expect(textoCursos(1)).toBe('1 curso');
    expect(textoCursos(3)).toBe('3 cursos');
    expect(textoCursos(0)).toBe('0 cursos');
  });

  it('el mes corto lleva el año completo', () => {
    expect(etiquetaMesCorta('2026-11')).toBe('Nov. 2026');
    expect(etiquetaMesCorta('2026-01')).toBe('Ene. 2026');
    expect(etiquetaMesCorta('2025-09')).toBe('Sep. 2025');
  });

  describe('selector de curso', () => {
    it('agrupa por deporte en el orden en que llegan, y el nombre repetido en otra categoría sigue siendo otra opción', () => {
      const grupos = agruparCursosPorDeporte(CURSOS, '');
      expect(grupos.map(g => g.deporte)).toEqual(['Ajedrez', 'Natación']);
      expect(grupos[1].cursos.map(c => c.categoria)).toEqual(['Semillero', 'Recreativo']);
    });

    it('el buscador ignora mayúsculas y tildes, y solo mira el nombre del curso', () => {
      expect(agruparCursosPorDeporte(CURSOS, 'NATACION').map(g => g.deporte)).toEqual(['Natación']);
      expect(agruparCursosPorDeporte(CURSOS, 'ajed')[0].cursos.length).toBe(1);
      expect(agruparCursosPorDeporte(CURSOS, 'recreativo')).toEqual([]);
      expect(agruparCursosPorDeporte(CURSOS, 'zzz')).toEqual([]);
      expect(normalizarBusqueda('  Ñandú Él ')).toBe('nandu el');
    });

    it('la clave distingue el par categoría + curso', () => {
      expect(claveCurso({ categoria: 'A', curso: 'X' })).not.toBe(claveCurso({ categoria: 'B', curso: 'X' }));
      expect(claveCurso(null)).toBe('');
    });

    it('un curso elegido que ya no está en la lista deja de ser válido; "todos" siempre lo es', () => {
      expect(cursoEnLista(null, [])).toBeTrue();
      expect(cursoEnLista({ categoria: 'Recreativo', curso: 'Natación' }, CURSOS)).toBeTrue();
      expect(cursoEnLista({ categoria: 'Recreativo', curso: 'Ajedrez' }, CURSOS)).toBeFalse();
      expect(cursoEnLista({ categoria: 'Semillero', curso: 'Ajedrez funcionarios' }, CURSOS)).toBeFalse();
    });

    it('la etiqueta del campo cambia con el deporte elegido', () => {
      expect(etiquetaCampoCurso('')).toBe('Curso (opcional)');
      expect(etiquetaCampoCurso('Ajedrez')).toBe('Cursos de Ajedrez');
    });
  });

  describe('notas bajo la tabla', () => {
    it('sin diferencias ni personas sin dato no hay notas', () => {
      const d = [deporte('Ajedrez', subtotal(conteo(2, 1), 3))];
      expect(notasDelDetalle(d, subtotal(conteo(2, 1), 3))).toEqual({ personasDistintas: null, sinDato: null });
    });

    it('si las personas distintas del total general difieren de los inscritos lo explica con ese número', () => {
      const d = [deporte('Ajedrez', subtotal(conteo(2, 1), 3)), deporte('Pesas', subtotal(conteo(2, 3), 5))];
      const notas = notasDelDetalle(d, subtotal(conteo(14, 10), 20));
      expect(notas.personasDistintas).toBe('Una persona inscrita en más de un curso se cuenta en cada uno. Personas distintas inscritas: 20.');
    });

    it('si solo difiere un deporte, la nota nombra los deportes que difieren', () => {
      const d = [deporte('Ajedrez', subtotal(conteo(2, 1), 2)), deporte('Pesas', subtotal(conteo(2, 3), 5))];
      const notas = notasDelDetalle(d, subtotal(conteo(4, 4), 8));
      expect(notas.personasDistintas).toContain('Personas distintas inscritas por deporte: Ajedrez 2.');
    });

    it('sinDato mayor que 0: nota en singular o plural, y no aparece con 0', () => {
      const uno = notasDelDetalle([], subtotal(conteo(1, 1, 1), 3));
      expect(uno.sinDato).toBe('1 persona sin dato de sexo no está en Hombres ni Mujeres.');
      const varias = notasDelDetalle([], subtotal(conteo(1, 1, 0), 2, conteo(1, 1, 4)));
      expect(varias.sinDato).toBe('4 personas sin dato de sexo no están en Hombres ni Mujeres.');
      expect(notasDelDetalle([], subtotal(conteo(1, 1), 2)).sinDato).toBeNull();
    });
  });
});
